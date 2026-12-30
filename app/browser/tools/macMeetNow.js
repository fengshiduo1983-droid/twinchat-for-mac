"use strict";

const { isTeamsHost } = require("../../helpers/teamsHosts");
const { addNativeListener } = require("../../helpers/nativeListener");

const BUTTON = 'button,[role="link"],[role="button"],[role="tab"],[role="menuitem"]';
const MEET = /^(meet now|立即开会|立即会议|立即開會|立即會議)$/i;
const CALENDAR = /^(calendar|日历|行事曆)(?:$|\s|,|，)/i;
const START = /^(start meeting|开始会议|開始會議)$/i;

function matches(button, pattern) {
  return [button.innerText, button.getAttribute("aria-label"), button.title]
    .some(value => value && pattern.test(value.trim()));
}

function findButton(doc, pattern) {
  return Array.from(doc.querySelectorAll(BUTTON)).find(button =>
    button.checkVisibility() && !button.disabled && matches(button, pattern));
}

function onCalendar(doc) {
  return CALENDAR.test(doc.title) ||
    doc.querySelector('[data-tid*="calendar" i][aria-selected="true"]') ||
    doc.querySelector("[data-tid=calendar_header_open_meet_now_flyout_button]");
}

function init(config, ipc) {
  if (process.platform !== "darwin" || !config.media?.meetingPopout?.auto ||
      location.protocol !== "https:" || !isTeamsHost(location.hostname)) return;
  let flyout;
  let pending;
  function watchFlyout() {
    pending?.disconnect();
    const inspect = () => {
      if (flyout) {
        if (!flyout.box.isConnected || !flyout.start.isConnected ||
            flyout.box.closest('[hidden], [aria-hidden="true"]')) clear();
        return;
      }
      const start = document.querySelector("[data-tid=meet_now_calendar_flyout_start_meeting_button]") ||
        findButton(document.querySelector('[role=dialog]') || empty, START);
      if (start?.checkVisibility()) prepare(start);
    };
    const observer = new MutationObserver(inspect);
    observer.observe(document.body, {
      childList: true, subtree: true, attributes: true, attributeFilter: ["hidden", "aria-hidden"],
    });
    const timeout = setTimeout(() => {
      if (!flyout) observer.disconnect();
    }, 5000);
    pending = { disconnect() {
      clearTimeout(timeout);
      observer.disconnect();
    }};
    inspect();
  }
  function clear(starting = false) {
    pending?.disconnect();
    pending = null;
    if (!flyout) return;
    if (starting !== true) ipc.send("mac-calendar-meeting", "cancel");
    flyout = null;
  }
  function prepare(start) {
    let box = start.closest("[role=dialog]") || start.parentElement;
    while (box && !box.querySelector("input")) box = box.parentElement;
    if (!box || box === document.body || box === document.documentElement || box.querySelector('[data-tid="app-bar"]')) return;
    flyout = { box, start };
    ipc.send("mac-calendar-meeting", "prepare");
  }
  const empty = document.createDocumentFragment();
  addNativeListener(window, "click", event => {
    if (!event.isTrusted) return;
    const button = event.target.closest?.(BUTTON);
    if (!button) return;
    if (matches(button, MEET) && onCalendar(document)) {
      watchFlyout();
    }
    if (!matches(button, START) || !onCalendar(document)) return;
    if (!flyout) prepare(button);
    if (flyout?.start !== button) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const name = flyout.box.querySelector("input")?.value;
    const close = findButton(flyout.box, /^(close|关闭|關閉|dismiss)$/i);
    clear(true);
    if (close) close.click();
    else button.dispatchEvent(new KeyboardEvent("keydown", {key:"Escape",code:"Escape",bubbles:true}));
    ipc.send("mac-calendar-meeting", "start", name);
  }, true);
  addNativeListener(window, "pagehide", clear);
}

module.exports = { init };
