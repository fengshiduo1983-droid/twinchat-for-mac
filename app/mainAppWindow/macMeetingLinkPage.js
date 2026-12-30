"use strict";

// Runs in the meeting window's isolated world. It only hides the Teams shell
// around the meeting and observes Leave / prejoin Cancel.
module.exports = function meetingLinkPage() {
  const doc = document;
  const css = doc.createElement("style");
  css.textContent = `
    [data-tid="app-layout-area--nav"],
    [data-tid="app-layout-area--title-bar"] { display: none !important; }
    [data-tid="app-layout-area--unified-areas"] {
      margin: 0 !important;
      border-radius: 0 !important;
      border: none !important;
    }
  `;
  doc.head.append(css);
  let joined = false;
  let leaving = false;
  let cancelling = false;
  let missing = 0;
  let done = false;
  let resolveExit;
  const exited = new Promise(resolve => { resolveExit = resolve; });
  const observer = new MutationObserver(check);
  function finish() {
    if (done) return;
    done = true;
    observer.disconnect();
    doc.removeEventListener("click", onLeave, true);
    resolveExit("done");
  }
  function onLeave(event) {
    if (!joined && event.target.closest?.('[data-tid="prejoin-cancel-button"]')) cancelling = true;
    if (event.target.closest?.("#hangup-button")) leaving = true;
  }
  function check() {
    if (doc.querySelector("#hangup-button")) {
      joined = true;
      missing = 0;
      return;
    }
    if (joined) {
      if (leaving && ++missing >= 7) finish();
      return;
    }
    if (cancelling && !doc.querySelector('[data-tid="calling-prejoin-screen"]')) finish();
  }
  doc.addEventListener("click", onLeave, true);
  observer.observe(doc.documentElement, { childList: true, subtree: true });
  function step() {
    check();
    return done ? "done" : joined ? (doc.querySelector("#hangup-button") ? "call" : "ending") : "open";
  }
  step.exited = exited;
  return step;
};
