import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS } from "../../src/settings/defaults";
import { migrateSettings } from "../../src/settings/migrations";

describe("settings migrations", () => {
  it("removes the deprecated local API Key while preserving existing settings", () => {
    const v1 = { ...DEFAULT_SETTINGS, schemaVersion: 1 };
    expect(migrateSettings(v1)).toMatchObject({ schemaVersion: 3, exportEnabled: false });
  });

  it("removes a previously saved API Key during the v2 migration", () => {
    const migrated = migrateSettings({ ...DEFAULT_SETTINGS, schemaVersion: 2, wereadApiKey: "wrk-old-key" });
    expect(migrated).toMatchObject({ schemaVersion: 3 });
    expect(migrated).not.toHaveProperty("wereadApiKey");
  });
});
