interface SummaryCardProps {
  label: string;
  value: string;
  hint: string;
  tone?: "plain" | "accent" | "success";
}

const toneStyles = {
  plain: "text-[var(--ink)]",
  accent: "text-[var(--ink)]",
  success: "text-[var(--ink)] font-normal",
} as const;

export function SummaryCard({ label, value, hint, tone = "plain" }: SummaryCardProps) {
  return (
    <div className="rounded-2xl border-2 border-[var(--line)] bg-[var(--surface)] p-4">
      <p className="text-small font-normal uppercase tracking-wide text-[var(--ink)]">{label}</p>
      <p className={`mt-1.5 text-stat font-normal tabular-nums ${toneStyles[tone]}`}>{value}</p>
      <p className="mt-1 text-small text-[var(--ink)]">{hint}</p>
    </div>
  );
}
