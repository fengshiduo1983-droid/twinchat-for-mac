"use strict";

// Serialized alongside mountMacChat. All labels stay inside the page.
module.exports = function macChatChrome(popup, title, theme, css) {
  const doc = popup.document;
  const zh = /^zh/i.test(doc.documentElement.lang || navigator.language);
  const make = (tag, parent, className, text) => {
    const el = doc.createElement(tag);
    el.className = className;
    if (text) el.textContent = text;
    parent.append(el);
    return el;
  };
  make("style", doc.head, "", css);
  const shell = make("div", doc.body, "mac-chat");
  if (theme) shell.classList.add(...theme.classList);
  const bar = make("div", shell, "mac-caption");
  const caption = make("span", bar, "mac-name", title);
  const menu = make("details", bar, "mac-actions");
  const toggle = make("summary", menu, "", "•••");
  toggle.setAttribute("aria-label", zh ? "窗口选项" : "Window options");
  const options = make("div", menu, "mac-options");
  const action = (label, run) => {
    const button = make("button", options, "", label);
    button.type = "button";
    button.addEventListener("click", () => {
      menu.open = false;
      run();
    });
  };
  const header = make("div", shell, "mac-header");
  const box = make("div", shell, "mac-conversation");
  action(zh ? "定位到输入框" : "Focus message box", () => {
    box.querySelector('[role="textbox"][contenteditable="true"]')?.focus();
  });
  action(zh ? "关闭窗口" : "Close window", () => popup.close());
  doc.addEventListener("pointerdown", event => {
    if (!menu.contains(event.target)) menu.open = false;
  });
  doc.addEventListener("keydown", event => {
    if (event.key === "Escape" && menu.open) {
      menu.open = false;
      toggle.focus();
    }
  });
  const updateTitle = name => {
    if (!name) return;
    doc.title = name;
    caption.textContent = name;
    caption.title = name;
  };
  updateTitle(title);
  return { header, box, updateTitle };
};
