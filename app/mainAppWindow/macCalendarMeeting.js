"use strict";

const { BrowserWindow, dialog, ipcMain } = require("electron");
const { isTeamsHost } = require("../helpers/teamsHosts");
const guardClose = require("./macMeetingClose");
const meetingPage = require("./macMeetingPage");
const { isQuitting } = require("../utils/quitGuard");

module.exports = function bindCalendar(owner, navigationGuard) {
  const src = owner.webContents;
  let current;
  function create(url) {
    const child = new BrowserWindow({
      show: false, width: 1280, height: 850, minWidth: 800, minHeight: 620,
      title: "Meeting", backgroundColor: "#ededed",
      webPreferences: { session: src.session, sandbox: true, contextIsolation: true,
        nodeIntegration: false, backgroundThrottling: false },
    });
    const wc = child.webContents;
    const s = { child, connected: false, name: null, start };
    let generation = 0;
    let documentId = 0;
    let ready = false;
    let cover;
    try {
      cover = require(require("node:path").join(process.resourcesPath, "macMeetingSpinner.node"));
    } catch {
      console.warn("[Meeting] Native loading indicator unavailable");
    }
    wc.setUserAgent(src.getUserAgent());
    wc.setWindowOpenHandler(() => ({ action: "deny" }));
    navigationGuard(wc);
    guardClose(child, dialog, isQuitting);
    child.on("page-title-updated", e => e.preventDefault());
    child.once("closed", () => {
      clearTimeout(s.spinner);
      clearTimeout(s.tick);
      clearTimeout(s.timeout);
      if (current === s) current = null;
    });
    const fail = () => {
      if (child.isDestroyed()) return;
      if (s.name !== null && !s.connected) {
        dialog.showErrorBox("TwinChat", "Meeting setup failed. Please try again from Calendar.");
      }
      child.destroy();
    };
    wc.on("render-process-gone", fail);
    s.timeout = setTimeout(fail, 60000);
    function start(name) {
      s.name = name;
      clearTimeout(s.timeout);
      s.timeout = setTimeout(fail, 60000);
      child.setTitle(name || "Meeting");
      cover?.(child.getNativeWindowHandle(), 1);
      child.show();
      child.focus();
      s.spinner = setTimeout(() => {
        if (!child.isDestroyed()) cover?.(child.getNativeWindowHandle(), 2);
      }, 300);
      if (ready) run();
    }
    wc.on("did-navigate", () => {
      generation++;
      documentId++;
      ready = false;
      clearTimeout(s.tick);
    });
    wc.on("dom-ready", () => {
      if (!wc.getURL().startsWith(url.origin + "/")) return;
      ready = true;
      run(true);
    });
    function watchExit() {
      // The exit listener survives status polls, but never a navigation.
      const id = documentId;
      const code = "meetingStep.exited";
      void wc.executeJavaScriptInIsolatedWorld(129, [{code}]).then(state => {
        if (state === "done" && !child.isDestroyed() && id === documentId) child.destroy();
      }).catch(() => {
        // The regular status check also handles navigation and renderer teardown.
      });
    }
    function run(init = false) {
      clearTimeout(s.tick);
      const id = ++generation;
      check(id, init).catch(() => {
        if (id === generation && !wc.isDestroyed() && !wc.isLoadingMainFrame()) fail();
      });
    }
    async function check(id, init) {
      if (child.isDestroyed()) return;
      const setup = init ? `globalThis.meetingStep = (${meetingPage.toString()})(null);` : "";
      const fallback = !cover && s.name !== null ? 'document.documentElement.classList.add("twinFallback");' : "";
      const code = `${setup}${fallback}meetingStep(${JSON.stringify(s.name)})`;
      const state = await wc.executeJavaScriptInIsolatedWorld(129, [{code}]);
      if (child.isDestroyed() || id !== generation) return;
      if (state === "done") return child.destroy();
      if (state === "prepared") return;
      if (state === "preview" || state === "call") {
        clearTimeout(s.timeout);
        if (s.spinner) {
          clearTimeout(s.spinner);
          s.spinner = null;
          watchExit();
          cover?.(child.getNativeWindowHandle(), 0);
        }
        if (state === "call") s.connected = true;
      }
      let delay = state === "ending" ? 180 : 1000;
      if (s.spinner) delay = 50;
      s.tick = setTimeout(run, delay);
    }
    void wc.loadURL(url.origin + url.pathname).catch(error => {
      if (error.code !== "ERR_ABORTED") fail();
    });
    return s;
  }
  function receive(event, phase, name) {
    if (event.sender !== src || event.senderFrame !== src.mainFrame ||
        !["prepare", "cancel", "start"].includes(phase)) return;
    if (phase === "cancel") {
      if (current?.name === null) current.child.destroy();
      return;
    }
    const url = new URL(src.getURL());
    if (url.protocol !== "https:" || !isTeamsHost(url.hostname)) return;
    current ??= create(url);
    if (phase === "prepare") return;
    if (current.name !== null) return current.child.focus();
    current.start(typeof name === "string" ? name.slice(0, 512) : "");
  }
  // Prepare at name entry, discard on dismissal, show only on explicit Start.
  ipcMain.on("mac-calendar-meeting", receive);
  owner.once("closed", () => {
    ipcMain.removeListener("mac-calendar-meeting", receive);
    current?.child.destroy();
  });
};
