const test = require("node:test");
const assert = require("node:assert/strict");
const { chatTarget } = require("../../app/mainAppWindow/chatTarget");

const page = "https://teams.cloud.microsoft/";
test("Mac chat links rebuild the route on the active Teams origin", () => {
  for (const id of ["19:abc_123@thread.v2", "19:a-b_c@unq.gbl.spaces"]) {
    const encoded = encodeURIComponent(id);
    const expected = page + "#/l/chat/" + encoded + "/conversations";
    assert.equal(chatTarget(page, id), expected);
    assert.equal(chatTarget(page, expected), expected);
    assert.equal(chatTarget(page, "https://teams.microsoft.com/l/message/" + encoded + "/123?context=discard"), expected);
  }
});

test("Mac chat rejects redirects, login pages, channels and malformed links", () => {
  const id = "19:abc@thread.v2";
  for (const prefix of ["http://teams.microsoft.com", "https://teams.microsoft.com.invalid", "https://example.org"]) {
    assert.equal(chatTarget(prefix, id), null);
    assert.equal(chatTarget(page, prefix + "/l/chat/" + id), null);
  }
  for (const input of [null, page + "l/chat/%GG", "19:abc@thread.tacv2", id + "/other"]) {
    assert.equal(chatTarget(page, input), null);
  }
});

test("Mac menu awaits clipboard and handles Cmd Shift O before page input", async () => {
  const fs = require("node:fs");
  const vm = require("node:vm");
  const { createRequire } = require("node:module");
  const { EventEmitter } = require("node:events");
  const path = require.resolve("../../app/menus/macChatMenu");
  const local = createRequire(path);
  const main = new EventEmitter();
  const id = "19:alpha@thread.v2";
  main.getURL = () => page;
  main.executeJavaScript = async () => id;
  let commands;
  const electron = {
    Menu: { getApplicationMenu: () => ({ insert: (_, menu) => { commands = menu.submenu; } }), setApplicationMenu() {} },
    MenuItem: class { constructor(options) { Object.assign(this, options); } },
    clipboard: { readText: async () => "  " + page + "l/message/" + encodeURIComponent(id) + "/123 " },
    dialog: { showMessageBox: () => assert.fail("Unexpected warning") },
  };
  const mod = {};
  vm.runInNewContext(fs.readFileSync(path, "utf8"), {
    module: mod, require: (key) => key === "electron" ? electron : local(key),
  });
  const urls = [];
  mod.exports(main, { open: () => assert.fail("Wrong window") }, { openChat: (url) => urls.push(url) },
    undefined, { startupConfig: { macDockIcon: "E1" }, settingsStore: new Map() });
  const motion = commands.find(item => item.label === "Window Animation").submenu;
  assert.deepEqual(Array.from(motion, item => item.label), ["Off", "Subtle", "Smooth"]);
  assert.equal(motion[1].checked, true);
  const icons = commands.find(item => item.label === "Dock Icon").submenu;
  assert.deepEqual(Array.from(icons, item => item.label), ["Apple", "Bubbles"]);
  assert.equal(icons[0].checked, true);
  await commands[2].click();
  let prevented = false;
  main.emit("before-input-event", { preventDefault() { prevented = true; } },
    { type: "keyDown", code: "KeyO", meta: true, shift: true });
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(prevented, true);
  assert.deepEqual(urls, [chatTarget(page, id), chatTarget(page, id)]);
});

test("Mac clipboard recognizes rich links and keeps the current Teams origin", async () => {
  const read = require("../../app/mainAppWindow/copiedChat");
  const id = "19:alpha@thread.v2";
  const url = page + "l/message/" + encodeURIComponent(id) + "/123";
  for (const value of [
    "Chat: " + url,
    url.replace("https:", "msteams:"),
    page + "v2/?chatId=" + encodeURIComponent(id),
    "https://eu.safelinks.protection.outlook.com/?url=" + encodeURIComponent(url),
  ]) assert.equal(await read(page, { readText: async () => value }), chatTarget(page, id));
  const rich = (link) => ({
    readText: async () => "Link",
    read: async () => [{ types: ["text/html"], getType: async () => new Blob(['<a href="' + link + '">Link</a>']) }],
  });
  assert.equal(await read(page, rich(url)), chatTarget(page, id));
  assert.equal(await read(page, rich(url.replace("teams.cloud.microsoft", "example.com"))), null);
});

