"use strict";

const { app, nativeImage } = require("electron");
const TrayIconChooser = require("../browser/tools/trayIconChooser");

function dockIconPath(config) {
  return new TrayIconChooser({ macDockIcon: config.macDockIcon, tray: {} }).getFile();
}

function applyDockIcon(config) {
  app.dock.setIcon(nativeImage.createFromPath(dockIconPath(config)));
}

function dockIconMenu(main, { startupConfig, settingsStore }, tray) {
  const choices = { E1: "Apple", F: "Bubbles" };
  return {
    label: "Dock Icon",
    submenu: Object.entries(choices).map(([id, label]) => ({
      label,
      type: "radio",
      checked: id === startupConfig.macDockIcon,
      click: () => {
        if (id === startupConfig.macDockIcon) return;
        try {
          settingsStore.set("macDockIcon", id);
          startupConfig.macDockIcon = id;
          applyDockIcon(startupConfig);
          if (tray) tray.setBaseIconPath(new TrayIconChooser(startupConfig).getTrayFile());
          main.send("config-changed", { macDockIcon: id });
        } catch {
          console.error("[Dock] Could not change the Dock icon");
        }
      },
    })),
  };
}

module.exports = { dockIconPath, applyDockIcon, dockIconMenu };
