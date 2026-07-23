import { migrateSettings } from "../../settings/migrations";
import type { Settings } from "../../settings/schema";
import type { SettingsRepository } from "../../ports/settings-repository";

const SETTINGS_KEY = "settings";

export class ChromeSettingsRepository implements SettingsRepository {
  async get(): Promise<Settings> {
    const stored = await browser.storage.local.get(SETTINGS_KEY);
    return migrateSettings(stored[SETTINGS_KEY]);
  }

  async save(settings: Settings): Promise<void> {
    await browser.storage.local.set({ [SETTINGS_KEY]: settings });
  }
}
