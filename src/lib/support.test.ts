import { describe, expect, it } from "vitest";
import type { Diagnostics } from "../types";
import { GITHUB_ISSUES_URL, issueUrl } from "./support";

const diagnostics: Diagnostics = {
  appName: "Sweep",
  appVersion: "1.0.0",
  os: "windows",
  arch: "x86_64",
};

describe("issueUrl", () => {
  it("prefills voluntary diagnostics without file data", () => {
    const url = new URL(issueUrl(diagnostics));

    expect(url.origin + url.pathname).toBe(GITHUB_ISSUES_URL);
    expect(url.searchParams.get("title")).toBe("Sweep issue report");

    const body = url.searchParams.get("body") ?? "";
    expect(body).toContain("Sweep 1.0.0");
    expect(body).toContain("windows (x86_64)");
    expect(body).toContain("What happened:");
    expect(body).not.toContain("C:\\");
    expect(body).not.toContain("/Users/");
  });

  it("works when diagnostics are unavailable", () => {
    const body = new URL(issueUrl(null)).searchParams.get("body") ?? "";

    expect(body).toContain("What happened:");
  });
});
