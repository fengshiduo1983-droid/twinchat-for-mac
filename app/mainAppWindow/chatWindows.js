"use strict";
const focusedChat = require("./focusedChat");

// One account per main window. Keep thread keys in memory only.
module.exports = class ChatWindows {
  #create;
  #spare;
  #origin;
  #refill;
  #active = null;
  #entries = new Map();

  constructor(create) {
    this.#create = create;
  }

  prepare(url) {
    this.#origin = url;
    if (this.#spare?.hasPage) return;
    const spare = this.#create();
    spare.prepare(url);
    this.#spare = spare;
  }

  // A focused macOS child can still sit underneath a more recently added
  // sibling. Reinsert it in the parent group without changing its window level.
  #raise(win) {
    this.#active = win;
    const front = () => {
      if (this.#active !== win || win.isDestroyed() || !win.isVisible()) return;
      const parent = win.getParentWindow();
      if (parent && !parent.isDestroyed()) {
        win.setParentWindow(null);
        win.setParentWindow(parent);
      }
      win.moveTop();
      win.focus();
    };
    if (win.isMinimized()) win.once("restore", front);
    else front();
  }

  #replenish() {
    if (!this.#origin || this.#refill) return;
    this.#refill = setTimeout(() => {
      this.#refill = null;
      if (require("../utils/quitGuard").isQuitting()) return;
      try {
        this.prepare(this.#origin);
      } catch {
        // A closing primary window can no longer host a spare.
        this.#spare = null;
      }
    }, 250);
    this.#refill.unref();
  }

  hasChat(target) {
    return this.#entries.has(target);
  }

  openChat(target) {

    const existing = this.#entries.get(target);
    if (existing) {
      const win = existing.manager.open();
      this.#raise(win);
      return win;
    }
    const manager = this.#spare || this.#create();
    this.#spare = null;
    const win = focusedChat(manager, target);
    const others = [...this.#entries.values()].filter((entry) => entry.win.isVisible());
    if (others.length) {
      const [x, y] = others.at(-1).win.getPosition();
      const { workArea } = require("electron").screen.getDisplayMatching(others.at(-1).win.getBounds());
      const [width, height] = win.getSize();
      const next = (start, size, pos, length) => pos + 32 + length <= start + size ? pos + 32 : start;
      win.setPosition(next(workArea.x, workArea.width, x, width), next(workArea.y, workArea.height, y, height));
    }
    this.#entries.set(target, { manager, win });
    this.#active = win;
    win.once("closed", () => {
      if (this.#active === win) this.#active = null;
      this.#entries.delete(target);
    });
    this.#replenish();
    return win;
  }

  owner(sender) {
    if (this.#spare?.owns(sender)) return this.#spare;
    for (const { manager } of this.#entries.values()) {
      if (manager.owns(sender)) return manager;
    }
    return null;
  }

  callExcept(sender) {
    for (const { manager } of this.#entries.values()) {
      if (manager.windowInCall && !manager.owns(sender)) return manager.windowInCall;
    }
    return null;
  }
};
