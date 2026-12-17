"use client";

import { useState } from "react";
import {
  AlertCircle,
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Info,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import type {
  ReadinessActionLink,
  ReadinessReport,
  ReadinessStatus,
  ReadinessSuggestedQuestion,
} from "@/types/readiness";

interface ReadinessPanelProps {
  report: ReadinessReport;
  onExecuteAction: (
    action: ReadinessActionLink,
    suggestedQuestion?: ReadinessSuggestedQuestion
  ) => void;
}

const STATUS_STYLE: Record<
  ReadinessStatus,
  { badge: string; bar: string; ring: string }
> = {
  "Ready for Development Review": {
    badge: "border-[#778D7A]/48 bg-[#162829] text-[#E3ECE4]",
    bar: "bg-[#778D7A]",
    ring: "text-[#9DB3A0]",
  },
  "Partially Ready": {
    badge: "border-[#D4C4A8]/45 bg-[#23324D] text-[#F4F1DE]",
    bar: "bg-[#D4C4A8]",
    ring: "text-[#D4C4A8]",
  },
  "Needs Clarification": {
    badge: "border-[#D4B483]/45 bg-[#282520] text-[#F4ECD8]",
    bar: "bg-[#D4B483]",
    ring: "text-[#D4B483]",
  },
  "Review Required": {
    badge: "border-[#C97B7B]/48 bg-[#2A1C24] text-[#F6DDDD]",
    bar: "bg-[#C97B7B]",
    ring: "text-[#C97B7B]",
  },
  "Analysis Incomplete": {
    badge: "border-[#D4B483]/48 bg-[#282520] text-[#F4ECD8]",
    bar: "bg-[#D4B483]",
    ring: "text-[#D4B483]",
  },
  "Not Ready": {
    badge: "border-[#C97B7B]/48 bg-[#2A1C24] text-[#F6DDDD]",
    bar: "bg-[#C97B7B]",
    ring: "text-[#C97B7B]",
  },
  "Insufficient Information": {
    badge: "border-[#415A77]/42 bg-[#1B263B] text-[#C4CAD4]",
    bar: "bg-[#415A77]",
    ring: "text-[#8FA2B6]",
  },
};

function renderStatusIcon(status: ReadinessStatus) {
  switch (status) {
    case "Ready for Development Review":
    case "Partially Ready":
      return <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />;
    case "Review Required":
      return <AlertOctagon className="h-4 w-4 shrink-0" aria-hidden="true" />;
    case "Analysis Incomplete":
    case "Needs Clarification":
      return <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />;
    default:
      return <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />;
  }
}

export function ReadinessPanel({
  report,
  onExecuteAction,
}: ReadinessPanelProps) {
  const [showFormula, setShowFormula] = useState(false);
  const [showNotApplicable, setShowNotApplicable] = useState(false);

  const style = STATUS_STYLE[report.status];
  const applicableCategories = report.categories.filter((c) => c.isApplicable);
  const notApplicableCategories = report.categories.filter(
    (c) => !c.isApplicable
  );

  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const strokeOffset =
    circumference - (Math.max(0, Math.min(100, report.score)) / 100) * circumference;

  return (
    <div className="space-y-5" data-testid="readiness-panel">
      {/* Hero Summary Card */}
      <section className="rounded-xl border border-[#415A77]/38 bg-[#1B263B]/88 p-4 sm:p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="relative flex h-20 w-20 shrink-0 items-center justify-center">
              <svg
                className="h-20 w-20 -rotate-90"
                viewBox="0 0 80 80"
                aria-hidden="true"
              >
                <circle
                  cx="40"
                  cy="40"
                  r={radius}
                  fill="none"
                  stroke="#0D1B2A"
                  strokeWidth="7"
                />
                <circle
                  cx="40"
                  cy="40"
                  r={radius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeOffset}
                  className={`${style.ring} transition-all duration-300 motion-reduce:transition-none`}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span
                  data-testid="readiness-score-value"
                  className="text-lg font-bold text-[#F4F1DE]"
                >
                  {report.score}
                </span>
                <span className="text-[10px] text-[#8FA2B6]">/ 100</span>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  data-testid="readiness-status-badge"
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${style.badge}`}
                >
                  {renderStatusIcon(report.status)}
                  {report.status}
                </span>
                <span className="text-[11px] text-[#8FA2B6]">
                  Rules v{report.rulesVersion}
                </span>
              </div>

              <p className="text-xs leading-relaxed text-[#C4CAD4]">
                {report.openConflictCount > 0
                  ? `${report.openConflictCount} open conflict(s) and ${report.criticalBlockerCount} critical blocker(s) currently constrain project sign-off.`
                  : report.criticalBlockerCount > 0
                    ? `${report.criticalBlockerCount} critical blocker(s) need clarification before engineering handoff.`
                    : report.status === "Ready for Development Review"
                      ? "All core requirements are backed by verified evidence with zero open conflicts or critical blockers."
                      : report.status === "Analysis Incomplete"
                        ? "AI verification or follow-up re-analysis is incomplete. Re-run analysis before relying on this score."
                        : "Review remaining clarifications to finalize scope."}
              </p>

              <div
                role="progressbar"
                aria-label="Project readiness score"
                aria-valuenow={report.score}
                aria-valuemin={0}
                aria-valuemax={100}
                className="h-2 w-full max-w-xs overflow-hidden rounded-full bg-[#0D1B2A]"
              >
                <div
                  className={`h-full rounded-full transition-all duration-300 motion-reduce:transition-none ${style.bar}`}
                  style={{ width: `${report.score}%` }}
                />
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowFormula((prev) => !prev)}
            aria-expanded={showFormula}
            className="inline-flex min-h-[36px] shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[#415A77]/42 bg-[#0D1B2A]/90 px-3 py-1.5 text-xs font-medium text-[#F4F1DE] transition-colors hover:border-[#D4C4A8]/55"
          >
            <Info className="h-3.5 w-3.5 text-[#D4C4A8]" aria-hidden="true" />
            Why This Score
            {showFormula ? (
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
        </div>

        {/* Mutually Exclusive Counts Breakdown */}
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="rounded-lg border border-[#415A77]/36 bg-[#0D1B2A]/90 px-3 py-2">
            <span className="block text-[11px] text-[#9DB3A0]">
              Confirmed (1.0×)
            </span>
            <span className="text-base font-semibold text-[#F4F1DE]">
              {report.counts.confirmed}
            </span>
          </div>
          <div className="rounded-lg border border-[#415A77]/36 bg-[#0D1B2A]/90 px-3 py-2">
            <span className="block text-[11px] text-[#D4B483]">
              Unclear (0.4×)
            </span>
            <span className="text-base font-semibold text-[#F4F1DE]">
              {report.counts.unclear}
            </span>
          </div>
          <div className="rounded-lg border border-[#415A77]/36 bg-[#0D1B2A]/90 px-3 py-2">
            <span className="block text-[11px] text-[#C97B7B]">
              Missing (0.0×)
            </span>
            <span className="text-base font-semibold text-[#F4F1DE]">
              {report.counts.missing}
            </span>
          </div>
          <div className="rounded-lg border border-[#415A77]/36 bg-[#0D1B2A]/90 px-3 py-2">
            <span className="block text-[11px] text-[#C97B7B]">
              Disputed (0.0×)
            </span>
            <span className="text-base font-semibold text-[#F4F1DE]">
              {report.counts.disputed}
            </span>
          </div>
        </div>

        {report.appliedCap && (
          <div
            role="status"
            className="mt-3 flex items-start gap-2 rounded-lg border border-[#C97B7B]/45 bg-[#2A1C24] px-3 py-2 text-xs text-[#F4F1DE]"
          >
            <ShieldAlert
              className="mt-0.5 h-4 w-4 shrink-0 text-[#C97B7B]"
              aria-hidden="true"
            />
            <div>
              <span className="font-semibold text-[#F6DDDD]">
                Score capped at {report.appliedCap.maxScore} / 100:
              </span>{" "}
              {report.appliedCap.reason}. Uncapped weighted clarity is{" "}
              {Math.round(report.baseScore)} / 100.
            </div>
          </div>
        )}

        {showFormula && (
          <div
            data-testid="why-this-score-details"
            className="mt-3 rounded-lg border border-[#415A77]/36 bg-[#0D1B2A]/90 p-3.5 text-xs text-[#C4CAD4]"
          >
            <p className="font-semibold text-[#F4F1DE]">
              Deterministic Calculation Breakdown (Rules v{report.rulesVersion})
            </p>
            <ul className="mt-2 list-disc space-y-1.5 pl-4 text-[#C4CAD4]">
              {report.calculationSteps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* Critical & Important Blockers */}
      <section className="space-y-3 rounded-xl border border-[#415A77]/38 bg-[#1B263B]/88 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-[#F4F1DE]">
            Readiness Blockers ({report.blockers.length})
          </h3>
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#C4CAD4]">
            <span>
              {report.criticalBlockerCount} Critical · {report.importantBlockerCount}{" "}
              Important
            </span>
            {report.appliedCap && report.criticalBlockerCount > 0 && (
              <span className="rounded border border-[#415A77]/45 bg-[#0D1B2A] px-2 py-0.5 text-[10px] text-[#D4C4A8]">
                Note: Safety cap remains until all critical blockers resolve
              </span>
            )}
          </div>
        </div>

        {report.blockers.length === 0 ? (
          <div className="flex items-center gap-2 rounded-lg border border-[#778D7A]/45 bg-[#162829] p-3 text-xs text-[#E3ECE4]">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#9DB3A0]" aria-hidden="true" />
            No readiness blockers detected.
          </div>
        ) : (
          <ul className="space-y-2.5">
            {report.blockers.map((blocker) => {
              const isCritical = blocker.severity === "critical";
              return (
                <li
                  key={blocker.id}
                  data-testid={`readiness-blocker-${blocker.severity}`}
                  className={`rounded-lg border p-3 ${
                    isCritical
                      ? "border-[#C97B7B]/45 bg-[#2A1C24]/90"
                      : "border-[#D4B483]/40 bg-[#0D1B2A]/90"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                          isCritical
                            ? "border-[#C97B7B]/48 bg-[#2A1C24] text-[#F6DDDD]"
                            : "border-[#D4B483]/45 bg-[#282520] text-[#F4ECD8]"
                        }`}
                      >
                        {isCritical ? "Critical" : "Important"}
                      </span>
                      <span className="text-xs font-semibold text-[#F4F1DE]">
                        {blocker.title}
                      </span>
                    </div>
                    <span className="text-[11px] capitalize text-[#8FA2B6]">
                      {blocker.category}
                    </span>
                  </div>

                  <p className="mt-1.5 text-xs text-[#F4F1DE]">{blocker.reason}</p>
                  <p className="mt-1 text-[11px] text-[#C4CAD4]">
                    Why it blocks: {blocker.whyItBlocks}
                  </p>

                  {blocker.actions.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {blocker.actions.map((action, idx) => (
                        <button
                          key={`${blocker.id}-${action.type}-${idx}`}
                          type="button"
                          onClick={() =>
                            onExecuteAction(action, blocker.suggestedQuestion)
                          }
                          className="inline-flex min-h-[28px] items-center gap-1 rounded-md border border-[#415A77]/45 bg-[#1B263B]/90 px-2.5 py-1 text-[11px] font-medium text-[#F4F1DE] transition-colors hover:border-[#D4C4A8]/55 hover:text-[#D4C4A8]"
                        >
                          {action.label}
                          <ArrowRight className="h-3 w-3" aria-hidden="true" />
                        </button>
                      ))}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Category Breakdown */}
      <section className="space-y-3 rounded-xl border border-[#415A77]/38 bg-[#1B263B]/88 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-[#F4F1DE]">
            Category Readiness Breakdown
          </h3>
          {notApplicableCategories.length > 0 && (
            <button
              type="button"
              onClick={() => setShowNotApplicable((prev) => !prev)}
              className="text-[11px] font-medium text-[#C4CAD4] hover:text-[#F4F1DE]"
            >
              {showNotApplicable
                ? `Hide ${notApplicableCategories.length} Not Applicable`
                : `Show ${notApplicableCategories.length} Not Applicable`}
            </button>
          )}
        </div>

        {applicableCategories.length === 0 ? (
          <p className="text-xs text-[#C4CAD4]">
            No extracted requirement categories available yet.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {applicableCategories.map((cat) => {
              const catScore = cat.score ?? 0;
              const barColor =
                cat.counts.disputed > 0
                  ? "bg-[#C97B7B]"
                  : catScore >= 85
                    ? "bg-[#778D7A]"
                    : catScore >= 50
                      ? "bg-[#D4B483]"
                      : "bg-[#C97B7B]";

              return (
                <div
                  key={cat.key}
                  className="rounded-lg border border-[#415A77]/36 bg-[#0D1B2A]/90 p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#F4F1DE]">
                      {cat.label}
                    </span>
                    <span className="text-xs font-semibold text-[#F4F1DE]">
                      {catScore}%
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#1B263B]">
                    <div
                      className={`h-full rounded-full ${barColor}`}
                      style={{ width: `${catScore}%` }}
                    />
                  </div>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="text-[#C4CAD4]">{cat.explanation}</span>
                    {cat.primaryRequirementId && (
                      <button
                        type="button"
                        onClick={() =>
                          onExecuteAction({
                            type: "view_requirement",
                            label: "Inspect",
                            targetId: cat.primaryRequirementId,
                          })
                        }
                        className="font-medium text-[#D4C4A8] hover:underline"
                      >
                        Inspect
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {showNotApplicable && notApplicableCategories.length > 0 && (
          <div className="rounded-lg border border-[#415A77]/36 bg-[#0D1B2A]/90 p-3 text-xs text-[#C4CAD4]">
            <p className="font-medium text-[#F4F1DE]">
              Not Applicable Categories (excluded from score so empty areas do not inflate readiness):
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {notApplicableCategories.map((cat) => (
                <span
                  key={cat.key}
                  className="rounded border border-[#415A77]/38 bg-[#1B263B]/88 px-2 py-0.5 text-[11px] text-[#8FA2B6]"
                >
                  {cat.label}: Not Applicable
                </span>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Recommended Next Actions */}
      {report.recommendations.length > 0 && (
        <section className="space-y-3 rounded-xl border border-[#415A77]/38 bg-[#1B263B]/88 p-4">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#D4C4A8]" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-[#F4F1DE]">
              Prioritized Next Actions
            </h3>
          </div>

          <ol className="space-y-2">
            {report.recommendations.map((rec) => (
              <li
                key={rec.id}
                className="flex flex-col justify-between gap-2.5 rounded-lg border border-[#415A77]/36 bg-[#0D1B2A]/90 p-3 sm:flex-row sm:items-center"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#D4C4A8]/18 text-[11px] font-bold text-[#D4C4A8]">
                      {rec.rank}
                    </span>
                    <span className="text-xs font-semibold text-[#F4F1DE]">
                      {rec.title}
                    </span>
                    <span
                      title="Recommended execution order among readiness actions"
                      className="rounded border border-[#415A77]/42 px-1.5 py-0.5 text-[10px] uppercase text-[#C4CAD4]"
                    >
                      Action: {rec.priority}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#C4CAD4]">{rec.reason}</p>
                  {rec.scoreImprovementPreview && (
                    <p className="text-[11px] font-medium text-[#9DB3A0]">
                      {rec.scoreImprovementPreview}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() =>
                    onExecuteAction(rec.action, rec.suggestedQuestion)
                  }
                  className="inline-flex min-h-[32px] shrink-0 items-center justify-center gap-1 rounded-lg bg-[#23324D] border border-[#D4C4A8]/40 px-3 py-1.5 text-xs font-semibold text-[#D4C4A8] transition-colors hover:bg-[#D4C4A8] hover:text-[#0D1B2A]"
                >
                  {rec.action.label}
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ol>
        </section>
      )}

      {/* Mandatory Honest Disclaimer */}
      <p
        data-testid="readiness-disclaimer"
        className="rounded-lg border border-[#415A77]/36 bg-[#0D1B2A]/90 px-3.5 py-2.5 text-[11px] leading-relaxed text-[#C4CAD4]"
      >
        {report.disclaimer}
      </p>
    </div>
  );
}
