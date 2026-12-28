"use strict";

const { teamsPage } = require("./chatTarget");
const { isQuitting } = require("../utils/quitGuard");

// Only prime the signed-in shell. No messages, identifiers or cookies cross IPC.
module.exports = function prepareChat(main, manager) {
  let timer;
  let done = false;
  let attempts = 0;
  const stop = () => clearTimeout(timer);
  async function check() {
    if (done || main.isDestroyed() || isQuitting() || !teamsPage(main.getURL())) return;
    try {
      const ready = await main.executeJavaScript(`Boolean(document.querySelector(
        '[data-tid="me-control-avatar-trigger"],[data-tid="me-control-button"],[data-tid="me-control-avatar-presence"],[data-tid="chat-list"],[data-tid="chat-pane-list"],div[id^="new-message-"],[role="treeitem"][data-conversation-id]'
      ))`);
      if (done || main.isDestroyed() || isQuitting()) return;
      const page = teamsPage(main.getURL());
      if (ready && page) {
        done = true;
        manager.prepare(page.origin + "/");
        return;
      }
    } catch {
      // The main frame can be replaced during sign-in.
    }
    if (++attempts < 60) timer = setTimeout(check, attempts < 12 ? 400 : 2000);
  }
  const schedule = () => {
    stop();
    if (!done) {
      attempts = 0;
      timer = setTimeout(check, 100);
    }
  };
  main.on("dom-ready", schedule);
  main.on("did-finish-load", schedule);
  main.once("destroyed", stop);
};
