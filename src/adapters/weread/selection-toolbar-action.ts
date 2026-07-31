import {
  WEREAD_BRIDGE_TOOLBAR_ACTION_SELECTOR,
  WEREAD_SELECTION_TOOLBAR_ITEMS_SELECTOR,
} from "./selectors";

const ACTION_ATTRIBUTE = "data-weread-bridge-action";
const ACTION_NAME = "ask-external-ai";

export interface SelectionToolbarActionController {
  refresh(): void;
  dispose(): void;
}

function preventReaderToolbarHandling(event: Event): void {
  // Preserve the selected text and stop the reader's delegated toolbar handler
  // from treating this as one of its own actions.
  event.preventDefault();
  event.stopPropagation();
}

function createToolbarButton(document: Document, onAsk: () => void): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "toolbarItem weread-bridge-toolbarItem";
  button.setAttribute(ACTION_ATTRIBUTE, ACTION_NAME);
  button.setAttribute("aria-label", "询问外部 AI");
  button.title = "询问外部 AI";

  const icon = document.createElement("span");
  icon.className = "toolbarItem_icon toolbarItem_icon_-1";
  icon.setAttribute("aria-hidden", "true");
  const text = document.createElement("span");
  text.className = "toolbarItem_text";
  text.textContent = "外部 AI";
  button.append(icon, text);

  button.addEventListener("pointerdown", preventReaderToolbarHandling);
  button.addEventListener("mousedown", preventReaderToolbarHandling);
  button.addEventListener("click", (event) => {
    preventReaderToolbarHandling(event);
    onAsk();
  });
  return button;
}

export function installSelectionToolbarAction(
  document: Document,
  onAsk: () => void,
): SelectionToolbarActionController {
  const refresh = () => {
    for (const container of document.querySelectorAll<HTMLElement>(
      WEREAD_SELECTION_TOOLBAR_ITEMS_SELECTOR,
    )) {
      if (container.querySelector(WEREAD_BRIDGE_TOOLBAR_ACTION_SELECTOR)) continue;
      container.append(createToolbarButton(document, onAsk));
    }
  };

  const observer = new MutationObserver(refresh);
  observer.observe(document.documentElement, { childList: true, subtree: true });
  refresh();

  return { refresh, dispose: () => observer.disconnect() };
}
