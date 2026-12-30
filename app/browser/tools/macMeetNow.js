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
  let modal;
  let pending;
  function watchFlyout() {
    pending?.disconnect();
    const observer = new MutationObserver(() => {
      const start = document.querySelector("[data-tid=meet_now_calendar_flyout_start_meeting_button]") ||
        findButton(document.querySelector('[role=dialog]') || empty, START);
      if (start && !modal) center(start);
      if (modal && (!modal.box.isConnected || !modal.start.isConnected)) clear();
    });
    observer.observe(document.body, {childList: true, subtree: true});
    const timeout = setTimeout(() => {
      if (!modal) observer.disconnect();
    }, 5000);
    pending = { disconnect() {
      clearTimeout(timeout);
      observer.disconnect();
    }};
  }
  function clear(starting = false) {
    pending?.disconnect();
    pending = null;
    if (!modal) return;
    if (starting !== true) ipc.send("mac-calendar-meeting", "cancel");
    modal.box.querySelector("[data-twin-actions]")?.removeAttribute("data-twin-actions");
    modal.box.removeAttribute("data-twin-create");
    modal.style.remove();
    modal = null;
  }
  function center(start) {
    let box = start.closest("[role=dialog]") || start.parentElement;
    while (box && !box.querySelector("input")) box = box.parentElement;
    if (!box || box === document.body || box.querySelector('[data-tid="app-bar"]')) return;
    const style = document.createElement("style");
    style.textContent = `
      [data-twin-create] {
        position:fixed!important; inset:0!important; margin:auto!important; transform:none!important;
        width:min(600px,94vw)!important; max-width:94vw!important; height:fit-content!important;
        padding:24px!important; border-radius:8px!important; box-sizing:border-box!important;
        background:var(--colorNeutralBackground1,#fff)!important;
        box-shadow:0 12px 42px #0004,0 0 0 200vmax #0005!important;
        z-index:2147483646!important;
      }
      [data-twin-create] > div {width:100%!important;max-width:none!important} [data-twin-create] input {width:100%!important}
    `;
    const actions = start.parentElement;
    if (actions.querySelectorAll("button").length === 2) {
      actions.setAttribute("data-twin-actions", "");
      style.textContent += `
        [data-twin-create] [data-twin-actions] {
          display:flex!important;flex-direction:row!important;gap:8px!important;
          justify-content:flex-end!important; margin-top:18px!important;
        }
        [data-twin-create] [data-twin-actions] button {
          width:auto!important;flex:0 0 auto!important;margin:0!important;min-height:32px!important;
        }
        [data-twin-create] [data-tid=meet_now_calendar_flyout_start_meeting_button] {order:-1!important}
        [data-twin-create] [data-twin-actions] button:before {
          content:"";width:16px;height:16px;margin-right:6px;background:currentColor;
          mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 20 20'%3E%3Cpath fill='none' stroke='black' stroke-width='1.5' d='M8 6H6a4 4 0 0 0 0 8h2M12 6h2a4 4 0 0 0 0-8h-2M6 10h8'/%3E%3C/svg%3E") center/contain no-repeat;
        }
        [data-twin-create] [data-twin-actions] button[data-tid=meet_now_calendar_flyout_start_meeting_button]:before {
          mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 20 20'%3E%3Cpath fill='none' stroke='black' stroke-width='1.5' d='M2 5H13V15H2ZM13 8L18 5V15L13 12'/%3E%3C/svg%3E");
        }
      `;
    }
    document.head.append(style);
    box.setAttribute("data-twin-create", "");
    modal = { box, start, style };
    ipc.send("mac-calendar-meeting", "prepare");
  }
  const empty = document.createDocumentFragment();
  function restrict(event) {
    if (!modal?.box.isConnected || modal.box.contains(event.target)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    modal.box.querySelector("input")?.focus();
  }
  for (const type of ["pointerdown", "mousedown", "click", "focusin"]) {
    addNativeListener(window, type, restrict, true);
  }
  addNativeListener(window, "click", event => {
    if (!event.isTrusted) return;
    const button = event.target.closest?.(BUTTON);
    if (!button) return;
    if (matches(button, MEET) && onCalendar(document)) {
      watchFlyout();
    }
    if (!matches(button, START) || !onCalendar(document)) return;
    if (!modal) center(button);
    if (modal?.start !== button) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const name = modal.box.querySelector("input")?.value;
    const close = findButton(modal.box, /^(close|关闭|關閉|dismiss)$/i);
    clear(true);
    if (close) close.click();
    else button.dispatchEvent(new KeyboardEvent("keydown", {key:"Escape",code:"Escape",bubbles:true}));
    ipc.send("mac-calendar-meeting", "start", name);
  }, true);
  addNativeListener(window, "pagehide", clear);
}

module.exports = { init };
