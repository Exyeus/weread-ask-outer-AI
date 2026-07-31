import { DEFAULT_SETTINGS } from "./defaults";
import { SettingsSchema, SettingsV1Schema, SettingsV2Schema, type Settings } from "./schema";

export function migrateSettings(value: unknown): Settings {
  const parsed = SettingsSchema.safeParse(value);
  if (parsed.success) return parsed.data;

  const v2 = SettingsV2Schema.safeParse(value);
  if (v2.success) {
    return {
      schemaVersion: 3,
      defaultAiTargetId: v2.data.defaultAiTargetId,
      customAiTargets: v2.data.customAiTargets,
      defaultTemplateId: v2.data.defaultTemplateId,
      templates: v2.data.templates,
      exportEnabled: v2.data.exportEnabled,
      exportScope: v2.data.exportScope,
      windowLayout: v2.data.windowLayout,
    };
  }

  const v1 = SettingsV1Schema.safeParse(value);
  if (v1.success) {
    return { ...v1.data, schemaVersion: 3 };
  }

  return structuredClone(DEFAULT_SETTINGS);
}
