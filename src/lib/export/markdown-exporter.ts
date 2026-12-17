import {
  escapeMarkdownInline,
  escapeMarkdownTableCell,
  extractNonDuplicateDescription,
  sanitizeExportText,
} from "@/lib/export/export-privacy";
import type {
  ExportDocument,
  ExportRequirementEntry,
} from "@/types/export-document";

function renderParagraph(text: string): string {
  const safe = sanitizeExportText(text, { preserveNewlines: true });
  if (!safe) return "To be confirmed.";
  return safe
    .split("\n")
    .map((line) => escapeMarkdownInline(line))
    .filter((line) => line.length > 0)
    .join("\n\n");
}

function renderBulletList(items: string[]): string {
  return items.map((item) => `- ${escapeMarkdownInline(item)}`).join("\n");
}

function renderRequirementsTable(rows: ExportRequirementEntry[]): string {
  const header =
    "| # | Requirement | Category | Details & Rationale | Source |\n| --- | --- | --- | --- | --- |";
  const body = rows
    .map((row) => {
      const detailParts: string[] = [];
      const distinctDetails = extractNonDuplicateDescription(
        row.title,
        row.description
      );
      if (distinctDetails) {
        detailParts.push(distinctDetails);
      }
      if (
        row.explanation &&
        row.explanation !== row.description &&
        row.explanation !== row.title &&
        row.explanation !== distinctDetails
      ) {
        detailParts.push(`Note: ${row.explanation}`);
      }
      if (row.isManuallyEdited) {
        detailParts.push("(Edited by Team)");
      }
      if (detailParts.length === 0) {
        detailParts.push("Confirmed into scope.");
      }
      return `| ${row.serial} | ${escapeMarkdownTableCell(
        row.title
      )} | ${escapeMarkdownTableCell(
        row.categoryLabel
      )} | ${escapeMarkdownTableCell(
        detailParts.join(" — ")
      )} | ${escapeMarkdownTableCell(row.sourceDetailLabel ?? row.sourceLabel)} |`;
    })
    .join("\n");

  return `${header}\n${body}`;
}

/**
 * Generates a compact, sequential UTF-8 GitHub-Flavored Markdown Project Brief
 * from the canonical ExportDocument, omitting unnecessary empty sections and
 * hiding irrelevant Not Applicable rows cleanly.
 */
