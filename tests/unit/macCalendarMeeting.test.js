"use strict";

const {test} = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const page = require("../../app/mainAppWindow/macMeetingPage");

test("meeting setup advances immediately between different buttons and leaves Join now to the user", () => {
  const clicks = [];
  let visible = false;
  const button = textContent => ({ textContent, getClientRects: () => [1], click: () => clicks.push(textContent) });
  const buttons = [button("Calendar")];
  const document = {
    addEventListener() {}, head: {append() {}}, createElement: () => ({}),
    documentElement: { classList: {add() {visible = true;},remove() {visible = false;}} },
    querySelector: () => null, querySelectorAll: () => buttons,
  };
  const MutationObserver = class { observe() {} disconnect() {} };
  const step = vm.runInNewContext(`(${page.toString()})(null)`, {document, MutationObserver});
  step();
  assert.deepEqual(clicks, ["Calendar"]);
  buttons.push(button("Meet now"));
  step();
  step();
  assert.deepEqual(clicks, ["Calendar", "Meet now"]);
  buttons.push(button("Start meeting"));
  assert.equal(step(), "prepared");
  assert.equal(step(), "prepared");
  assert.deepEqual(clicks, ["Calendar", "Meet now"]);
  assert.equal(step("Test"), "loading");
  buttons.push(button("Join now"));
  assert.equal(step(), "preview");
  assert.ok(visible);
  assert.deepEqual(clicks, ["Calendar", "Meet now", "Start meeting"]);
  document.querySelector = selector => selector === "#hangup-button" ? {} : null;
  assert.equal(step(), "call");
  document.querySelector = () => null;
  for (let i = 0; i < 6; i++) assert.equal(step(), "ending");
  assert.equal(step(), "done");
  assert.ok(visible); // Keep the last frame during a transient toolbar rebuild.
});

test("an immediate Start authorizes setup before the first child DOM is ready", () => {
  const clicks = [];
  const buttons = ["Start meeting"].map(textContent => ({
    textContent, getClientRects: () => [1], click: () => clicks.push(textContent),
  }));
  const document = {
    addEventListener() {}, head: {append() {}}, createElement: () => ({}), documentElement: {},
    querySelector: () => null, querySelectorAll: () => buttons,
  };
  const MutationObserver = class { observe() {} disconnect() {} };
  const step = vm.runInNewContext(`(${page.toString()})(null)`, {document, MutationObserver});
  assert.deepEqual(clicks, []);
  step("");
  step("");
  assert.deepEqual(clicks, ["Start meeting"]);
});

test("in-call checks leave the Teams invitation and contact list alone", () => {
  const css = {};
  const document = {
    addEventListener() {}, head: {append() {}}, createElement: () => css,
    documentElement: {classList: {add() {}}},
    querySelector(selector) {
      assert.equal(selector, "#hangup-button");
      return {};
    },
  };
  const MutationObserver = class { observe() {} disconnect() {} };
  const step = vm.runInNewContext(`(${page.toString()})(null)`, {document, MutationObserver});
  for (let i = 0; i < 3; i++) assert.equal(step(), "call");
  assert.doesNotMatch(css.textContent, /twinCard|share_meeting_invite|role=.?(?:alert)?dialog/i);
});

test("Leave waits for Teams to remove hangup and completes without a timer", async () => {
  let hangup = true;
  let click;
  let notify;
  let closed = false;
  const document = {
    head: {append() {}}, createElement: () => ({}),
    documentElement: {classList: {add() {}, remove() {closed = true;}}},
    querySelector: selector => selector === "#hangup-button" && hangup ? {} : null,
    addEventListener(type, listener) { click = listener; },
    removeEventListener() { click = null; },
  };
  const MutationObserver = class {
    constructor(callback) { this.callback = callback; }
    observe(target) { if (target === document.documentElement) notify = this.callback; }
    disconnect() {}
  };
  const step = vm.runInNewContext(`(${page.toString()})(null)`, {document, MutationObserver});
  hangup = false;
  notify();
  assert.equal(closed, false);
  hangup = true;
  notify();
  click({target: {closest: selector => selector === "#hangup-button"}});
  notify();
  assert.equal(closed, false);
  hangup = false;
  notify();
  assert.equal(closed, true);
  assert.equal(await step.exited, "done");
  assert.equal(click, null);
});

test("Cancel waits for prejoin removal without waiting for a calendar poll", async () => {
  let click, notify;
  let preview = true;
  let hidden = false;
  const document = {
    head: {append() {}}, createElement: () => ({}),
    documentElement: {classList: {add() {}, remove() {hidden = true;}}},
    querySelector: selector => selector === '[data-tid="calling-prejoin-screen"]' && preview ? {} : null,
    querySelectorAll: () => ["Start meeting", "Join now"].map(textContent => ({
      textContent, getClientRects: () => [1], click() {},
    })),
    addEventListener(type, listener) { click = listener; },
    removeEventListener() { click = null; },
  };
  const MutationObserver = class {
    constructor(callback) { this.callback = callback; }
    observe(target) { if (target === document.documentElement) notify = this.callback; }
    disconnect() {}
  };
  const step = vm.runInNewContext(`(${page.toString()})("")`, {document, MutationObserver});
  assert.equal(step(), "preview");
  click({target: {closest: selector => selector === '[data-tid="prejoin-cancel-button"]'}});
  notify();
  assert.equal(hidden, false);
  preview = false;
  notify();
  assert.equal(hidden, true);
  assert.equal(await step.exited, "done");
});

test("clicking Join now requests a handoff before the hangup control mounts", () => {
  let click;
  let hangup = false;
  const buttons = ["Start meeting", "Join now"].map(textContent => ({
    textContent, innerText: textContent, getClientRects: () => [1], click() {},
  }));
  const document = {
    head: {append() {}}, createElement: () => ({}),
    documentElement: {classList: {add() {}, remove() {}}},
    querySelector: selector => selector === "#hangup-button" && hangup ? {} : null,
    querySelectorAll: () => buttons,
    addEventListener(type, listener) { click = listener; },
    removeEventListener() { click = null; },
  };
  const MutationObserver = class { observe() {} disconnect() {} };
  const step = vm.runInNewContext(`(${page.toString()})("")`, {document, MutationObserver});
  assert.equal(step(), "preview");
  click({target: {closest: selector => selector.startsWith("button,") ? buttons[1] : null}});
  assert.equal(step(), "joining");
  hangup = true;
  assert.equal(step(), "call");
});