test("Mac copied meeting links retain join parameters only on allowed Teams hosts", async () => {
  const read = require("../../app/mainAppWindow/copiedChat");
  const parse = (link) => read(page, { readText: async () => link });
  for (const link of [
    "https://teams.live.com/meet/123456789?p=test",
    "https://teams.microsoft.com/meet/987654321?p=test",
    "https://teams.microsoft.com/l/meetup-join/19%3Ameeting_example%40thread.v2/0?context=test",
  ]) assert.equal(await parse(link), link);
  for (const input of ["https://example.org/meet/123", "https://teams.live.com/meet/not-a-number",
    "https://teams.microsoft.com/meet/1 https://teams.live.com/meet/2"]) {
    assert.equal(await parse(input), null);
  }
});

test("Mac chat pool shares the prepared page, focuses by thread and drops closed windows", () => {
  const { EventEmitter } = require("node:events");
  const ChatWindows = require("../../app/mainAppWindow/chatWindows");
  const managers = [];
  const pool = new ChatWindows(() => {
    const win = Object.assign(new EventEmitter(), {
      isVisible: () => false, isDestroyed: () => false, isMinimized: () => false, webContents: { isDestroyed: () => true },
    });
    const manager = {
      prepare() { this.hasPage = true; },
      owns: (sender) => win.webContents === sender,
      open(options) {
        if (options) this.target = options.url;
        else this.focused = true;
        return win;
      },
    };
    managers.push(manager);
    return manager;
  });
  pool.prepare(page);
  const a = chatTarget(page, "19:A@thread.v2");
  const b = chatTarget(page, "19:B@thread.v2");
  const first = pool.openChat(a);
  const second = pool.openChat(b);
  assert.notEqual(first, second);
  assert.equal(managers.length, 2);
  assert.equal(pool.openChat(a), first);
  assert.equal(managers[0].focused, true);
  assert.equal(pool.owner(second.webContents), managers[1]);
  managers[1].windowInCall = second;
  assert.equal(pool.callExcept(first.webContents), second);
  assert.equal(pool.callExcept(second.webContents), null);
  first.emit("closed");
  assert.equal(pool.owner(first.webContents), null);
  assert.notEqual(pool.openChat(a), first);
});

test("Mac chat keeps one spare and raises the selected sibling without reloading", () => {
  const { EventEmitter } = require("node:events");
  const ChatWindows = require("../../app/mainAppWindow/chatWindows");
  const parent = { isDestroyed: () => false };
  const calls = [];
  const pool = new ChatWindows(() => {
    const win = Object.assign(new EventEmitter(), {
      webContents: { isDestroyed: () => true },
      isMinimized: () => false, isVisible: () => true, isDestroyed: () => false,
      getParentWindow: () => parent,
      setParentWindow: (value) => calls.push(value),
      moveTop: () => calls.push("top"), focus: () => calls.push("focus"),
    });
    return {
      prepare() { this.hasPage = true; calls.push("prepare"); },
      open(options) { if (options) calls.push("load"); return win; },
    };
  });
  const target = chatTarget(page, "19:alpha@thread.v2");
  pool.prepare(page);
  pool.openChat(target);
  pool.prepare(page);
  pool.prepare(page);
  pool.openChat(target);
  assert.deepEqual(calls, ["prepare", "load", "prepare", null, parent, "top", "focus"]);
});

test("Mac scheme C waits for account controls even after navigation", async () => {
  const { EventEmitter } = require("node:events");
  const main = Object.assign(new EventEmitter(), {
    isDestroyed: () => false, getURL: () => page, executeJavaScript: async () => true,
  });
  const prepared = [];
  require("../../app/mainAppWindow/prepareChat")(main, { prepare: (url) => prepared.push(url) });
  main.emit("did-navigate", {}, page);
  assert.deepEqual(prepared, []);
  main.emit("dom-ready");
  await new Promise((resolve) => setTimeout(resolve, 160));
  assert.deepEqual(prepared, [page]);
});
