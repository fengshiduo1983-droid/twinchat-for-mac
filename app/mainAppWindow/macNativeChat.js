"use strict";
const { randomUUID } = require("node:crypto");
const { chatTarget, teamsPage } = require("./chatTarget");
const { OPENER_MATCHED_WEB_PREFERENCES } = require("./openerWebPreferences");
const { setUpMeetingPopout } = require("./meetingPopout");
const { isQuitting } = require("../utils/quitGuard");
const mountChat = require("./mountMacChat");
const chrome = require("./macChatChrome");
const css = require("node:fs").readFileSync(require("node:path").join(__dirname, "macChat.css"), "utf8");

function activate(win, current) {
  const front = () => {
    if (win.isDestroyed() || !current()) return;
    require("electron").app.focus();
    if (win.isVisible()) {
      win.moveTop();
      win.focus();
    } else {
      win.show();
    }
    win.webContents.focus();
    void win.webContents.executeJavaScript(
      'document.querySelector(\'[contenteditable="true"][role="textbox"]\')?.focus({preventScroll:true})'
    ).catch(() => {});
  };
  if (win.isMinimized()) {
    win.once("restore", front);
    win.restore();
  } else front();
}

// The main process issues one short-lived name per request. No generic
// about:blank permission, remote URL, preload or renderer IPC is needed.
module.exports = class MacNativeChat {
  #main;
  #legacy;
  #entries = new Map();
  #pending = new Map();
  #latest;

  #settings;
  constructor(main, legacy, settings) {
    this.#settings = settings;
    this.#main = main;
    this.#legacy = legacy;
    const reset = () => {
      this.#latest = null;
      this.#pending.clear();
      for (const { win } of this.#entries.values()) {
        if (win && !win.isDestroyed()) win.close();
      }
      this.#entries.clear();
    };
    main.on("did-start-navigation", details => {
      if (details.isMainFrame && !details.isSameDocument) reset();
    });
    main.on("render-process-gone", reset);
    main.once("destroyed", reset);
  }

  request(details, sender) {
    if (sender !== this.#main || details.url !== "about:blank") return null;
    const entry = this.#pending.get(details.frameName);
    if (!entry || entry.claimed || !this.#valid(entry)) return null;
    entry.claimed = true;
    const geometry = require("electron-window-state")({
      file: "mac-chat-bounds-v2.json", defaultWidth: 768, defaultHeight: 864,
      maximize: false, fullScreen: false,
    });
    entry.geometry = geometry;
    const { x, y, width, height } = geometry;
    return {
      action: "allow",
      overrideBrowserWindowOptions: {
        x, y, width, height, minWidth: 360, minHeight: 390,
        titleBarStyle: "hidden", trafficLightPosition: { x: 9, y: 10 },
        show: false, backgroundColor: "#ededed", alwaysOnTop: false, title: "Teams Chat",
        webPreferences: { ...OPENER_MATCHED_WEB_PREFERENCES },
      },
    };
  }

  attach(win, details, sender) {
    const entry = this.#pending.get(details.frameName);
    if (!entry?.claimed || sender !== this.#main || details.url !== "about:blank") return false;
    this.#pending.delete(details.frameName);
    entry.win = win;
    setUpMeetingPopout(win.webContents, sender);
    const previous = [...this.#entries.values()].reverse().find(e => e.win && e !== entry && !e.win.isDestroyed());
    if (previous) {
      const bounds = previous.win.getBounds();
      const { workArea } = require("electron").screen.getDisplayMatching(bounds);
      const [width, height] = win.getSize();
      const offset = (p, start, size, length) => p + 28 + length <= start + size ? p + 28 : start;
      win.setPosition(offset(bounds.x, workArea.x, workArea.width, width),
        offset(bounds.y, workArea.y, workArea.height, height));
    }
    win.on("close", () => { entry.closing = true; });
    win.once("closed", () => {
      if (this.#latest === entry) this.#latest = null;
      if (this.#entries.get(entry.target) === entry) this.#entries.delete(entry.target);
    });
    // The native background matches the renderer cover, so the window
    // can appear before Chromium paints the first frame.
    if (this.#valid(entry)) {
      const mode = this.#settings?.get("chatMotion", "Subtle") ?? "Subtle";
      entry.finishOpening = require("./chatMotion")(win, mode);
      if (this.#latest === entry) win.show();
      else win.showInactive();
    }
    return true;
  }

  #valid(entry) {
    return this.#entries.get(entry.target) === entry && !this.#main.isDestroyed() &&
      !isQuitting() && teamsPage(this.#main.getURL())?.origin === new URL(entry.target).origin;
  }

  async openChat(target) {
    if (this.#main.isDestroyed() || chatTarget(this.#main.getURL(), target) !== target) return;
    if (this.#legacy.hasChat(target)) return this.#legacy.openChat(target);
    const active = this.#entries.get(target);
    if (active) {
      this.#latest = active;
      if (active.win && !active.closing && !active.win.isDestroyed()) {
        activate(active.win, () => this.#latest === active);
      }
      return;
    }
    const name = "mac-chat-" + randomUUID();
    const entry = { target };
    this.#entries.set(target, entry);
    this.#latest = entry;
    this.#pending.set(name, entry);
    const id = decodeURIComponent(new URL(target).hash.split("/")[3]);
    let timer;
    let mounted = false;
    try {
      mounted = await Promise.race([
        this.#main.executeJavaScript(`(${mountChat})(${JSON.stringify(id)},${JSON.stringify(name)},${chrome},${JSON.stringify(css)})`, true),
        new Promise(resolve => { timer = setTimeout(() => resolve(false), 9500); }),
      ]);
    } catch {
      // Teams may have replaced the document or changed its internal APIs.
    } finally {
      clearTimeout(timer);
      this.#pending.delete(name);
    }
    const win = entry.win;
    if (!entry.closing && this.#valid(entry) && mounted === true && win && !win.isDestroyed()) {
      entry.finishOpening?.();
      try {
        await win.webContents.executeJavaScript(`{
          document.querySelector(".mac-chat").inert = false;
          document.getElementById("twinchat-loading")?.remove();
        }`);
        if (!this.#valid(entry) || win.isDestroyed()) return;
        entry.geometry.manage(win);
        if (this.#latest === entry && win.isFocused()) {
          await win.webContents.executeJavaScript(
            `document.querySelector('[contenteditable="true"][role="textbox"]')?.focus({preventScroll:true})`
          ).catch(() => {});
        }
        return;
      } catch {
        // A popup closed during loading must not reopen via the fallback.
        if (win.isDestroyed()) return;
      }
    }
    const valid = !entry.closing && this.#valid(entry);
    if (win && !win.isDestroyed()) win.close();
    if (this.#entries.get(target) === entry) this.#entries.delete(target);
    if (this.#latest === entry) this.#latest = null;
    if (valid) return this.#legacy.openChat(target);
  }
};
