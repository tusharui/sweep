import { AlertIcon, RefreshIcon } from "./icons";

interface ReminderBannerProps {
  kind: "scan" | "storage";
  title: string;
  description: string;
  actionLabel: string;
  onAction: () => void;
  onDismiss: () => void;
  disabled?: boolean;
}

export function ReminderBanner({
  kind,
  title,
  description,
  actionLabel,
  onAction,
  onDismiss,
  disabled = false,
}: ReminderBannerProps) {
  const Icon = kind === "scan" ? RefreshIcon : AlertIcon;

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-wrap items-center gap-3 rounded-xl border-2 border-[var(--line)] bg-[var(--surface)] px-4 py-3"
    >
      <Icon className="h-5 w-5 shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="text-body text-[var(--ink)]">{title}</p>
        <p className="mt-0.5 text-small text-[var(--ink)]">{description}</p>
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onAction}
          disabled={disabled}
          className="rounded-xl border-2 border-[var(--line)] bg-[var(--inverse)] px-3 py-1.5 text-small text-[var(--inverse-ink)] hover:bg-[var(--surface)] hover:text-[var(--ink)] disabled:cursor-not-allowed disabled:border-dashed disabled:bg-[var(--surface)] disabled:text-[var(--ink)]"
        >
          {actionLabel}
        </button>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss reminder"
          className="rounded-xl border-2 border-[var(--line)] px-2.5 py-1.5 text-small hover:bg-[var(--inverse)] hover:text-[var(--inverse-ink)]"
        >
          Later
        </button>
      </div>
    </div>
  );
}
