import { describe, expect, it } from "vitest";
import { isAuthorized } from "../src/auth";

const req = (authorization?: string) =>
  new Request("http://x/api/admin/reset", { method: "POST", headers: authorization ? { authorization } : {} });

describe("admin token", () => {
  it("rejects a missing or wrong token", async () => {
    expect(await isAuthorized(req(), "s3cret")).toBe(false);
    expect(await isAuthorized(req("Bearer nope"), "s3cret")).toBe(false);
    expect(await isAuthorized(req("s3cret"), "s3cret")).toBe(false);
  });

  it("accepts the right token", async () => {
    expect(await isAuthorized(req("Bearer s3cret"), "s3cret")).toBe(true);
  });

  it("fails closed when no token is configured", async () => {
    expect(await isAuthorized(req("Bearer "), undefined)).toBe(false);
    expect(await isAuthorized(req("Bearer anything"), "")).toBe(false);
  });
});
