import { describe, expect, it } from "vitest";
import { isReminderDue } from "./reminders";

const now = 1_700_000_000_000;

describe("isReminderDue", () => {
  it("is disabled when frequency is off", () => {
    expect(isReminderDue("off", 0, now)).toBe(false);
  });

  it("is due immediately when scans are enabled but none exist", () => {
    expect(isReminderDue("weekly", 0, now)).toBe(true);
    expect(isReminderDue("monthly", 0, now)).toBe(true);
  });

  it("respects weekly and monthly intervals", () => {
    const tenDaysAgo = now / 1000 - 10 * 86_400;

    expect(isReminderDue("weekly", tenDaysAgo, now)).toBe(true);
    expect(isReminderDue("monthly", tenDaysAgo, now)).toBe(false);
  });

  it("is not due before the interval passes", () => {
    const twoDaysAgo = now / 1000 - 2 * 86_400;

    expect(isReminderDue("weekly", twoDaysAgo, now)).toBe(false);
  });
});
