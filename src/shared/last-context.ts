import type { ReaderContextWithSelection } from "../domain/page-context";
import { ReaderContextWithSelectionSchema } from "../messaging/messages";

const LAST_CONTEXT_KEY = "lastReaderContext";

export async function saveLastContext(context: ReaderContextWithSelection): Promise<void> {
  await browser.storage.local.set({ [LAST_CONTEXT_KEY]: context });
}

export async function getLastContext(): Promise<ReaderContextWithSelection | null> {
  const stored = await browser.storage.local.get(LAST_CONTEXT_KEY);
  const parsed = ReaderContextWithSelectionSchema.safeParse(stored[LAST_CONTEXT_KEY]);
  return parsed.success ? parsed.data : null;
}
