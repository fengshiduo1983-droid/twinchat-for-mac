"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const apply = require("../../app/config/macAlphaDefaults");
const options = require("../../app/config/options");
const { inspectInputs } = require("../../app/config/inputs");
const product = "Teams for Mac Alpha 1";
function defaults() {
  return structuredClone({ media: options.media.default, secondaryWindow: options.secondaryWindow.default });
}

test("Mac Alpha enables shared-content pop-out without changing global defaults or call controls", () => {
  const config = defaults();
  apply(config, [{}, {}, {}], "darwin", product);
  assert.equal(config.media.meetingPopout.sharedContent, true);
  assert.equal(config.secondaryWindow.enabled, true);
  assert.equal(config.media.documentPictureInPicture, true);
  assert.equal(config.secondaryWindow.openOnCall, false);
  for (const [platform, name] of [["linux", product], ["darwin", "teams-for-linux"]]) {
    const other = defaults();
    apply(other, [], platform, name);
    assert.equal(other.media.meetingPopout.sharedContent, false);
    assert.equal(other.secondaryWindow.enabled, false);
  }
});

test("Mac Alpha respects independent opt-outs in CLI, environment and file order", () => {
  const config = defaults();
  const file = { secondaryWindow: { enabled: false }, media: { meetingPopout: { sharedContent: false } } };
  const env = { media: { meetingPopout: { sharedContent: "true" } } };
  apply(config, [{ media: { macPerformanceMode: true } }, {}, file], "darwin", product);
  assert.equal(config.media.meetingPopout.sharedContent, false);
  apply(config, [{}, env, file], "darwin", product);
  assert.equal(config.media.meetingPopout.sharedContent, true);
  const { cli } = inspectInputs({}, ["--media.meetingPopout.sharedContent=false"]);
  apply(config, [cli, env, file], "darwin", product);
  assert.equal(config.media.meetingPopout.sharedContent, false);
  assert.equal(config.secondaryWindow.enabled, false);
});

test("TwinChat retains the Mac defaults and respects a custom title", () => {
  const config = { ...defaults(), app: { title: "Microsoft Teams" } };
  apply(config, [{}], "darwin", "TwinChat");
  assert.equal(config.app.title, "TwinChat");
  assert.equal(config.secondaryWindow.enabled, true);
  assert.equal(config.media.meetingPopout.sharedContent, true);
  config.app.title = "Work";
  apply(config, [{ app: { title: "Work" } }], "darwin", "TwinChat");
  assert.equal(config.app.title, "Work");
});

test("TwinChat enables the full meeting window independently of shared content", () => {
  const config = defaults();
  apply(config, [], "darwin", "TwinChat");
  assert.equal(config.media.meetingPopout.auto, true);
  assert.equal(config.media.meetingPopout.meeting, true);
  const { cli } = inspectInputs({}, ["--media.meetingPopout.meeting=false"]);
  apply(config, [cli], "darwin", "TwinChat");
  assert.equal(config.media.meetingPopout.meeting, false);
  assert.equal(config.media.meetingPopout.sharedContent, true);
});
