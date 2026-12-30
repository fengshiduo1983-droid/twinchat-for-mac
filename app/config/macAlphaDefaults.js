"use strict";

const { readPath, matchBoolean } = require("./inputs");

// Resolve each opt-in separately. An unrelated media option must not mask
// an explicit opt-out from a lower priority source.
module.exports = function macAlphaDefaults(config, sources, platform, product) {
  if (!isMacBuild(platform, product)) return;
  if (product === "TwinChat" && config.app && !sources.some(source => readPath(source, "app.title") !== undefined)) {
    config.app.title = product;
  }
  const enabled = key => {
    const value = sources.map(source => readPath(source, key)).find(v => v !== undefined);
    return value === undefined || matchBoolean(true, value) === true;
  };
  config.secondaryWindow.enabled = enabled("secondaryWindow.enabled");
  config.media.meetingPopout = {
    ...config.media.meetingPopout,
    // Keep this runtime flag under media so it survives toRendererConfig.
    auto: product === "TwinChat",
    meeting: enabled("media.meetingPopout.meeting"),
    sharedContent: enabled("media.meetingPopout.sharedContent"),
  };
};

function isMacBuild(platform, product) {
  return platform === "darwin" && (product === "Teams for Mac Alpha 1" || product === "TwinChat");
}

module.exports.isMacBuild = isMacBuild;
