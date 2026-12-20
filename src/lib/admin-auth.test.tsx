import { describe, expect, it } from "vitest";
import { isConfiguredAdmin } from "@/lib/admin-auth";

describe("isConfiguredAdmin", () => {
  it("matches the configured email case-insensitively", () => {
    expect(isConfiguredAdmin(" Admin@Example.com ", "admin@example.com")).toBe(true);
  });

  it("fails closed when the email or configuration is missing", () => {
    expect(isConfiguredAdmin(undefined, "admin@example.com")).toBe(false);
    expect(isConfiguredAdmin("admin@example.com", undefined)).toBe(false);
  });

  it("rejects every other email", () => {
    expect(isConfiguredAdmin("user@example.com", "admin@example.com")).toBe(false);
  });
});