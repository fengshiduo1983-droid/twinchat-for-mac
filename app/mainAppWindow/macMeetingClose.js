"use strict";

// Intercept the macOS close button, leaving Teams' own Leave button alone.
module.exports = function guardMeetingClose(child, dialog, quitting) {
  let checking = false;
  let allow = false;
  child.on("close", async event => {
    if (allow || quitting() || child.webContents.isDestroyed()) return;
    event.preventDefault();
    if (checking) return;
    checking = true;
    try {
      const active = await child.webContents.executeJavaScript("!!document.querySelector('#hangup-button')");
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
        await child.webContents.executeJavaScript("document.querySelector('#hangup-button')?.click()");
      }
      if (!child.isDestroyed() && !await child.webContents.executeJavaScript("!!document.querySelector('#hangup-button')")) {
        allow = true;
        child.close();
      }
    } catch {
      if (!child.isDestroyed() && child.webContents.isCrashed()) child.destroy();
    } finally {
      checking = false;
    }
  });
};
