import type { Diagnostics } from "../types";

export const GITHUB_ISSUES_URL = "https://github.com/tusharui/sweep/issues/new";
export const GITHUB_RELEASES_URL = "https://github.com/tusharui/sweep/releases";

export function issueUrl(diagnostics: Diagnostics | null): string {
  const details = diagnostics
    ? [
        `App: ${diagnostics.appName} ${diagnostics.appVersion}`,
        `OS: ${diagnostics.os} (${diagnostics.arch})`,
        "",
        "What happened:",
        "",
        "Steps to reproduce:",
      ].join("\n")
    : "What happened:\n\nSteps to reproduce:";

  const params = new URLSearchParams({
    title: "Sweep issue report",
    body: details,
  });

  return `${GITHUB_ISSUES_URL}?${params.toString()}`;
}
