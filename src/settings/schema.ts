import { z } from "zod";

export const AiTargetSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  url: z.string().url(),
});

export const PromptTemplateSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  content: z.string().min(1),
});

export const WindowLayoutSchema = z.object({
  aiWidthRatio: z.number().min(0.2).max(0.8),
  minAiWidth: z.number().int().positive(),
  minReaderWidth: z.number().int().positive(),
});

export const SettingsV1Schema = z.object({
  schemaVersion: z.literal(1),
  defaultAiTargetId: z.string().min(1),
  customAiTargets: z.array(AiTargetSchema),
  defaultTemplateId: z.string().min(1),
  templates: z.array(PromptTemplateSchema).min(1),
  exportEnabled: z.boolean(),
  exportScope: z.literal("current-book"),
  windowLayout: WindowLayoutSchema,
});

export const SettingsV2Schema = SettingsV1Schema.extend({
  schemaVersion: z.literal(2),
  wereadApiKey: z.string().nullable(),
});

export const SettingsSchema = SettingsV1Schema.extend({
  schemaVersion: z.literal(3),
});

export type Settings = z.infer<typeof SettingsSchema>;

export function isSafeExternalAiUrl(urlString: string, allowLocalhost = false): boolean {
  try {
    const url = new URL(urlString);
    return (
      url.protocol === "https:" ||
      (allowLocalhost &&
        url.protocol === "http:" &&
        (url.hostname === "127.0.0.1" || url.hostname === "localhost"))
    );
  } catch {
    return false;
  }
}
