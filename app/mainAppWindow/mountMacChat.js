"use strict";

// Serialized into the signed-in main document. Keep all Teams internals here.
// Only a boolean crosses back to Electron. Do not serialize props or errors.
module.exports = async function mountMacChat(threadId, frameName, makeChrome, css) {
  const editorSelector = '[role="textbox"][contenteditable="true"]';
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  const fiber = element => element?.[Object.keys(element).find(k => k.startsWith("__reactFiber"))];
  function path(element) {
    const nodes = [];
    for (let node = fiber(element); node && nodes.length < 650; node = node.return) nodes.push(node);
    return nodes;
  }
  function thread(nodes) {
    return nodes.find(n => typeof n.memoizedProps?.threadId === "string")?.memoizedProps.threadId;
  }
  // Read the existing React pair from the running webpack cache. Never load
  // another React copy or run a guessed module ID.
  function runtime() {
    const chunks = window.webpackChunk_msteams_react_web_client;
    if (!Array.isArray(chunks)) return null;
    let cache;
    const probe = [["mac-chat-" + crypto.randomUUID()], {}, loader => { cache = loader.c; }];
    chunks.push(probe);
    if (chunks.at(-1) === probe) chunks.pop();
    let react, dom;
    for (const mod of Object.values(cache || {})) {
      try {
        const api = mod?.exports;
        if (api?.createElement && api.useState && api.Suspense && api.Component) react = api;
        if (api?.createRoot && api.createPortal) dom = api;
      } catch {
        // Some unrelated export getters are unavailable during startup.
      }
    }
    return react && dom ? { react, dom } : null;
  }

  const popup = window.open("about:blank", frameName, "popup,width=768,height=864");
  if (!popup) return false;
  const cover = popup.document.createElement("div");
  cover.id = "twinchat-loading";
  cover.style.cssText = "position:fixed;inset:0;z-index:2147483647;background:#ededed;-webkit-app-region:drag";
  popup.document.body.append(cover);

  // Double-click can precede Teams committing the newly selected conversation.
  // Never change the threadId of an existing component to open another chat.
  let source, sourcePane;
  const sourceDeadline = performance.now() + 2500;
  for (let attempt = 0; !source && performance.now() < sourceDeadline; attempt++) {
    if (popup.closed) return false;
    for (const editor of document.querySelectorAll(editorSelector)) {
      if (!editor.getClientRects().length || editor.closest('[aria-hidden="true"]')) continue;
      source = componentFor(editor);
      if (source) {
        sourcePane = editor.closest('[data-tid="message-pane-layout"]');
        break;
      }
    }
    if (!source) await wait(attempt < 8 ? 16 : 100);
  }
  if (!source || popup.closed) return false;
  const api = runtime();
  if (!api) return false;
  const { react: React, dom } = api;
  // Header and conversation are separate Teams layout slots. Never attach
  // controls from a previous selection while the main view is transitioning.
  function componentFor(element) {
    const nodes = path(element);
    if (thread(nodes) !== threadId) return null;
    return nodes.findLast(n => n.tag === 0 && typeof n.type === "function" &&
      n.memoizedProps?.threadId === threadId);
  }
  const titleSelector = '[data-tid="chat-title"]';
  const selectedTitle = Array.from(document.querySelectorAll(titleSelector))
    .find(node => node.getClientRects().length && componentFor(node));
  // textContent concatenates the display name and the external email address.
  const displayName = heading => heading?.innerText?.trim().split(/\r?\n/, 1)[0].trim();
  const title = displayName(selectedTitle) ||
    document.title.replace(/^[^|]+\|\s*/, "").replace(/\s*\|\s*Microsoft Teams.*$/i, "").trim() || "Teams Chat";
  let root, headerRoot;
  let disposed = false;
  let failed = false;
  let monitor;
  let layoutObserver, releaseAnchor;
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    clearInterval(monitor);
    layoutObserver?.disconnect();
    releaseAnchor?.();
    window.removeEventListener("pagehide", close);
    headerRoot?.unmount();
    headerRoot = null;
    root?.unmount();
    root = null;
  };
  const close = () => {
    dispose();
    if (!popup.closed) popup.close();
  };
  popup.addEventListener("pagehide", dispose, { once: true });
  window.addEventListener("pagehide", close, { once: true });
  try {
    const doc = popup.document;
    doc.title = title || "Teams Chat";
    doc.documentElement.lang = document.documentElement.lang;
    doc.documentElement.dir = document.documentElement.dir;
    doc.documentElement.className = document.documentElement.className;
    doc.body.className = document.body.className;
    for (const sheet of document.styleSheets) {
      try {
        const style = doc.createElement("style");
        style.textContent = Array.from(sheet.cssRules, rule => rule.cssText).join("\n");
        doc.head.append(style);
      } catch {
        // Cross-origin stylesheets do not expose cssRules.
      }
    }
    const { header, box, updateTitle } = makeChrome(popup, title,
      sourcePane?.closest(".fui-FluentProvider") || document.querySelector(".fui-FluentProvider"), css);
    doc.querySelector(".mac-chat").inert = true;
    // The main layout slot lives outside the mounted React subtree. Copy only
    // its styling inputs while this thread is selected. Reading them later
    // from the main page could apply another conversation's theme.
    if (sourcePane) {
      const inherited = window.getComputedStyle(sourcePane);
      for (const key of ["--slot-name", "--main-slot-min-width",
        "--chatThemeMyBubbleBackground", "--chatThemeMyBubbleForeground"]) {
        const value = inherited.getPropertyValue(key);
        if (value) box.style.setProperty(key, value);
      }
      const area = sourcePane.closest('[data-tid="app-layout-area--main"]');
      const name = area && window.getComputedStyle(area).containerName;
      if (name && name !== "none") box.style.containerName = name;
    }
    const resize = new popup.ResizeObserver(([entry]) => {
      if (disposed) return;
      box.style.setProperty("--slot-width", entry.contentRect.width + "px");
      box.style.setProperty("--slot-height", entry.contentRect.height + "px");
    });
    resize.observe(box);
    // A visible editor can precede the virtual list, banners and scroll restoration.
    // Watch only the popup and disconnect as soon as it is ready to present.
    let lastChange = performance.now();
    const changed = () => { lastChange = performance.now(); };
    layoutObserver = new popup.MutationObserver(changed);
    layoutObserver.observe(box, { childList: true, subtree: true, characterData: true });
    layoutObserver.observe(header, { childList: true, subtree: true });
    box.addEventListener("scroll", changed, true);
    const stopWatching = () => {
      layoutObserver.disconnect();
      box.removeEventListener("scroll", changed, true);
    };
    popup.addEventListener("pagehide", () => resize.disconnect(), { once: true });
    root = dom.createRoot(box);
    const notice = message => React.createElement("div", {
      role: "status", style: { padding: 24, fontFamily: "system-ui" },
    }, message);
    class Boundary extends React.Component {
      static getDerivedStateFromError() { return { failed: true }; }
      componentDidCatch() { failed = true; }
      render() {
        return this.state?.failed ? notice("Chat unavailable. Close and reopen this window.") : this.props.children;
      }
    }
    function withProviders(component) {
      let tree = React.createElement(component.type, component.memoizedProps);
      for (let parent = component.return; parent; parent = parent.return) {
        if (parent.tag === 10) {
          tree = React.createElement(parent.type, { value: parent.memoizedProps.value }, tree);
        }
      }
      return tree;
    }
    const placeholder = React.createElement("div", { className: "mac-placeholder" },
      React.createElement("span", { className: "mac-initial" }, Array.from(title)[0]),
      React.createElement("span", null, title));
    class HeaderBoundary extends React.Component {
      static getDerivedStateFromError() { return { failed: true }; }
      render() { return this.state?.failed ? placeholder : this.props.children; }
    }
    headerRoot = dom.createRoot(header);
    let attached = false;
    function mountHeader() {
      const component = Array.from(document.querySelectorAll(titleSelector))
        .filter(node => node.getClientRects().length).map(componentFor).find(Boolean);
      if (!component) return false;
      headerRoot.render(React.createElement(HeaderBoundary, null,
        React.createElement(React.Suspense, { fallback: placeholder }, withProviders(component))));
      return true;
    }
    attached = mountHeader();
    if (!attached) headerRoot.render(placeholder);
    const tree = withProviders(source);
    // A synchronous Teams selection update may suspend (React #426). Isolate
    // each root so the editor survives while its data becomes available.
    root.render(React.createElement(Boundary, null,
      React.createElement(React.Suspense, { fallback: notice("Opening chat…") }, tree)));

    const matches = editor => thread(path(editor)) === threadId;
    function guard(event) {
      const editor = box.querySelector(editorSelector);
      const heading = header.querySelector(titleSelector);
      if (heading && header.contains(event.target) && !matches(heading)) {
        event.preventDefault();
        event.stopImmediatePropagation();
        headerRoot.render(placeholder);
        return;
      }
      if (editor && !matches(editor)) {
        event.preventDefault();
        event.stopImmediatePropagation();
        box.inert = true;
        close();
      }
    }
    for (const event of ["beforeinput", "keydown", "click", "paste"]) doc.addEventListener(event, guard, true);
    // Allow empty conversations with no recognized message markers.
    let firstEditor;
    let previousLayout;
    let previousEditor;
    const paneSelector = '[data-tid="message-pane-layout"]';
    const rowSelector = '[data-tid="chat-pane-item"], [data-tid="message-body"], [role="listitem"]';
    // Keep the same visible message in place while Teams prepends history.
    // Measure the residual shift after Chromium's own scroll anchoring.
    function anchorHistory(rows) {
      const tail = rows[rows.length - 1];
      if (!tail) return;
      let scroller = tail.parentElement;
      while (scroller && scroller !== box &&
        !/^(auto|scroll|overlay)$/.test(popup.getComputedStyle(scroller).overflowY)) {
        scroller = scroller.parentElement;
      }
      if (!scroller || scroller === box || !scroller.clientHeight) return;
      const bottom = () => tail.getBoundingClientRect().bottom;
      let position = bottom();
      const viewport = scroller.getBoundingClientRect();
      if (position < viewport.top || position > viewport.bottom + 2) return;
      let first = rows[0];
      let height = scroller.scrollHeight;
      const until = performance.now() + 1600;
      const events = ["wheel", "pointerdown", "touchstart", "keydown", "beforeinput"];
      let frame;
      releaseAnchor = () => {
        popup.cancelAnimationFrame(frame);
        for (const event of events) doc.removeEventListener(event, releaseAnchor, true);
      };
      for (const event of events) doc.addEventListener(event, releaseAnchor, true);
      const track = () => {
        if (disposed || performance.now() >= until || !scroller.contains(tail)) return releaseAnchor();
        const next = scroller.querySelector(rowSelector);
        const shift = bottom() - position;
        if (next && next !== first && scroller.contains(first) &&
            scroller.scrollHeight > height && shift > 1) {
          scroller.scrollTop += Math.min(shift, scroller.scrollHeight - height);
        }
        first = next;
        height = scroller.scrollHeight;
        position = bottom();
        frame = popup.requestAnimationFrame(track);
      };
      frame = popup.requestAnimationFrame(track);
    }
    // A complete, fully visible conversation needs no quiet timer.
    const sourceCount = sourcePane?.querySelectorAll(rowSelector).length || 0;
    let previousCount = 0;
    let batching = false;
    const deadline = performance.now() + 5000;
    for (let attempt = 0; !disposed && !failed && performance.now() < deadline; attempt++) {
      if (attempt) await wait(firstEditor !== undefined || attempt <= 8 ? 16 : 100);
      if (popup.closed || disposed) break;
      const editor = box.querySelector(editorSelector);
      const rect = editor?.getBoundingClientRect();
      if (!rect?.height) {
        previousEditor = null;
        continue;
      }
      if (!matches(editor)) break;
      const now = performance.now();
      firstEditor ??= now;
      const pane = box.querySelector(paneSelector);
      const rows = (pane || box).querySelectorAll(rowSelector);
      if (previousCount && rows.length > previousCount) batching = true;
      previousCount = rows.length;
      const row = rows[0];
      const bounds = row?.getBoundingClientRect();
      const layout = [rect.top, rect.width, rect.height, bounds?.top, bounds?.height,
        header.offsetHeight, box.clientHeight].join(",");
      if (editor !== previousEditor || layout !== previousLayout) {
        previousEditor = editor;
        previousLayout = layout;
        changed();
      }
      const busy = box.querySelector('[aria-busy="true"], [role="progressbar"]');
      const top = box.getBoundingClientRect().top;
      const overflow = bounds && bounds.top < top;
      const tail = rows[rows.length - 1];
      const end = tail === row ? bounds : tail?.getBoundingClientRect();
      const fits = pane && bounds?.height && end?.height && !overflow && !batching &&
        rows.length >= sourceCount && end.bottom <= rect.top &&
        bounds.top >= pane.getBoundingClientRect().top && doc.fonts.status === "loaded";
      const quiet = now - lastChange >= (batching || overflow ? 96 : 32);
      // Bound the extra wait for empty chats and continuously updating threads.
      if (now - firstEditor < 650 && deadline - now > 20 &&
          ((!fits && !quiet) || busy || (!bounds?.height && now - firstEditor < 240))) continue;
      stopWatching();
      anchorHistory(rows);
      monitor = setInterval(() => {
        if (popup.closed) return dispose();
        if (!attached) attached = mountHeader();
        const heading = header.querySelector(titleSelector);
        if (heading && !matches(heading)) headerRoot.render(placeholder);
        else if (heading) {
          const name = displayName(heading);
          if (name && name !== doc.title) updateTitle(name);
        }
        const current = box.querySelector(editorSelector);
        if (current && !matches(current)) close();
      }, 1000);
      return true;
    }
  } catch {
    // Incompatible Teams release. Let the main process open its fallback.
  }
  dispose();
  return false;
};
