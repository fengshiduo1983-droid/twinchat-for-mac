"use strict";

const { nativeImage } = require("electron");
const path = require("node:path");
const { presenceColor, isDoNotDisturb } = require("./presenceColors");

class DockIconRenderer {
  // Private: anything on `this` is reachable from page script (GHSA-58j7-22f8-6xqp).
  #ipcRenderer = null;
  #status = 0;

  init(config, ipcRenderer) {
    // The dock only exists on macOS; the main process discards the IPC
    // elsewhere, so don't pay for rendering at all on other platforms.
    if (process.platform !== "darwin" || !config.media?.showStatusOnDockIcon) {
      return;
    }
    this.#ipcRenderer = ipcRenderer;

    // Resolved lazily on first render() so preload init isn't blocked by disk
    // I/O + image encoding during DOMContentLoaded. render() memoizes the
    // composited result per status code, so each status is drawn at most once.
    this.#setBase(config.macDockIcon);
    ipcRenderer.on("config-changed", (_event, changes) => {
      if (!Object.hasOwn(changes, "macDockIcon")) return;
      this.#setBase(changes.macDockIcon);
      this.updateDockIcon(this.#status);
    });

    // Listen for status changes from the status monitor
    globalThis.addEventListener("user-status-changed-local", (event) => {
      this.updateDockIcon(event.detail.status);
    });

    // Run initial update to status 0 (offline)
    this.updateDockIcon(0);
  }

  #setBase(choice) {
    const file = choice === "F" ? "mac-f.png" : "mac-alpha.png";
    this.iconPath = path.join(__dirname, "../..", "assets/icons", file);
    this.baseIconDataUrl = null;
    this.renderedByStatus = new Map();
  }

  async updateDockIcon(status) {
    this.#status = status;
    const cache = this.renderedByStatus;
    try {
      // A null/empty data URL tells the main process to restore the default
      // Dock icon, so a render failure resets cleanly instead of leaving a
      // stale overlay.
      const iconDataUrl = await this.render(status);
      if (cache !== this.renderedByStatus || status !== this.#status) return;
      this.#ipcRenderer.send("dock-icon-update", iconDataUrl);
    } catch (err) {
      console.error("[DockIconRenderer] Failed to update dock icon:", err);
      if (cache === this.renderedByStatus && status === this.#status) {
        this.#ipcRenderer.send("dock-icon-update", null);
      }
    }
  }

  render(status) {
    if (this.renderedByStatus.has(status)) {
      return Promise.resolve(this.renderedByStatus.get(status));
    }
    if (!this.baseIconDataUrl) {
      try {
        this.baseIconDataUrl = nativeImage.createFromPath(this.iconPath).toDataURL();
      } catch (err) {
        console.error("[DockIconRenderer] Failed to load base icon:", err);
        return Promise.resolve(null);
      }
    }
    const cache = this.renderedByStatus;
    return new Promise((resolve) => {
      const canvas = document.createElement("canvas");
      canvas.width = 256;
      canvas.height = 256;
      const ctx = canvas.getContext("2d");

      const img = new Image();
      img.onload = () => {
        ctx.drawImage(img, 0, 0, 256, 256);

        // Keep the status dot clear of the apple at bottom right.
        const color = presenceColor(status);
        const isDnd = isDoNotDisturb(status);

        // Status circle parameters (offset for standard macOS squircle spacing)
        const x = 51;
        const y = 205;
        const radius = 30;

        // Draw border
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(x, y, radius + 6, 0, 2 * Math.PI);
        ctx.fill();

        // Draw color circle
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, 2 * Math.PI);
        ctx.fill();

        // If DND, draw white horizontal bar in the middle of the circle
        if (isDnd) {
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(x - 16, y - 5, 32, 10);
        }

        const dataUrl = canvas.toDataURL();
        cache.set(status, dataUrl);
        resolve(dataUrl);
      };

      img.onerror = () => {
        console.error("[DockIconRenderer] Failed to load base icon");
        resolve(null);
      };

      img.src = this.baseIconDataUrl;
    });
  }
}

module.exports = new DockIconRenderer();
