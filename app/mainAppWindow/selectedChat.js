"use strict";

// Executed in the main Teams document. Never use display names or message text.
module.exports = function selectedChat(selectors, point) {
  const ids = new Set();
  function collect(value) {
    if (typeof value !== "string" || value.length > 4096) return;
    try {
      const decoded = decodeURIComponent(value);
      const match = decoded.match(/19:[a-zA-Z0-9_.=-]{1,512}@(unq\.gbl\.spaces|thread\.v2)(?![\w.])/);
      if (match) ids.add(match[0]);
    } catch {
      // Non-URL attributes may contain literal percent signs.
    }
  }
  function inspect(element) {
    for (const name of ["id", "data-item-id", "data-conversation-id", "data-thread-id", "data-chat-id", "data-tid"]) {
      collect(element.getAttribute(name));
    }
    const key = Object.keys(element).find((k) => k.startsWith("__reactFiber$"));
    let fiber = element[key];
    for (let i = 0; fiber && i < 12; i++, fiber = fiber.return) {
      const props = fiber.memoizedProps;
      collect(fiber.key);
      for (const source of [props, props?.item, props?.conversation, props?.chat, props?.thread]) {
        collect(source?.id);
        collect(source?.conversationId);
        collect(source?.chatId);
        collect(source?.threadId);
      }
    }
  }
  const visible = (node) => node.getClientRects().length && !node.closest('[aria-hidden="true"]');
  if (point) {
    const hit = document.elementFromPoint(point.x, point.y);
    if (!hit || hit.closest('input,textarea,[contenteditable="true"],[role="dialog"],[role="menu"],[aria-haspopup="menu"]')) return null;
    const row = hit.closest('[role="treeitem"],[role="option"],[data-tid*="chat-list-item"],[data-tid*="chat-item"],[data-tid*="chat-pane-item"],[data-tid*="chat-list"] [role="listitem"],[data-tid*="chat-list"] [role="button"],[data-tid*="conversation-list-item"],[data-chat-id],[data-conversation-id],[data-thread-id],a[href*="/chat/"]');
    if (!row || !visible(row) || row.closest('[role="log"],[data-tid*="message-body"],[data-tid*="message-list"]')) return null;
    for (let node = hit; node; node = node.parentElement) {
      inspect(node);
      if (node === row) break;
    }
    for (const child of row.querySelectorAll("[data-conversation-id],[data-chat-id],[data-thread-id]")) inspect(child);
    collect(row.closest("a")?.href || row.querySelector("a")?.href);
    if (ids.size === 1) return [...ids][0];
    if (ids.size || !row.matches('[aria-selected="true"],[aria-current="page"],[data-is-selected="true"],[data-selected="true"]')) return null;
  }
  for (const selector of selectors) {
    const boxes = [...document.querySelectorAll(selector)].filter(visible);
    for (const box of boxes) {
      let node = box;
      for (let i = 0; node && i < 7; i++, node = node.parentElement) inspect(node);
    }
    if (ids.size) break;
  }
  for (const row of document.querySelectorAll('[aria-selected="true"], [aria-current="page"], [data-is-selected="true"], [data-selected="true"]')) {
    if (!visible(row)) continue;
    inspect(row);
    for (const child of row.querySelectorAll("[data-conversation-id],[data-chat-id],[data-thread-id]")) inspect(child);
    const href = row.closest("a")?.href || row.querySelector("a")?.href;
    if (href && /^https:\/\/[^/]+\/(?:#\/)?(?:l\/)?chat\//.test(href)) collect(href);
  }
  return ids.size === 1 ? [...ids][0] : null;
};
