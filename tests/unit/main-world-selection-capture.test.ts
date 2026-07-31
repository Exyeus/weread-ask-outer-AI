import { afterEach, describe, expect, it, vi } from "vitest";
import { captureWereadSelectionText } from "../../src/adapters/weread/main-world-selection-capture";

describe("captureWereadSelectionText", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    vi.restoreAllMocks();
  });

  it("captures text by invoking WeRead's native Copy button without Vue internals", async () => {
    document.body.innerHTML = `
      <div data-wr-role="selectionToolbar">
        <div class="reader_toolbar_itemContainer">
          <button class="toolbarItem wr_copy"><span class="toolbarItem_text">复制</span></button>
          <button class="toolbarItem"><span class="toolbarItem_text">外部 AI</span></button>
        </div>
      </div>`;
    const originalExecCommand = document.execCommand;
    const nativeExecCommand = vi.fn(() => true);
    document.execCommand = nativeExecCommand;
    document.querySelector<HTMLButtonElement>("button.wr_copy")?.addEventListener("click", () => {
      const input = document.createElement("input");
      input.readOnly = true;
      input.value = "自定义选区";
      document.body.append(input);
      input.select();
      document.execCommand("copy");
      input.remove();
    });

    try {
      await expect(captureWereadSelectionText(document, window)).resolves.toBe("自定义选区");
      expect(nativeExecCommand).not.toHaveBeenCalled();
      expect(document.execCommand).toBe(nativeExecCommand);
    } finally {
      document.execCommand = originalExecCommand;
    }
  });

  it("falls back to the visible Copy label if WeRead changes the copy class", async () => {
    document.body.innerHTML = `
      <div data-wr-role="selectionToolbar">
        <button class="toolbarItem"><span class="toolbarItem_text">复制</span></button>
      </div>`;
    const clipboard = navigator.clipboard as Clipboard & {
      writeText: (text: string) => Promise<void>;
    };
    const originalWriteText = clipboard.writeText;
    const pageWriteText = vi.fn(async () => undefined);
    clipboard.writeText = pageWriteText;
    document.querySelector("button")?.addEventListener("click", () => {
      void navigator.clipboard.writeText("备用选区");
    });

    try {
      await expect(captureWereadSelectionText(document, window)).resolves.toBe("备用选区");
      expect(pageWriteText).not.toHaveBeenCalled();
      expect(clipboard.writeText).toBe(pageWriteText);
    } finally {
      clipboard.writeText = originalWriteText;
    }
  });

  it("can capture two consecutive custom selections after restoring the page APIs", async () => {
    document.body.innerHTML = `
      <div data-wr-role="selectionToolbar">
        <button class="toolbarItem wr_copy"><span class="toolbarItem_text">复制</span></button>
      </div>`;
    const originalExecCommand = document.execCommand;
    const nativeExecCommand = vi.fn(() => true);
    document.execCommand = nativeExecCommand;
    const selections = ["第一次选区", "第二次选区"];
    let selectionIndex = 0;
    document.querySelector<HTMLButtonElement>("button.wr_copy")?.addEventListener("click", () => {
      const input = document.createElement("input");
      input.readOnly = true;
      input.value = selections[selectionIndex] ?? "";
      selectionIndex += 1;
      document.body.append(input);
      input.select();
      document.execCommand("copy");
      input.remove();
    });

    try {
      await expect(captureWereadSelectionText(document, window)).resolves.toBe("第一次选区");
      expect(document.execCommand).toBe(nativeExecCommand);
      await expect(captureWereadSelectionText(document, window)).resolves.toBe("第二次选区");
      expect(document.execCommand).toBe(nativeExecCommand);
      expect(nativeExecCommand).not.toHaveBeenCalled();
    } finally {
      document.execCommand = originalExecCommand;
    }
  });

  it("rejects when the transient toolbar has no native Copy action", async () => {
    document.body.innerHTML = `
      <div data-wr-role="selectionToolbar">
        <button class="toolbarItem"><span class="toolbarItem_text">马克笔</span></button>
      </div>`;

    await expect(captureWereadSelectionText(document, window)).rejects.toThrow(
      "SELECTION_UNAVAILABLE",
    );
  });
});
