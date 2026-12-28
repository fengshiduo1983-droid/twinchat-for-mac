"use strict";
const { Menu, MenuItem, clipboard, dialog } = require("electron");
const { chatTarget, teamsPage } = require("../mainAppWindow/chatTarget");

const selectedChat = require("../mainAppWindow/selectedChat");
const { COMPOSE_SELECTORS } = require("../helpers/composeBox");

module.exports = function installChatMenu(main, secondary, chats, allowsLoad, configGroup, tray) {
  const warn = (message) => dialog.showMessageBox({ type: "info", message });
  async function openChat(fromClipboard) {
    try {
      const current = main.getURL();
      if (!teamsPage(current)) return warn("Sign in to Teams in the main window first.");
      let target;
      if (fromClipboard) {
        target = await require("../mainAppWindow/copiedChat")(current, clipboard);
      } else {
        const selected = await main.executeJavaScript(`(${selectedChat.toString()})(${JSON.stringify(COMPOSE_SELECTORS)})`);
        target = chatTarget(current, selected) || chatTarget(current, current);
      }
      if (!target) return warn(fromClipboard
        ? "Copy one Teams meeting link or a message link from a direct or group chat."
        : "Chat not identified. Copy a Teams message link and choose Chat → Open Copied Teams Link.");
      if (main.getURL() !== current) return warn("The main window changed. Try again.");
      if (fromClipboard &&
          require("../mainAppWindow/secondaryWindow").isMeetingJoinUrl(target)) {
        if (!allowsLoad(target)) return warn("This meeting host is blocked by your navigation settings.");
        if (!secondary.openMeeting(target)) return warn("The secondary window is already in a call.");
        return;
      }
      await chats.openChat(target);
    } catch {
      await warn("Unable to open the chat. Try Secondary Window.");
    }
  }
  // Hit-test the second click in CSS pixels. Leave single clicks and text
  // selection to Teams. No new renderer IPC surface is needed.
  main.on("before-mouse-event", async (_event, mouse) => {
    if (mouse.type !== "mouseDown" || mouse.button !== "left" || mouse.clickCount !== 2 ||
        !Number.isFinite(mouse.x) || !Number.isFinite(mouse.y)) return;
    try {
      const url = main.getURL();
      if (!teamsPage(url)) return;
      const zoom = main.getZoomFactor();
      const point = { x: mouse.x / zoom, y: mouse.y / zoom };
      const id = await main.executeJavaScript(`(${selectedChat})(${JSON.stringify(COMPOSE_SELECTORS)},${JSON.stringify(point)})`);
      const target = chatTarget(url, id);
      if (target && !main.isDestroyed() && teamsPage(main.getURL())?.origin === teamsPage(url).origin) await chats.openChat(target);
    } catch {
      // A navigation can dispose the frame during the hit test.
    }
  });
  // Handle the shortcut before the web client consumes it.
  main.on("before-input-event", (event, input) => {
    if (input.type !== "keyDown" || !input.meta || !input.shift || input.alt || input.control ||
        (input.code !== "KeyO" && input.key?.toLowerCase() !== "o")) return;
    event.preventDefault();
    if (!input.isAutoRepeat) void openChat(false);
  });
  const menu = Menu.getApplicationMenu() || Menu.buildFromTemplate([
    { role: "appMenu" }, { role: "editMenu" }, { role: "viewMenu" }, { role: "windowMenu" },
  ]);
  const chat = new MenuItem({
    label: "Chat",
    submenu: [
      { label: "Secondary Window", accelerator: "Cmd+Shift+2", click: () => secondary.open() },
      { label: "Open Current Chat", accelerator: "Cmd+Shift+O", click: () => openChat(false) },
      { label: "Open Copied Teams Link", click: () => openChat(true) },
      { type: "separator" },
      require("./macDockIcon").dockIconMenu(main, configGroup, tray),
      require("../mainAppWindow/chatMotion").motionMenu(configGroup.settingsStore),
    ],
  });
  menu.insert(1, chat);
  Menu.setApplicationMenu(menu);
};
