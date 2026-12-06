import { useState } from "react";
import { CATEGORY_LABELS, CATEGORY_EXPLANATIONS, type Category } from "../types";
import { useDialogFocus } from "../lib/useDialogFocus";
import { CheckIcon } from "./icons";

interface OnboardingProps {
  onFinish: () => void;
}

const categoryOrder: Category[] = [
  "large",
  "video",
  "old",
  "screenshot",
  "archive",
  "installer",
  "duplicate",
];

export function Onboarding({ onFinish }: OnboardingProps) {
  const dialogRef = useDialogFocus<HTMLDivElement>();
  const [step, setStep] = useState(0);

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[var(--surface)] p-4">
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="onboarding-title"
        className="w-full max-w-lg rounded-2xl border-2 border-[var(--line)] bg-[var(--surface)] p-6"
      >
        <div className="flex items-center gap-2 border-b-2 border-[var(--line)] pb-3">
          <img src="/sweep-logo.png" alt="" className="h-6 w-6 rounded-md object-cover" />
          <p className="text-small">Step {step + 1} of 3</p>
        </div>

        {step === 0 && (
          <div className="mt-5">
            <h2 id="onboarding-title" className="text-title text-[var(--ink)]">
              You choose what Sweep scans
            </h2>
            <p className="mt-2 text-body text-[var(--ink)]">
              Sweep only looks in folders you add, like Downloads and Desktop. It never touches
              system, app, or cloud folders, and excluded folders stay out of every scan.
            </p>
          </div>
        )}

        {step === 1 && (
          <div className="mt-5">
            <h2 id="onboarding-title" className="text-title text-[var(--ink)]">
              Every suggestion has a reason
            </h2>
            <p className="mt-2 text-body text-[var(--ink)]">
              Results are grouped by why they matched. You always review them before anything
              happens.
            </p>
            <ul className="mt-3 space-y-1.5">
              {categoryOrder.map((category) => (
                <li key={category} className="flex gap-2 text-small text-[var(--ink)]">
                  <CheckIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>
                    {CATEGORY_LABELS[category]} — {CATEGORY_EXPLANATIONS[category]}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {step === 2 && (
          <div className="mt-5">
            <h2 id="onboarding-title" className="text-title text-[var(--ink)]">
              Cleanup is reversible
            </h2>
            <p className="mt-2 text-body text-[var(--ink)]">
              Sweep never permanently deletes files. Selected files go to the Recycle Bin or Trash,
              so you can restore them later. Scans can be cancelled at any time.
            </p>
            <p className="mt-3 rounded-xl border-2 border-[var(--line)] px-3 py-2 text-small text-[var(--ink)]">
              Reminders and storage alerts only open Sweep for review. They never clean up
              automatically.
            </p>
          </div>
        )}

        <div className="mt-6 flex items-center justify-between gap-3 border-t-2 border-[var(--line)] pt-4">
          <button
            type="button"
            onClick={() => setStep((current) => Math.max(0, current - 1))}
            disabled={step === 0}
            className="rounded-xl border-2 border-[var(--line)] px-3 py-2 text-body hover:bg-[var(--inverse)] hover:text-[var(--inverse-ink)] disabled:cursor-not-allowed disabled:border-dashed"
          >
            Back
          </button>
          {step < 2 ? (
            <button
              type="button"
              onClick={() => setStep((current) => current + 1)}
              className="rounded-xl border-2 border-[var(--line)] bg-[var(--inverse)] px-4 py-2 text-body text-[var(--inverse-ink)] hover:bg-[var(--surface)] hover:text-[var(--ink)]"
            >
              Next
            </button>
          ) : (
            <button
              type="button"
              onClick={onFinish}
              className="rounded-xl border-2 border-[var(--line)] bg-[var(--inverse)] px-4 py-2 text-body text-[var(--inverse-ink)] hover:bg-[var(--surface)] hover:text-[var(--ink)]"
            >
              Get started
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
