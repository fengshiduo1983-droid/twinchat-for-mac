"use strict";
const { chatTarget, teamsPage } = require("./chatTarget");

function resolveLink(current, value) {
  const page = teamsPage(value);
  if (!page) return null;
  if (["teams.microsoft.com", "teams.live.com", "teams.cloud.microsoft"].includes(page.hostname) &&
      /^\/(?:meet\/\d+\/?|l\/(?:meetup-join|meeting)\/[^/]+(?:\/[^/]*)?)$/.test(page.pathname)) {
    return page.href;
  }
  return chatTarget(current, value);
}

function extract(current, value) {
  if (typeof value !== "string" || value.length > 262144) return null;
  const links = value.replaceAll("&amp;", "&").match(/(?:https|msteams):\/\/[^\s"'<>]+/gi) || [];
  const targets = new Set();
  for (const link of links.slice(0, 20)) {
    const normalized = link.replace(/^msteams:/i, "https:");
    let target = resolveLink(current, normalized);
    if (!target && /^https:\/\/[a-z0-9.-]+\.safelinks\.protection\.outlook\.com\//i.test(normalized)) {
      target = resolveLink(current, new URL(normalized).searchParams.get("url"));
    }
    if (target) targets.add(target);
  }
  return targets.size === 1 ? [...targets][0] : null;
}

module.exports = async function copiedChat(current, clipboard) {
  const plain = extract(current, await clipboard.readText());
  if (plain || !clipboard.read) return plain;
  const found = new Set();
  for (const item of await clipboard.read()) {
    for (const type of ["text/html", "text/uri-list", "electron application/bookmark"]) {
      if (!item.types.includes(type)) continue;
      try {
        const data = await item.getType(type);
        const target = extract(current, type === "electron application/bookmark" ? data.url : await data.text());
        if (target) found.add(target);
      } catch {
        // A clipboard provider may advertise an unavailable representation.
      }
    }
  }
  return found.size === 1 ? [...found][0] : null;
};
