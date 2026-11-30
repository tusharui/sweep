import { AlertIcon, RefreshIcon } from "./icons";

interface ReminderBannerProps {
  kind: "scan" | "storage";
  title: string;
  description: string;
  actionLabel: string;
  onAction: () => void;
  onDismiss: () => void;
}

export function ReminderBanner({
  kind,
  title,
  description,
  actionLabel,
  onAction,
  onDismiss,
}: ReminderBannerProps) {
  const Icon = kind === "scan" ? RefreshIcon : AlertIcon;

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-wrap items-center gap-3 rounded-xl border-2 border-black bg-white px-4 py-3"
    >
      <Icon className="h-5 w-5 shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="text-body text-black">{title}</p>
        <p className="mt-0.5 text-small text-black">{description}</p>
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onAction}
          className="rounded-xl border-2 border-black bg-black px-3 py-1.5 text-small text-white hover:bg-white hover:text-black"
        >
          {actionLabel}
        </button>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss reminder"
          className="rounded-xl border-2 border-black px-2.5 py-1.5 text-small hover:bg-black hover:text-white"
        >
          Later
        </button>
      </div>
    </div>
  );
}
