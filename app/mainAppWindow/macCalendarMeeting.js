"use strict";

const { BrowserWindow, dialog, ipcMain } = require("electron");
const { isTeamsHost } = require("../helpers/teamsHosts");
const guardClose = require("./macMeetingClose");
const meetingLinkPage = require("./macMeetingLinkPage");
const { isQuitting } = require("../utils/quitGuard");

module.exports = function bindCalendar(owner, navigationGuard) {
  const src = owner.webContents;
  let current;
  function create(link, name) {
    const child = new BrowserWindow({
      show: false, width: 1280, height: 850, minWidth: 800, minHeight: 620,
      title: name || "Meeting", backgroundColor: "#ffffff",
      webPreferences: {
        session: src.session, sandbox: true, contextIsolation: true,
        nodeIntegration: false, backgroundThrottling: false,
      },
    });
    const wc = child.webContents;
    const s = { child, dispose };
    let documentId = 0;
    let disposed = false;
    let shown = false;
    let revealTimer;
    function reveal() {
      if (shown || disposed || child.isDestroyed()) return;
      shown = true;
      clearTimeout(revealTimer);
      revealTimer = null;
      child.show();
      child.focus();
      if (!wc.isDestroyed()) wc.focus();
    }
    function waitForPrejoin(deadline) {
      if (shown || disposed || child.isDestroyed()) return;
      const code = `(() => {
        const el = document.querySelector('[data-tid="calling-prejoin-screen"], [data-tid="prejoin-join-button"]');
        return !!el && el.getClientRects().length > 0;
      })()`;
      void wc.executeJavaScriptInIsolatedWorld(129, [{ code }]).then(ready => {
        if (shown || disposed || child.isDestroyed()) return;
        if (ready || Date.now() > deadline) {
          reveal();
          return;
        }
        revealTimer = setTimeout(waitForPrejoin, 100, deadline);
      }).catch(() => {
        if (shown || disposed || child.isDestroyed()) return;
        if (Date.now() > deadline) reveal();
        else revealTimer = setTimeout(waitForPrejoin, 150, deadline);
      });
    }
    wc.setUserAgent(src.getUserAgent());
    wc.setWindowOpenHandler(() => ({ action: "deny" }));
    navigationGuard(wc);
    guardClose(child, dialog, isQuitting);
    child.on("page-title-updated", e => e.preventDefault());
    function dispose() {
      if (disposed) return;
      disposed = true;
      clearTimeout(revealTimer);
      revealTimer = null;
      if (!child.isDestroyed()) {
        try { child.destroy(); } catch {
          // Already closing with the owner window.
        }
      }
      if (current === s) current = null;
    }
    child.once("closed", dispose);
    wc.on("render-process-gone", dispose);
    wc.on("did-navigate", () => { documentId++; });
    wc.on("dom-ready", () => {
      const id = documentId;
      let host = "";
      try { host = new URL(wc.getURL()).hostname; } catch {
        // A transient about:blank document is not a Teams page.
      }
      if (!host || !isTeamsHost(host)) {
        reveal();
        return;
      }
      const init = `globalThis.meetingLinkStep = (${meetingLinkPage.toString()})(); true`;
      void wc.executeJavaScriptInIsolatedWorld(129, [{ code: init }]).then(() => {
        if (disposed || id !== documentId) return;
        waitForPrejoin(Date.now() + 10000);
        return wc.executeJavaScriptInIsolatedWorld(129, [{ code: "meetingLinkStep.exited" }]).then(state => {
          if (state === "done" && !disposed && id === documentId) dispose();
        });
      }).catch(() => {
        reveal();
        // The page may navigate before the exit observer is ready.
      });
    });
    void wc.loadURL(link).catch(error => {
      if (error.code === "ERR_ABORTED" || disposed) return;
      dialog.showErrorBox("TwinChat", "Meeting link could not be opened. Try Get a link again.");
      dispose();
    });
    return s;
  }
  function receive(event, phase, name, link) {
    if (event.sender !== src || event.senderFrame !== src.mainFrame ||
        !["prepare", "cancel", "start"].includes(phase)) return;
    if (phase === "prepare" || phase === "cancel") return;
    if (current) {
      if (!current.child.isDestroyed()) current.child.focus();
      return;
    }
    let currentUrl;
    try { currentUrl = new URL(src.getURL()); } catch { return; }
    if (currentUrl.protocol !== "https:" || !isTeamsHost(currentUrl.hostname)) return;
    let meetingUrl;
    try {
      const parsed = new URL(typeof link === "string" ? link : "");
      if (parsed.protocol !== "https:" || !isTeamsHost(parsed.hostname)) return;
      meetingUrl = parsed.toString();
    } catch {
      return;
    }
    current = create(meetingUrl, typeof name === "string" ? name.slice(0, 512) : "");
  }
  ipcMain.on("mac-calendar-meeting", receive);
  owner.once("closed", () => {
    ipcMain.removeListener("mac-calendar-meeting", receive);
    current?.dispose();
  });
};
