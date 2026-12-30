"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const { EventEmitter } = require("node:events");
const guard = require("../../app/mainAppWindow/macMeetingClose");

for (const [label, active, response, expected] of [
  ["prejoin", false, 0, [0, 0, 1]],
  ["stay", true, 0, [1, 0, 0]],
  ["leave", true, 1, [1, 1, 1]],
]) {
  test("Mac meeting close: " + label, async () => {
    let running = active;
    const counts = [0, 0, 0];
    const win = Object.assign(new EventEmitter(), {
      isDestroyed: () => false,
      close: () => counts[2]++,
      webContents: {
        isDestroyed: () => false,
        executeJavaScript: async code => {
          if (code.includes("click()")) {
            counts[1]++;
            running = false;
          }
          return running;
        },
      },
    });
    guard(win, { showMessageBox: async () => {
      counts[0]++;
      return { response };
    } }, () => false);
    const close = win.listeners("close")[0];
    await Promise.all([close({ preventDefault() {} }), close({ preventDefault() {} })]);
    assert.deepEqual(counts, expected);
  });
}
