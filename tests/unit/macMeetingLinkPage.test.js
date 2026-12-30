"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const page = require("../../app/mainAppWindow/macMeetingLinkPage");

test("meeting link page hides the Teams shell and observes Leave", async () => {
  let hangup = null;
  let click;
  let notify;
  let css = "";
  const document = {
    addEventListener(type, listener) { click = listener; },
    removeEventListener() { click = null; },
    querySelector(selector) {
      if (selector === "#hangup-button") return hangup;
      if (selector === '[data-tid="calling-prejoin-screen"]') return null;
      return null;
    },
    head: { append(node) { css = node.textContent; } },
    createElement() { return { textContent: "" }; },
  };
  const MutationObserver = class {
    constructor(callback) { notify = callback; }
    observe() {}
    disconnect() {}
  };
  const step = vm.runInNewContext(`(${page.toString()})()`, { document, MutationObserver });
  assert.match(css, /app-layout-area--nav/);
  assert.match(css, /app-layout-area--title-bar/);
  assert.doesNotMatch(css, /app-bar/);
  assert.match(css, /unified-areas/);
  assert.equal(step(), "open");
  hangup = {};
  assert.equal(step(), "call");
  click({ target: { closest: selector => selector === "#hangup-button" ? hangup : null } });
  hangup = null;
  for (let i = 0; i < 6; i++) assert.equal(step(), "ending");
  assert.equal(step(), "done");
  assert.equal(await step.exited, "done");
  assert.equal(click, null);
  notify?.();
});

test("meeting link page closes promptly after prejoin Cancel", async () => {
  let prejoin = {};
  let click;
  const document = {
    addEventListener(type, listener) { click = listener; },
    removeEventListener() { click = null; },
    querySelector(selector) {
      if (selector === '[data-tid="calling-prejoin-screen"]') return prejoin;
      return null;
    },
    head: { append() {} },
    createElement() { return { textContent: "" }; },
  };
  const MutationObserver = class { observe() {} disconnect() {} };
  const step = vm.runInNewContext(`(${page.toString()})()`, { document, MutationObserver });
  assert.equal(step(), "open");
  click({ target: { closest: selector => selector === '[data-tid="prejoin-cancel-button"]' ? {} : null } });
  prejoin = null;
  assert.equal(step(), "done");
  assert.equal(await step.exited, "done");
});
