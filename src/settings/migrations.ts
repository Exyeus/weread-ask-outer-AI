import { DEFAULT_SETTINGS } from "./defaults";
import { SettingsSchema, type Settings } from "./schema";

export function migrateSettings(value: unknown): Settings {
  const parsed = SettingsSchema.safeParse(value);
  return parsed.success ? parsed.data : structuredClone(DEFAULT_SETTINGS);
}
