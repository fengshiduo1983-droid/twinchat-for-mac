"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { EventEmitter } = require("node:events");
const { createRequire } = require("node:module");
const { readFileSync } = require("node:fs");
const { chatTarget } = require("../../app/mainAppWindow/chatTarget");

function setup() {
  const file = require.resolve("../../app/mainAppWindow/macNativeChat");
  const local = createRequire(file);
  const mocks = {
    electron: { app: { focus() {} } },
    "electron-window-state": () => ({ manage() {} }),
  };
  const mod = {};
  require("node:vm").runInThisContext("(function(module, require, __dirname){" + readFileSync(file, "utf8") + "\n})")(
    mod, name => mocks[name] ?? local(name), require("node:path").dirname(file));
  const main = new EventEmitter();
  main.getURL = () => "https://teams.microsoft.com/";
  main.isDestroyed = () => false;
  main.setBackgroundThrottling = () => {};
  const target = chatTarget(main.getURL(), "19:test@thread.v2");
  const fallback = [];
  const manager = new mod.exports(main, { hasChat: () => false, openChat: t => fallback.push(t) });
  return { main, target, manager, fallback };
}

test("Mac native chat claims a single named popup from its own opener and restores it", async () => {
  const { main, target, manager, fallback } = setup();
  const child = new EventEmitter();
  const contents = new EventEmitter();
  let shown = 0;
  let raised = 0;
  let renders = 0;
  Object.assign(child, {
    webContents: contents, isDestroyed: () => false, isVisible: () => true, isMinimized: () => raised > 0,
    restore: () => child.emit("restore"), show() { shown++; }, isFocused: () => true, setOpacity() {}, focus() {}, moveTop: () => raised++,
  });
  contents.focus = () => {};
  contents.executeJavaScript = async () => {};
  let checks, options;
  main.executeJavaScript = async script => {
    renders++;
    const frameName = script.match(/mac-chat-[a-f0-9-]{36}/)[0];
    const details = { frameName, url: "about:blank" };
    checks = [
      manager.request(details, {}),
      manager.request({ ...details, url: main.getURL() }, main),
      manager.request({ ...details, frameName: "unknown" }, main),
      (options = manager.request(details, main)?.overrideBrowserWindowOptions).webPreferences.nodeIntegration,
      manager.request(details, main),
      manager.attach(child, details, main),
    ];
    assert.equal(shown, 1, "show before the renderer signals readiness");
    return true;
  };
  await Promise.all([manager.openChat(target), manager.openChat(target)]);
  await manager.openChat(target);
  assert.deepEqual(checks, [null, null, null, false, null, true]);
  assert.equal(options.titleBarStyle, "hidden");
  assert.equal(options.trafficLightPosition.y, 10);
  assert.equal(renders, 1);
  assert.equal(raised, 2);
  assert.equal(shown, 1);
  assert.equal(fallback.length, 0);
  child.emit("closed");
  main.executeJavaScript = async () => false;
  await manager.openChat(target);
  assert.deepEqual(fallback, [target]);
});

test("Mac chat never opens stale requests after navigation or an untrusted target", async () => {
  const { main, manager, target, fallback } = setup();
  let attempts = 0;
  main.executeJavaScript = async () => {
    attempts++;
    main.emit("did-start-navigation", { isMainFrame: true, isSameDocument: false });
    return false;
  };
  await manager.openChat("https://example.org/");
  await manager.openChat(target);
  assert.equal(attempts, 1);
  assert.equal(fallback.length, 0);
  main.executeJavaScript = async () => {
    main.emit("did-start-navigation", { isMainFrame: true, isSameDocument: true });
    throw new Error("unavailable");
  };
  await manager.openChat(target);
  assert.deepEqual(fallback, [target]);
});
