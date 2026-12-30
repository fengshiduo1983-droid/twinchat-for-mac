"use strict";

// Runs in the meeting window's isolated world, without Electron privileges.
module.exports = function meetingPage(name) {
  const doc = document;
  const root = doc.documentElement;
  const css = doc.createElement("style");
  css.textContent = `
    [data-tid="experience-layout"] > :has([data-tid="app-layout-area--unified-areas"]) {
      display:block!important; padding:0!important; overflow:hidden!important;
    }
    [data-tid="app-layout-area--unified-areas"] {
      display:flex!important;flex-direction:column!important; position:absolute!important;inset:0!important;
      width:100%!important;height:100%!important;margin:0!important;border-radius:0!important;border:none!important;
    }
    [data-tid="app-layout-area--header"] {flex:0 0 auto!important}
    [data-tid="app-layout-area--main"] {flex:1 1 auto!important;min-height:0!important}
    html:not(.meetingVisible) body { opacity:0!important; pointer-events:none!important }
    html:not(.meetingVisible) { background:#ededed!important }
    [data-tid="experience-layout"] > :has([data-tid="app-layout-area--unified-areas"]) {
      position:fixed!important; inset:0!important; width:100vw!important;height:100vh!important;
      max-width:none!important; margin:0!important; border:0!important; border-radius:0!important;
      z-index:5!important;visibility:visible!important;background:var(--colorNeutralBackground1,#fff);
    }
    [data-tid="app-bar"],[data-tid="experience-layout"] > :not(:has([data-tid="app-layout-area--unified-areas"])):not([data-tid="app-layout-area--unified-areas"]) {visibility:hidden!important}
    html.meetingVisible:has([data-tid="calendar_header_open_meet_now_flyout_button"]):not(:has(#hangup-button)) body {opacity:0!important}
  `;
  css.textContent += `
    html.twinFallback:not(.meetingVisible)::before {
      content:"Preparing meeting…";position:fixed;inset:0;display:grid;place-items:center;
      color:#606060;font:15px -apple-system,sans-serif;opacity:0;animation:twinReady 0s .3s forwards;
    }
    @keyframes twinReady { to {opacity:1} }
  `;
  doc.head.append(css);
  let started = false, preview = false, joined = false, missing = 0;
  let lastTarget, lastClick = 0;
  function button(pattern) {
    return [...doc.querySelectorAll('button,[role=button],[role=tab],[role=menuitem]')].find(el =>
      !el.disabled && el.getClientRects().length &&
      [el.innerText, el.textContent, el.ariaLabel, el.title].some(value => value && pattern.test(value.trim())));
  }
  function reveal() {
    root.classList.add("meetingVisible");
    missing = 0;
  }
  // Observe the Teams transition before the next paint, including a fast
  // Join followed by Leave between two main-process status checks.
  let hangup;
  let leaving = false;
  let resolveExit;
  const exited = new Promise(resolve => { resolveExit = resolve; });
  function onLeave(event) {
    if (event.target.closest?.("#hangup-button")) leaving = true;
  }
  function checkExit() {
    if (hangup?.isConnected && hangup.id === "hangup-button") return;
    hangup = doc.querySelector("#hangup-button");
    if (hangup) {
      joined = true;
      missing = 0;
      return;
    }
    if (!joined || (!leaving && !doc.querySelector("[data-tid=calendar_header_open_meet_now_flyout_button]"))) return;
    exitObserver.disconnect();
    doc.removeEventListener("click", onLeave, true);
    root.classList.remove("meetingVisible");
    resolveExit("done");
  }
  const exitObserver = new MutationObserver(checkExit);
  function step(confirmedName) {
    if (typeof confirmedName === "string") name = confirmedName;
    if (doc.querySelector("#hangup-button")) {
      observer.disconnect();
      if (!joined) watchExit();
      joined = true;
      reveal();
      return "call";
    }
    if (joined) {
      return ++missing >= 7 ? "done" : "ending";
    }
    if (started) {
      const join = button(/^(join now|立即加入|现在加入|現在加入)$/i);
      if (join && !preview) {
        observer.disconnect();
        const input = doc.querySelector('[data-tid="calling-prejoin-screen"] input[type=text], [data-tid="calling-prejoin-screen"] input:not([type])');
        if (input && name && input.value !== name) {
          Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, name);
          input.dispatchEvent(new Event("input", { bubbles:true }));
        }
        preview = true;
        watchExit();
        reveal();
      }
      if (preview && !join && (doc.querySelector("[data-tid=calendar_header_open_meet_now_flyout_button]") || button(/^(join with an id|使用 ID 加入|new meeting|新建会议)$/i))) {
        root.classList.remove("meetingVisible");
        if (++missing >= 6) return "done";
      }
      return preview ? "preview" : "loading";
    }
    const start = doc.querySelector("[data-tid=meet_now_calendar_flyout_start_meeting_button]") || button(/^(start meeting|开始会议|開始會議)$/i);
    if (start) {
      if (name === null) return "prepared";
      started = true;
      start.click();
      return "loading";
    }
    const meet = doc.querySelector("[data-tid=calendar_header_open_meet_now_flyout_button]") || button(/^(meet now|立即开会|立即会议|立即開會|立即會議)$/i);

    const target = meet || button(/^(calendar|日历|行事曆)(?:$|\s|,|，)/i);
    const next = meet ? "meet" : "calendar";
    if (target && (next !== lastTarget || Date.now() - lastClick > 1800)) {
      lastTarget = next;
      lastClick = Date.now();
      target.click();
    }
    return "loading";
  }
  let watching = false;
  function watchExit() {
    if (watching) return;
    watching = true;
    doc.addEventListener("click", onLeave, true);
    exitObserver.observe(root, {childList:true, subtree:true});
    checkExit();
  }
  step.exited = exited;
  // React mounts each panel asynchronously. Coalesce mutations into one check per frame.
  let scheduled = false;
  const observer = new MutationObserver(() => {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      if (!preview && !joined) step();
    });
  });
  observer.observe(doc.body, { childList:true, subtree:true });
  step();
  return step;
};
