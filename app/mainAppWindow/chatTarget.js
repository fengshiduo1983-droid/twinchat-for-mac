"use strict";
const { isTeamsHost } = require("../helpers/teamsHosts");

function teamsPage(value) {
  try {
    const url = new URL(value);
    if (url.protocol === "https:" && !url.port && !url.username && !url.password &&
        isTeamsHost(url.hostname)) return url;
  } catch {
    // Clipboard content can be arbitrary text.
  }
  return null;
}

// Accept conversation IDs only. Never navigate to a URL supplied by the page.
function chatTarget(current, candidate) {
  const page = teamsPage(current);
  if (!page || typeof candidate !== "string" || candidate.length > 8192) return null;
  const link = teamsPage(candidate);
  let id = candidate;
  if (link) {
    const path = link.hash.startsWith("#/") ? link.hash.slice(1).split("?")[0] : link.pathname;
    const match = /^\/(?:v2\/)?(?:l\/(?:chat|message)|chat|conversations)\/([^/]+)/i.exec(path);
    if (!match && !/^\/(?:v2\/)?(?:l\/chat\/0\/0)?$/.test(path)) return null;
    try {
      id = match && match[1] !== "0" ? decodeURIComponent(match[1]) :
        link.searchParams.get("chatId") || link.searchParams.get("threadId") || "";
      if (id.includes("%")) id = decodeURIComponent(id);
    } catch {
      return null;
    }
  }
  if (!/^19:[a-zA-Z0-9_.=-]{1,512}@(unq\.gbl\.spaces|thread\.v2)$/.test(id)) return null;
  return page.origin + "/#/l/chat/" + encodeURIComponent(id) + "/conversations";
}

module.exports = { chatTarget, teamsPage };
