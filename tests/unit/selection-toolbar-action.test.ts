import { describe, expect, it, vi } from "vitest";
import {
  installSelectionToolbarAction,
} from "../../src/adapters/weread/selection-toolbar-action";

const toolbarHtml = `
  <div data-wr-role="selectionToolbar">
    <div class="reader_toolbar_itemContainer">
      <button class="toolbarItem"><span class="toolbarItem_text">复制</span></button>
    </div>
  </div>`;

describe("installSelectionToolbarAction", () => {
  it("adds one external AI action to the WeRead selection toolbar", () => {
    document.body.innerHTML = toolbarHtml;
    const onAsk = vi.fn();
    const controller = installSelectionToolbarAction(document, onAsk);

    const button = document.querySelector<HTMLButtonElement>(
      '[data-weread-bridge-action="ask-external-ai"]',
    );
    expect(button).not.toBeNull();
    expect(button?.className).toContain("toolbarItem");
    expect(button?.textContent).toContain("外部 AI");

    button?.click();
    expect(onAsk).toHaveBeenCalledOnce();

    controller.refresh();
    expect(document.querySelectorAll('[data-weread-bridge-action="ask-external-ai"]')).toHaveLength(1);
    controller.dispose();
  });

  it("injects when a transient toolbar is rendered after the content script", () => {
    document.body.innerHTML = "";
    const controller = installSelectionToolbarAction(document, vi.fn());
    document.body.innerHTML = toolbarHtml;

    controller.refresh();
    expect(document.querySelector('[data-weread-bridge-action="ask-external-ai"]')).not.toBeNull();
    controller.dispose();
  });
});
