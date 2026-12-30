"use strict";

// Intercept the macOS close button, leaving Teams' own Leave button alone.
// A meeting hosted in a WebContentsView passes that view's webContents as
// `target`; the window itself then only hosts the view.
module.exports = function guardMeetingClose(child, dialog, quitting, target = child.webContents) {
  let checking = false;
  let allow = false;
  child.on("close", async event => {
    if (allow || quitting() || target.isDestroyed()) return;
    event.preventDefault();
    if (checking) return;
    checking = true;
    try {
      const active = await target.executeJavaScript("!!document.querySelector('#hangup-button')");
      if (child.isDestroyed()) return;
      if (!active) {
        allow = true;
        child.close();
        return;
      }
      const result = await dialog.showMessageBox(child, {
        message: "Leaving the call?",
        detail: "Double-checking so you don't leave by mistake.",
        buttons: ["No, Stay here", "Yes, leave"],
        defaultId: 0, cancelId: 0,
      });
      if (child.isDestroyed()) return;
      if (result.response === 1) {
        await target.executeJavaScript("document.querySelector('#hangup-button')?.click()");
      }
      if (!child.isDestroyed() && !target.isDestroyed() &&
          !await target.executeJavaScript("!!document.querySelector('#hangup-button')")) {
        allow = true;
        child.close();
      }
    } catch {
      if (!child.isDestroyed() && target.isDestroyed()) child.destroy();
    } finally {
      checking = false;
    }
  });
};
