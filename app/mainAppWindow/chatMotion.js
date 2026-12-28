"use strict";

const modes = ["Off", "Subtle", "Smooth"];

function motionMenu(store) {
  const saved = store.get("chatMotion");
  const current = modes.includes(saved) ? saved : "Subtle";
  return {
    label: "Window Animation",
    submenu: modes.map(label => ({
      label, type: "radio", checked: label === current,
      click: () => store.set("chatMotion", label),
    })),
  };
}

// Fade only the blank window. Finish synchronously before revealing Teams.
function chatMotion(win, mode) {
  if (mode === "Off") return;
  const smooth = mode === "Smooth";
  const duration = smooth ? 130 : 80;
  const from = smooth ? 0.5 : 0.75;
  const start = performance.now();
  let timer;
  function finish() {
    clearTimeout(timer);
    win.removeListener("closed", finish);
    if (!win.isDestroyed()) win.setOpacity(1);
  }
  function tick() {
    if (win.isDestroyed()) return;
    const progress = (performance.now() - start) / duration;
    if (progress >= 1) return finish();
    win.setOpacity(1 - (1 - from) * (1 - progress) ** 2);
    timer = setTimeout(tick, 16);
  }
  win.once("closed", finish);
  tick();
  return finish;
}

module.exports = chatMotion;
module.exports.motionMenu = motionMenu;