export function buildProjectMarkdown(doc: ExportDocument): string {
  const sections: string[] = [];
  let sectionNo = 0;
  const heading = (title: string) => {
    sectionNo += 1;
    return `## ${sectionNo}. ${title}`;
  };

  // Document Header
  const titleLine = `# ${escapeMarkdownInline(doc.projectTitle)}`;
  const metaLines = [
    `> **Document Type:** ${escapeMarkdownInline(doc.documentType)}`,
    `> **Export Date:** ${escapeMarkdownInline(doc.exportDateDisplay)}`,
    `> **Readiness Score:** ${doc.readiness.score}/100 (${escapeMarkdownInline(
      doc.readiness.status
    )})`,
    `> **Document Status:** ${escapeMarkdownInline(doc.reviewStatusLabel)} (${escapeMarkdownInline(
      doc.scopeRevisionLabel
    )} · ${escapeMarkdownInline(doc.reviewCompletenessLabel)})`,
  ];
  sections.push(`${titleLine}\n\n${metaLines.join("\n")}`);

  // Executive Summary
  sections.push(
    [
      heading("Executive Summary & Scope Status"),
      "",
      `- **Overall Readiness:** ${escapeMarkdownInline(doc.readinessSummaryText)}`,
      `- **Confirmed Requirements:** ${doc.confirmedRequirements.length}`,
      `- **Unclear Requirements:** ${doc.unclearRequirements.length}`,
      `- **Missing Requirements:** ${doc.missingRequirements.length}`,
      `- **Disputed / Conflicted Requirements:** ${doc.disputedRequirements.length}`,
      `- **Active Contradictions:** ${doc.activeConflicts.length}`,
    ].join("\n")
  );

  // Project Overview & Objective
  sections.push(
    [
      heading("Project Overview & Objective"),
      "",
      `### Project Overview${doc.projectOverviewEdited ? " (Edited by Team)" : ""}`,
      "",
      renderParagraph(doc.projectOverview),
      "",
      `### Primary Objective${doc.projectObjectiveEdited ? " (Edited by Team)" : ""}`,
      "",
      renderParagraph(doc.projectObjective),
    ].join("\n")
  );

  // Readiness Breakdown (shows only applicable categories + summary count for Not Applicable)
  const categoryHeader =
    "| Category | Status | Score | Counts (C / U / M / D) | Notes |\n| --- | --- | --- | --- | --- |";
  const categoryRows = doc.applicableCategoryBreakdown
    .map((cat) => {
      const scoreText =
        cat.score === null ? "Pending" : `${Math.round(cat.score)}%`;
      const countsText = `${cat.counts.confirmed} / ${cat.counts.unclear} / ${cat.counts.missing} / ${cat.counts.disputed}`;
      return `| ${escapeMarkdownTableCell(cat.label)} | ${escapeMarkdownTableCell(
        cat.statusLabel
      )} | ${scoreText} | ${countsText} | ${escapeMarkdownTableCell(
        cat.explanation
      )} |`;
    })
    .join("\n");

  const readinessLines = [
    heading("Readiness Score Summary & Breakdown"),
    "",
    `**Score:** ${doc.readiness.score}/100 (Base Score: ${doc.readiness.baseScore}/100) — **Status:** ${escapeMarkdownInline(
      doc.readiness.status
    )}`,
  ];

  if (doc.applicableCategoryBreakdown.length > 0) {
    readinessLines.push("", categoryHeader, categoryRows);
  }
  if (doc.notApplicableCategoryCount > 0) {
    readinessLines.push(
      "",
      `_${doc.notApplicableCategoryCount} additional category area(s) were not referenced for this project type and are marked Not Applicable._`
    );
  }
  if (doc.readinessTransparencyNote) {
    readinessLines.push("", escapeMarkdownInline(doc.readinessTransparencyNote));
  }

  const appliedCaps = doc.readiness.activeCaps.filter((cap) => cap.applied);
  if (appliedCaps.length > 0) {
    readinessLines.push(
      "",
      "### Applied Score Caps",
      "",
      ...appliedCaps.map(
        (cap) =>
          `- **${escapeMarkdownInline(cap.code)}** (capped at ${
            cap.maxScore
          }/100): ${escapeMarkdownInline(cap.reason)}`
      )
    );
  }

  if (doc.criticalBlockers.length > 0) {
    readinessLines.push(
      "",
      "### Critical & Important Blockers",
      "",
      ...doc.criticalBlockers.map(
        (blocker) =>
          `- **[${escapeMarkdownInline(
            blocker.severity.toUpperCase()
          )}]** ${escapeMarkdownInline(blocker.title)} — ${escapeMarkdownInline(
            blocker.reason
          )}`
      )
    );
  }

  if (doc.recommendedActions.length > 0) {
    readinessLines.push(
      "",
      "### Recommended Next Actions",
      "",
      ...doc.recommendedActions.map((rec, idx) => {
        const preview = rec.scoreImprovementPreview
          ? ` (${escapeMarkdownInline(rec.scoreImprovementPreview)})`
          : "";
        return `${idx + 1}. **${escapeMarkdownInline(
          rec.title
        )}**${preview}: ${escapeMarkdownInline(rec.reason)}`;
      })
    );
  }
  sections.push(readinessLines.join("\n"));

  // Confirmed Requirements
  if (doc.confirmedRequirements.length > 0) {
    sections.push(
      [
        heading("Confirmed Requirements"),
        "",
        renderRequirementsTable(doc.confirmedRequirements),
      ].join("\n")
    );
  } else {
    sections.push(
      [
        heading("Confirmed Requirements"),
        "",
        "_No uncontested requirements are confirmed yet._",
      ].join("\n")
    );
  }

  // Explicit Scope Exclusions (only if present)
  if (doc.explicitExclusions.length > 0) {
    sections.push(
      [
        heading("Explicit Scope Exclusions"),
        "",
        renderBulletList(doc.explicitExclusions),
      ].join("\n")
    );
  }

  // Unclear Requirements (only if present)
  if (doc.unclearRequirements.length > 0) {
    sections.push(
      [
        heading("Unclear Requirements"),
        "",
        renderRequirementsTable(doc.unclearRequirements),
      ].join("\n")
    );
  }

  // Missing Information (only if present)
  if (doc.missingRequirements.length > 0) {
    sections.push(
      [
        heading("Missing Information"),
        "",
        renderRequirementsTable(doc.missingRequirements),
      ].join("\n")
    );
  }

  // Disputed / Conflicted Requirements (only if present)
  if (doc.disputedRequirements.length > 0) {
    sections.push(
      [
        heading("Disputed / Conflicted Requirements"),
        "",
        renderRequirementsTable(doc.disputedRequirements),
      ].join("\n")
    );
  }

  // Functional, Design & Technical Scope (renders only non-empty sub-groups)
  const scopeSubBlocks: string[] = [
    heading("Functional, Design & Technical Requirements"),
  ];
  if (doc.functionalRequirements.length > 0) {
    scopeSubBlocks.push(
      "",
      "### Functional Requirements",
      "",
      renderBulletList(doc.functionalRequirements)
    );
  }
  if (doc.designAndTechnicalRequirements.length > 0) {
    scopeSubBlocks.push(
      "",
      "### Design & Experience Requirements",
      "",
      renderBulletList(doc.designAndTechnicalRequirements)
    );
  }
  if (doc.technicalConstraints.length > 0) {
    scopeSubBlocks.push(
      "",
      "### Technical Constraints",
      "",
      renderBulletList(doc.technicalConstraints)
    );
  }
  if (doc.operationalConstraints.length > 0) {
    scopeSubBlocks.push(
      "",
      "### Operational Constraints",
      "",
      renderBulletList(doc.operationalConstraints)
    );
  }
  if (doc.disputedBriefNotes.length > 0) {
    scopeSubBlocks.push(
      "",
      "### Scope Items Withheld Pending Conflict Resolution",
      "",
      renderBulletList(doc.disputedBriefNotes)
    );
  }
  if (scopeSubBlocks.length === 1) {
    scopeSubBlocks.push(
      "",
      "_No uncontested functional or technical specifications are locked yet._"
    );
  }
  sections.push(scopeSubBlocks.join("\n"));

  // Timeline, Budget & Constraints
  const timelineStatus = doc.timelineAndBudget.timelineHasConflict
    ? "Conflict Pending"
    : doc.timelineAndBudget.timelineEdited
      ? "Edited by Team"
      : doc.timelineAndBudget.timelineConfirmed
        ? "Confirmed"
        : "Pending Confirmation";

  const budgetStatus = doc.timelineAndBudget.budgetHasConflict
    ? "Conflict Pending"
    : doc.timelineAndBudget.budgetConfirmed
      ? "Confirmed"
      : "Pending Confirmation";

  const timelineLines = [
    heading("Timeline, Budget & Schedule Constraints"),
    "",
    `- **Target Timeline (${timelineStatus}):** ${escapeMarkdownInline(
      doc.timelineAndBudget.timeline
    )}`,
    `- **Budget Reference (${budgetStatus}):** ${escapeMarkdownInline(
      doc.timelineAndBudget.budget
    )}`,
  ];
  if (doc.timelineAndBudget.budgetConstraints.length > 0) {
    timelineLines.push(
      "",
      "### Budget Constraints",
      "",
      renderBulletList(doc.timelineAndBudget.budgetConstraints)
    );
  }
  if (doc.timelineAndBudget.scheduleConstraints.length > 0) {
    timelineLines.push(
      "",
      "### Open Schedule Considerations",
      "",
      renderBulletList(doc.timelineAndBudget.scheduleConstraints)
    );
  }
  sections.push(timelineLines.join("\n"));

  // Responsibilities & Content Ownership
  const respHeader =
    "| Responsibility Area | Owner / Expectation | Status |\n| --- | --- | --- |";
  const respRows = doc.responsibilitiesRows
    .map(
      (row) =>
        `| ${escapeMarkdownTableCell(
          row.responsibility
        )} | ${escapeMarkdownTableCell(
          row.assignedTo
        )} | ${escapeMarkdownTableCell(row.status)} |`
    )
    .join("\n");

  sections.push(
    [
      heading("Responsibilities & Content Ownership"),
      "",
      respHeader,
      respRows,
    ].join("\n")
  );

  // Deliverables & Acceptance Criteria
  const deliverablesSubBlocks: string[] = [
    heading("Deliverables & Acceptance Criteria"),
  ];
  if (doc.deliverables.length > 0) {
    deliverablesSubBlocks.push(
      "",
      "### Active Implementation Deliverables",
      "",
      doc.deliverables
        .map(
          (d) =>
            `- [${d.isCompleted ? "x" : " "}] ${escapeMarkdownInline(d.title)}${
              d.isEdited ? " _(Edited by Team)_" : ""
            }`
        )
        .join("\n")
    );
  } else {
    deliverablesSubBlocks.push(
      "",
      "_No uncontested deliverables are ready for implementation yet._"
    );
  }

  if (doc.disputedDeliverables.length > 0) {
    deliverablesSubBlocks.push(
      "",
      "### Disputed Deliverables (Awaiting Conflict Resolution)",
      "",
      doc.disputedDeliverables
        .map(
          (d) =>
            `- [ ] **${escapeMarkdownInline(
              d.title
            )}** — _Awaiting conflict resolution before approval_`
        )
        .join("\n")
    );
  }

  deliverablesSubBlocks.push(
    "",
    `### Acceptance Criteria${
      doc.acceptanceCriteriaEdited ? " (Edited by Team)" : ""
    } — ${doc.acceptanceCriteriaConfirmed ? "Confirmed" : "Pending Confirmation"}`,
    "",
    renderParagraph(doc.acceptanceCriteria)
  );
  sections.push(deliverablesSubBlocks.join("\n"));

  // Open Decisions & Client Questions (omitted entirely when nothing remains)
  if (doc.openDecisions.length > 0 || doc.clientQuestions.length > 0) {
    const decisionBlocks: string[] = [
      heading("Open Decisions & Client Clarification Questions"),
    ];
    if (doc.openDecisions.length > 0) {
      decisionBlocks.push(
        "",
        "### Pending Scope Decisions",
        "",
        "| Priority | Decision Required | Category | Why It Matters |\n| --- | --- | --- | --- |",
        ...doc.openDecisions.map(
          (d) =>
            `| ${escapeMarkdownTableCell(
              d.priority
            )} | ${escapeMarkdownTableCell(
              d.decisionRequired
            )} | ${escapeMarkdownTableCell(
              d.categoryLabel
            )} | ${escapeMarkdownTableCell(d.whyItMatters)} |`
        )
      );
    }
    if (doc.clientQuestions.length > 0) {
      decisionBlocks.push(
        "",
        "### Questions for Client Confirmation",
        "",
        "| Priority | Client Clarification Question | Reason | Source |\n| --- | --- | --- | --- |",
        ...doc.clientQuestions.map(
          (q) =>
            `| ${escapeMarkdownTableCell(
              q.priorityLabel
            )} | ${escapeMarkdownTableCell(
              q.question
            )} | ${escapeMarkdownTableCell(
              q.reason
            )} | ${escapeMarkdownTableCell(q.sourceLabel)} |`
        )
      );
    }
    sections.push(decisionBlocks.join("\n"));
  }

  // Approved Client Decisions & Conflict Log (omitted when none exist)
  if (
    doc.approvedClientDecisions.length > 0 ||
    doc.activeConflicts.length > 0 ||
    doc.reviewedConflictDecisions.length > 0
  ) {
    const historyBlocks: string[] = [
      heading("Approved Client Decisions & Conflict Review"),
    ];

    if (doc.approvedClientDecisions.length > 0) {
      historyBlocks.push(
        "",
        "### Approved Client Decisions",
        "",
        "| Question | Approved Client Response | Approved Date |\n| --- | --- | --- |",
        ...doc.approvedClientDecisions.map(
          (a) =>
            `| ${escapeMarkdownTableCell(
              a.questionText
            )} | ${escapeMarkdownTableCell(
              a.answerText
            )} | ${escapeMarkdownTableCell(a.approvedAtDisplay ?? "Confirmed")} |`
        )
      );
    }

    if (doc.activeConflicts.length > 0) {
      historyBlocks.push(
        "",
        "### Active Open Contradictions",
        "",
        "| Subject | Severity | Earlier Claim | Later Claim | Decision Needed |\n| --- | --- | --- | --- | --- |",
        ...doc.activeConflicts.map(
          (c) =>
            `| ${escapeMarkdownTableCell(
              c.subject
            )} | ${escapeMarkdownTableCell(
              c.severityLabel
            )} | ${escapeMarkdownTableCell(
              c.earlierSummary
            )} | ${escapeMarkdownTableCell(
              c.laterSummary
            )} | ${escapeMarkdownTableCell(c.requiredDecision)} |`
        )
      );
    }

    if (doc.reviewedConflictDecisions.length > 0) {
      historyBlocks.push(
        "",
        "### Reviewed Conflict Resolutions",
        "",
        "| Subject | Resolution Action | Approved Outcome | Notes | Reviewed Date |\n| --- | --- | --- | --- | --- |",
        ...doc.reviewedConflictDecisions.map(
          (r) =>
            `| ${escapeMarkdownTableCell(
              r.subject
            )} | ${escapeMarkdownTableCell(
              r.actionLabel
            )} | ${escapeMarkdownTableCell(
              r.approvedOutcome
            )} | ${escapeMarkdownTableCell(
              r.reason || "—"
            )} | ${escapeMarkdownTableCell(r.resolvedAtDisplay ?? "Reviewed")} |`
        )
      );
    }

    sections.push(historyBlocks.join("\n"));
  }

  // Warnings (when any exist) + Important Notice
  const combinedWarnings = [...doc.discrepancyWarnings];
  for (const reason of doc.completenessReasons) {
    if (!combinedWarnings.includes(reason)) {
      combinedWarnings.push(reason);
    }
  }
  if (combinedWarnings.length > 0) {
    sections.push(
      [heading("Review Warnings & Discrepancies"), "", renderBulletList(combinedWarnings)].join(
        "\n"
      )
    );
  }

  sections.push(
    [
      heading("Important Notice"),
      "",
      ...doc.disclaimers.map((d) => `- ${escapeMarkdownInline(d)}`),
      "",
      "---",
      `_Generated by Reqwise · ${escapeMarkdownInline(doc.exportDateDisplay)}_`,
    ].join("\n")
  );

  return `${sections.join("\n\n")}\n`;
}
