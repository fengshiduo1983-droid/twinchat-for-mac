"use strict";

const { isTeamsHost } = require("../../helpers/teamsHosts");
const { addNativeListener } = require("../../helpers/nativeListener");

const BUTTON = 'button,[role="link"],[role="button"],[role="tab"],[role="menuitem"]';
const MEET = /^(meet now|立即开会|立即会议|立即開會|立即會議)$/i;
const CALENDAR = /^(calendar|日历|行事曆)(?:$|\s|,|，)/i;
const START = /^(start meeting|开始会议|開始會議)$/i;
const GET_LINK = /^(get a link to share|get a link|copy meeting link|复制会议链接|複製會議連結|获取链接|取得連結)$/i;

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

function findLink(doc) {
  const dialogs = Array.from(doc.querySelectorAll('[role="dialog"]'));
  const roots = dialogs.length ? dialogs : [doc];
  for (const root of roots) {
    for (const input of root.querySelectorAll("input")) {
      const value = input.value || "";
      if (!/^https:\/\//i.test(value)) continue;
      const label = [input.getAttribute("aria-label"), input.placeholder, input.getAttribute("data-tid")]
        .filter(Boolean).join(" ");
      if (/meeting link|会议链接|會議連結/i.test(label) || /\/(meet|meeting)\b/i.test(value)) return value;
    }
  }
  return null;
}

function init(config, ipc) {
  if (process.platform !== "darwin" || !config.media?.meetingPopout?.auto ||
      location.protocol !== "https:" || !isTeamsHost(location.hostname)) return;
  let flyout;
  let pending;
  let waiting = false;
  let linkTimer;
  let lastName = "";
  function stopWait() {
    waiting = false;
    clearTimeout(linkTimer);
    linkTimer = null;
  }
  function watchFlyout() {
    pending?.disconnect();
    const inspect = () => {
      if (waiting) return;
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
    stopWait();
    if (!flyout) return;
    if (starting !== true) ipc.send("mac-calendar-meeting", "cancel");
    flyout = null;
  }
  function prepare(start) {
    let box = start.closest("[role=dialog]") || start.parentElement;
    while (box && !box.querySelector("input")) box = box.parentElement;
    if (!box || box === document.body || box === document.documentElement || box.querySelector('[data-tid="app-bar"]')) return;
    flyout = { box, start };
    const input = box.querySelector("input");
    if (input && !/^https:\/\//i.test(input.value || "")) lastName = input.value;
    ipc.send("mac-calendar-meeting", "prepare");
  }
  function closeDialog(box) {
    const dialog = (box?.isConnected ? box : null) || document.querySelector('[role="dialog"]');
    const close = dialog?.querySelector("[data-tid=meet_now_calendar_flyout_icon_dismiss_button]") ||
      (dialog && findButton(dialog, /^(close|关闭|關閉|dismiss)$/i));
    if (close) {
      close.click();
      return;
    }
    const target = dialog?.querySelector("[data-tid=meet_now_calendar_flyout_start_meeting_button]") ||
      document.querySelector("[data-tid=calendar_header_open_meet_now_flyout_button]");
    target?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true }));
  }
  function waitForLink(box, name) {
    if (waiting) return;
    waiting = true;
    const deadline = Date.now() + 8000;
    const tick = () => {
      const link = findLink(document);
      if (link) {
        stopWait();
        clear(true);
        closeDialog(box);
        ipc.send("mac-calendar-meeting", "start", name, link);
        return;
      }
      if (Date.now() > deadline) {
        stopWait();
        return;
      }
      linkTimer = setTimeout(tick, 50);
    };
    tick();
  }
  const empty = document.createDocumentFragment();
  addNativeListener(window, "click", event => {
    if (!event.isTrusted) return;
    const button = event.target.closest?.(BUTTON);
    if (!button) return;
    if (matches(button, MEET) && onCalendar(document)) {
      watchFlyout();
      return;
    }
    if (!onCalendar(document)) return;
    if (matches(button, GET_LINK)) {
      if (flyout && !findLink(document)) {
        const input = flyout.box.querySelector("input");
        if (input && !/^https:\/\//i.test(input.value || "")) lastName = input.value;
      }
      return;
    }
    if (!matches(button, START)) return;
    if (!flyout || flyout.start !== button) prepare(button);
    if (flyout?.start !== button) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const existing = findLink(document);
    if (existing) {
      const box = flyout.box;
      clear(true);
      closeDialog(box);
      ipc.send("mac-calendar-meeting", "start", lastName, existing);
      return;
    }
    const nameInput = flyout.box.querySelector("input");
    const name = nameInput && !/^https:\/\//i.test(nameInput.value || "") ? nameInput.value : lastName;
    lastName = name;
    const getLink = flyout.box.querySelector("[data-tid=meet_now_calendar_flyout_get_meeting_link_button]") ||
      findButton(flyout.box, GET_LINK);
    if (getLink) getLink.click();
    waitForLink(flyout.box, name);
  }, true);
  addNativeListener(window, "pagehide", clear);
}

module.exports = { init };
