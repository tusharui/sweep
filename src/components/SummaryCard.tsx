interface SummaryCardProps {
  label: string;
  value: string;
  hint: string;
  tone?: "plain" | "accent" | "success";
}

const toneStyles = {
  plain: "text-black",
  accent: "text-black underline underline-offset-4",
  success: "text-black font-normal",
} as const;

export function SummaryCard({ label, value, hint, tone = "plain" }: SummaryCardProps) {
  return (
    <div className="rounded-2xl border-2 border-black bg-white p-4">
      <p className="text-small font-normal uppercase tracking-wide text-black">{label}</p>
      <p className={`mt-1.5 text-stat font-normal tabular-nums ${toneStyles[tone]}`}>{value}</p>
      <p className="mt-1 text-small text-black">{hint}</p>
    </div>
  );
}
