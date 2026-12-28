"use strict";
const { teamsPage } = require("./chatTarget");
const { COMPOSE_SELECTORS } = require("../helpers/composeBox");
const selectedChat = require("./selectedChat");
const pending = new WeakMap();
const { isQuitting } = require("../utils/quitGuard");
const warm = new WeakSet();

// Retain only a verified, idle chat. Never suppress a call's close prompt.
function keepWarm(win, manager) {
  if (warm.has(win)) return;
  warm.add(win);
  let timer;
  const cancel = () => {
    clearTimeout(timer);
    timer = null;
  };
  win.on("show", cancel);
  win.once("closed", cancel);
  win.on("close", (event) => {
    if (isQuitting() || manager.windowInCall || !win.isVisible() ||
        !win.getParentWindow() || !teamsPage(win.webContents.getURL())) return;
    event.preventDefault();
    pending.delete(win.webContents);
    win.hide();
    cancel();
    timer = setTimeout(() => {
      if (!win.isDestroyed() && !win.isVisible() && !manager.windowInCall) win.close();
    }, 180000);
  });
}

// Runs only on a Teams origin. Collapse chrome only after the target matches.
function focusThread(readId, selectors, id, route, retry) {
  const styleId = "tfl-chat-only";
  const actual = readId(selectors);
  const box = selectors.flatMap((s) => [...document.querySelectorAll(s)])
    .find((node) => node.getClientRects().length && !node.closest('[aria-hidden="true"]'));
  if (actual !== id || !box) {
    document.getElementById(styleId)?.remove();
    if (retry) {
      if (location.hash === route) history.replaceState(null, "", location.pathname + location.search);
      location.hash = route;
    }
    return false;
  }
  const style = document.createElement("style");
  style.id = styleId;
  style.textContent = `
    [data-tfl-chat-grid] { grid-template-rows:0 minmax(0,1fr) !important; }
    [data-tid="title-bar"], [data-tfl-chat-hide] { display:none !important; }
    [data-tfl-chat-fill] { min-width:0 !important; width:100% !important; flex:1 1 auto !important; grid-column:1/-1 !important; }
  `;
  document.getElementById(styleId)?.remove();
  // A horizontal header is not a side rail. Only collapse a short, full-width
  // row at the viewport edge containing a known global Teams control.
  const anchors = document.querySelectorAll('[data-tid="title-bar"],[data-tid="search-f6-navigation-region"],[data-tid="me-control-avatar-trigger"],[data-tid="me-control-button"],[data-tid="titlebar-end-slot"]');
  for (const anchor of anchors) {
    let bar;
    for (let node = anchor; node && node !== document.body; node = node.parentElement) {
      const rect = node.getBoundingClientRect();
      if (node.contains(box) || rect.height > 80) break;
      if (rect.top <= 2 && rect.height >= 24 && rect.width >= innerWidth * 0.9) bar = node;
    }
    if (bar) {
      const parent = bar.parentElement;
      const layout = getComputedStyle(parent);
      const rows = layout.gridTemplateRows.split(" ");
      if (layout.display === "grid" && rows.length === 2 && parseFloat(rows[0]) <= 80 && parent.contains(box)) {
        parent.setAttribute("data-tfl-chat-grid", "");
      }
      bar.setAttribute("data-tfl-chat-hide", "");
    }
  }
  document.head.append(style);
  const rails = document.querySelectorAll('[data-tid="app-bar"],[data-tid="app-bar-wrapper"],[data-tid="left-rail"],[data-tid="chat-list"],[data-tid="chat-list-pane"],[data-tid="title-bar"],[role="tree"],nav,[role="navigation"]');
  for (const rail of rails) {
    if (rail.contains(box) || rail.closest('[role="dialog"]')) continue;
    let panel = rail;
    while (panel.parentElement && !panel.parentElement.contains(box)) panel = panel.parentElement;
    if (!panel.parentElement || panel.parentElement === document.body) continue;
    const content = [...panel.parentElement.children].find((el) => el.contains(box));
    if (!content || panel.getBoundingClientRect().right > content.getBoundingClientRect().left + 4) continue;
    panel.setAttribute("data-tfl-chat-hide", "");
    content.setAttribute("data-tfl-chat-fill", "");
  }
  return true;
}

module.exports = function focusedChat(manager, target) {
  const reuse = manager.hasPage;
  const win = manager.open({ url: target, reusePage: true });
  const page = win.webContents;
  const token = {};
  pending.set(page, token);
  const route = new URL(target).hash;
  const id = decodeURIComponent(route.split("/")[3]);
  let routed = false;
  let attempts = 0;
  async function verify() {
    if (page.isDestroyed() || pending.get(page) !== token || manager.windowInCall) return;
    attempts++;
    if (teamsPage(page.getURL()) && !page.isLoadingMainFrame()) {
      try {
        const args = [COMPOSE_SELECTORS, id, route, (reuse && !routed) || [5, 14, 28].includes(attempts)].map((arg) => JSON.stringify(arg));
        if (await page.executeJavaScript(`(${focusThread})(${selectedChat},${args.join(",")})`)) {
          if (!page.isDestroyed() && pending.get(page) === token) keepWarm(win, manager);
          return;
        }
        routed = true;
      } catch {
        // A redirect can discard the document while probing.
      }
    }
    if (attempts < 45) setTimeout(verify, 800);
    else if (!page.isDestroyed() && pending.get(page) === token) {
      await require("electron").dialog.showMessageBox(win, {
        message: "Could not confirm the requested chat. Check the recipient before sending.",
      });
    }
  }
  setTimeout(verify, reuse ? 0 : 200);
  return win;
};
