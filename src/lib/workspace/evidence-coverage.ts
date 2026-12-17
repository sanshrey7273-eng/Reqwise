import type { Requirement } from "@/types/analysis";

export interface EvidenceCoverageReport {
  totalRequirements: number;
  originalMessageCitedCount: number;
  originalMessageCoveragePct: number;
  followUpEvidenceCount: number;
  clarificationAnswerCount: number;
  overallClientEvidenceCount: number;
  overallEvidenceCoveragePct: number;
  humanDecisionCount: number;
  unsupportedOrMissingCount: number;
}

export function hasOriginalMessageSpan(req: Requirement): boolean {
  if (req.status === "missing") return false;
  if (
    req.provenanceType === "clarification_answer" ||
    req.provenanceType === "human_edit"
  ) {
    return false;
  }
  if (req.evidenceReferences && req.evidenceReferences.length > 0) {
    return req.evidenceReferences.some(
      (ref) =>
        ref.messageId === "msg-1" ||
        ref.messageSequence === 1 ||
        req.provenanceType !== "client_message"
    );
  }
  return (
    req.provenanceType !== "client_message" &&
    Boolean(req.evidenceQuote?.trim()) &&
    req.evidenceStart !== null &&
    req.evidenceEnd !== null
  );
}

export function hasFollowUpMessageEvidence(req: Requirement): boolean {
  if (req.status === "missing") return false;
  if (
    req.provenanceType === "clarification_answer" ||
    req.provenanceType === "human_edit"
  ) {
    return false;
  }
  if (req.evidenceReferences && req.evidenceReferences.length > 0) {
    return req.evidenceReferences.some(
      (ref) =>
        (ref.messageSequence !== undefined && ref.messageSequence > 1) ||
        (ref.messageId !== "msg-1" && req.provenanceType === "client_message")
    );
  }
  return (
    req.provenanceType === "client_message" &&
    Boolean(req.evidenceQuote?.trim()) &&
    req.evidenceStart !== null &&
    req.evidenceEnd !== null
  );
}

export function hasClarificationAnswerEvidence(req: Requirement): boolean {
  return (
    req.status !== "missing" &&
    req.provenanceType === "clarification_answer" &&
    Boolean(req.evidenceQuote?.trim())
  );
}

export function hasAnyVerifiedClientEvidence(req: Requirement): boolean {
  if (req.status === "missing") return false;
  if (req.provenanceType === "human_edit") return false;
  return (
    hasOriginalMessageSpan(req) ||
    hasFollowUpMessageEvidence(req) ||
    hasClarificationAnswerEvidence(req)
  );
}

/**
 * Separately measures original message grounding, overall verified client evidence
 * (original request + follow-up messages + approved clarification answers), manual
 * team/conflict decisions, and unresolved/unsupported items.
 * Never counts human-authored decisions as verbatim client quotes.
 */
export function computeEvidenceCoverage(
  requirements: Requirement[]
): EvidenceCoverageReport {
  const total = requirements.length;
  if (total === 0) {
    return {
      totalRequirements: 0,
      originalMessageCitedCount: 0,
      originalMessageCoveragePct: 0,
      followUpEvidenceCount: 0,
      clarificationAnswerCount: 0,
      overallClientEvidenceCount: 0,
      overallEvidenceCoveragePct: 0,
      humanDecisionCount: 0,
      unsupportedOrMissingCount: 0,
    };
  }

  let originalMessageCitedCount = 0;
  let followUpEvidenceCount = 0;
  let clarificationAnswerCount = 0;
  let overallClientEvidenceCount = 0;
  let humanDecisionCount = 0;
  let unsupportedOrMissingCount = 0;

  for (const req of requirements) {
    const orig = hasOriginalMessageSpan(req);
    const followUp = hasFollowUpMessageEvidence(req);
    const clarified = hasClarificationAnswerEvidence(req);

    if (orig) originalMessageCitedCount += 1;
    if (followUp) followUpEvidenceCount += 1;
    if (clarified) clarificationAnswerCount += 1;

    if (orig || followUp || clarified) {
      overallClientEvidenceCount += 1;
    } else if (req.provenanceType === "human_edit" && req.status !== "missing") {
      humanDecisionCount += 1;
    } else {
      unsupportedOrMissingCount += 1;
    }
  }

  return {
    totalRequirements: total,
    originalMessageCitedCount,
    originalMessageCoveragePct: Math.round(
      (originalMessageCitedCount / total) * 100
    ),
    followUpEvidenceCount,
    clarificationAnswerCount,
    overallClientEvidenceCount,
    overallEvidenceCoveragePct: Math.round(
      (overallClientEvidenceCount / total) * 100
    ),
    humanDecisionCount,
    unsupportedOrMissingCount,
  };
}
