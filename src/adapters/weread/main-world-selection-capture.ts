import {
  WEREAD_NATIVE_COPY_ACTION_SELECTOR,
  WEREAD_SELECTION_TOOLBAR_SELECTOR,
} from "./selectors";

type MutableClipboard = Clipboard & { writeText: (text: string) => Promise<void> };

function getNativeCopyButton(document: Document): HTMLButtonElement | null {
  const exact = document.querySelector<HTMLButtonElement>(
    WEREAD_NATIVE_COPY_ACTION_SELECTOR,
  );
  if (exact) return exact;

  const toolbar = document.querySelector(WEREAD_SELECTION_TOOLBAR_SELECTOR);
  if (!toolbar) return null;
  return Array.from(toolbar.querySelectorAll<HTMLButtonElement>("button")).find(
    (button) =>
      button.querySelector(".toolbarItem_text")?.textContent?.trim() === "复制",
  ) ?? null;
}

function getCopyFallbackText(document: Document, window: Window): string {
  const selected = window.getSelection()?.toString() ?? "";
  if (selected.trim()) return selected;

  const controls = Array.from(
    document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
      "input, textarea",
    ),
  ).reverse();
  const active = document.activeElement;
  if (active instanceof HTMLTextAreaElement || active instanceof HTMLInputElement) {
    controls.unshift(active);
  }
  for (const control of controls) {
    const start = control.selectionStart;
    const end = control.selectionEnd;
    if (start !== null && end !== null && end > start) {
      return control.value.slice(start, end);
    }
  }
  return "";
}

function patchClipboardWriteText(clipboard: MutableClipboard | undefined, capture: (text: string) => void): () => void {
  if (!clipboard || typeof clipboard.writeText !== "function") return () => undefined;

  const ownDescriptor = Object.getOwnPropertyDescriptor(clipboard, "writeText");
  try {
    Object.defineProperty(clipboard, "writeText", {
      configurable: true,
      value: async (text: string) => capture(text),
      writable: true,
    });
    return () => {
      try {
        if (ownDescriptor) Object.defineProperty(clipboard, "writeText", ownDescriptor);
        else delete (clipboard as Partial<MutableClipboard>).writeText;
      } catch {
        // A page may freeze the Web API object while its copy callback runs.
      }
    };
  } catch {
    // Browser implementations are allowed to expose Clipboard methods as
    // non-configurable. execCommand and the copy event below still provide
    // fallback capture paths in that case.
    return () => undefined;
  }
}

function patchExecCommand(document: Document, window: Window, capture: (text: string) => void): () => void {
  const original = document.execCommand;
  if (!original) return () => undefined;

  try {
    document.execCommand = ((commandId: string, showUi?: boolean, value?: string) => {
      if (commandId.toLowerCase() === "copy") {
        capture(getCopyFallbackText(document, window));
        // Report failure to WeRead so it does not show its own "copied" toast.
        // The selected text is copied to the real clipboard later, after the
        // prompt template has been applied.
        return false;
      }
      return original.call(document, commandId, showUi, value);
    }) as typeof document.execCommand;
    return () => {
      try {
        document.execCommand = original;
      } catch {
        // See the corresponding Clipboard restoration note above.
      }
    };
  } catch {
    return () => undefined;
  }
}

/**
 * WeRead renders its own character-level selection instead of a DOM Range.
 * Its native Copy action is the supported path from those selected character
 * objects to text. This temporary interceptor captures that text only after
 * the user explicitly clicks the extension's toolbar action.
 */
export async function captureWereadSelectionText(document: Document, window: Window): Promise<string> {
  const copyButton = getNativeCopyButton(document);
  if (!copyButton) throw new Error("SELECTION_UNAVAILABLE");

  let captured = "";
  const capture = (text: string) => {
    if (text.trim()) captured = text.trim();
  };

  const clipboard = window.navigator.clipboard as MutableClipboard | undefined;
  const restoreClipboard = patchClipboardWriteText(clipboard, capture);
  const restoreExecCommand = patchExecCommand(document, window, capture);
  const onCopy = () => capture(getCopyFallbackText(document, window));

  try {
    document.addEventListener("copy", onCopy, true);

    // A real click keeps this integration on WeRead's public DOM behavior. It
    // reaches the same selection objects as the visible Copy action without
    // relying on production-only Vue instance internals such as `__vue__`.
    copyButton.click();
    await new Promise<void>((resolve) => window.setTimeout(resolve, 150));
    return captured;
  } finally {
    document.removeEventListener("copy", onCopy, true);
    restoreExecCommand();
    restoreClipboard();
  }
}
