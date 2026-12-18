import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const load = async () => await import("@/lib/admin-auth");

describe("admin auth", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv("ADMIN_PASSWORD", "correct-horse-battery");
  });
  afterEach(() => vi.unstubAllEnvs());

  it("is switched off when the password is missing or short", async () => {
    vi.stubEnv("ADMIN_PASSWORD", "short");
    const a = await load();
    expect(a.adminPassword()).toBeNull();
    expect(a.checkPassword("short")).toBe(false);
  });

  it("checks the password", async () => {
    const a = await load();
    expect(a.checkPassword("correct-horse-battery")).toBe(true);
    expect(a.checkPassword("correct-horse-batter")).toBe(false);
    expect(a.checkPassword("")).toBe(false);
  });

  it("accepts its own session, rejects tampered and expired ones", async () => {
    const a = await load();
    const now = Date.now();
    const { value } = a.createSession(now);
    expect(a.verifySession(value, now)).toBe(true);
    const [exp, sig] = value.split(".");
    expect(a.verifySession(`${Number(exp) + 1000}.${sig}`, now)).toBe(false);
    expect(a.verifySession(`${exp}.${sig.slice(0, -1)}x`, now)).toBe(false);
    expect(a.verifySession(value, Number(exp) + 1)).toBe(false);
    expect(a.verifySession(undefined, now)).toBe(false);
    expect(a.verifySession("garbage", now)).toBe(false);
  });

  it("signs everyone out when the password changes", async () => {
    const a = await load();
    const { value } = a.createSession();
    vi.stubEnv("ADMIN_PASSWORD", "a-brand-new-password");
    expect(a.verifySession(value)).toBe(false);
  });

  it("locks out after 5 failures per IP", async () => {
    const a = await load();
    const t = 1_000_000;
    for (let i = 0; i < 5; i++) a.recordFailure("1.2.3.4", t);
    expect(a.isLockedOut("1.2.3.4", t)).toBe(true);
    expect(a.isLockedOut("5.6.7.8", t)).toBe(false);
    expect(a.isLockedOut("1.2.3.4", t + 16 * 60 * 1000)).toBe(false);
  });
});
