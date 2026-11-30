import type { ReminderFrequency } from "../types";

export function isReminderDue(
  frequency: ReminderFrequency,
  lastScanAtSeconds: number,
  nowMs: number = Date.now(),
): boolean {
  if (frequency === "off") return false;
  if (!lastScanAtSeconds) return true;

  const days = frequency === "weekly" ? 7 : 30;
  return nowMs / 1000 - lastScanAtSeconds >= days * 86_400;
}
