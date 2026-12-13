import type {
  ProjectTypeContext,
  RawModelRequirement,
  Requirement,
} from "@/types/analysis";
import {
  detectExplicitExclusions,
  detectVagueQualifiers,
  isSubjectExcluded,
} from "@/lib/verification/ambiguity-detector";
import {
  matchEvidenceQuote,
  type TextSpan,
} from "@/lib/verification/evidence-matcher";
import { detectMissingDecisions } from "@/lib/verification/missing-detector";

const SPECIFIC_UNGROUNDED_TOKENS = [
  "stripe",
  "paypal",
  "razorpay",
  "oauth",
  "jwt",
  "postgresql",
  "mysql",
  "mongodb",
  "kubernetes",
  "graphql",
  "ios",
  "android",
  "react native",
  "flutter",
  "shopify",
  "wordpress",
  "aws",
  "gcp",
  "azure",
  "wcag",
  "gdpr",
  "hipaa",
];

function hasUngroundedTechClaim(
  req: RawModelRequirement,
  originalRequest: string
): string | null {
  const claimText = `${req.title} ${req.description}`.toLowerCase();
  const originalLower = originalRequest.toLowerCase();

  for (const token of SPECIFIC_UNGROUNDED_TOKENS) {
    const regex = new RegExp(`\\b${token.replace(/\s+/g, "\\s+")}\\b`, "i");
    if (regex.test(claimText) && !regex.test(originalLower)) {
      return token;
    }
  }
  return null;
}

function normalizeDedupKey(req: Pick<Requirement, "category" | "title">): string {
  const normalizedTitle = req.title
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return `${req.category}:${normalizedTitle}`;
}

function areTitlesNearDuplicate(a: string, b: string): boolean {
  const wordsA = new Set(
    a
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length > 2)
  );
  const wordsB = new Set(
    b
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length > 2)
  );
  if (wordsA.size === 0 || wordsB.size === 0) return false;
  let overlap = 0;
  for (const w of wordsA) {
    if (wordsB.has(w)) overlap += 1;
  }
  const minSize = Math.min(wordsA.size, wordsB.size);
  return overlap / minSize >= 0.8;
}

const PROTECTED_COHESIVE_PHRASES = [
  /\bcredit\s+cards?\b/i,
  /\bdebit\s+cards?\b/i,
  /\bsearch\s+and\s+filter(ing)?\b/i,
  /\bdark\s+and\s+light\b/i,
  /\blight\s+and\s+dark\b/i,
  /\bshipping\s+and\s+billing\b/i,
  /\bterms\s+and\s+conditions\b/i,
  /\bprivacy\s+and\s+security\b/i,
  /\bios\s+and\s+android\b/i,
  /\busername\s+and\s+password\b/i,
  /\blogin\s+and\s+logout\b/i,
  /\bdrag\s+and\s+drop\b/i,
  /\bread\s+and\s+write\b/i,
];

function splitClauses(text: string): string[] {
  return text
    .split(/\s*(?:,\s*(?:and\s+)?|\s+and\s+|\s*&\s*)\s*/i)
    .map((part) => part.replace(/^and\s+/i, "").trim())
    .filter((part) => part.length >= 4);
}

function expandCompoundFeatureIfSafe(
  raw: RawModelRequirement,
  originalRequest: string
): RawModelRequirement[] {
  if (
    raw.status !== "confirmed" ||
    raw.category !== "features" ||
    raw.isExplicitExclusion ||
    !raw.evidenceQuote
  ) {
    return [raw];
  }

  if (PROTECTED_COHESIVE_PHRASES.some((pattern) => pattern.test(raw.title) || pattern.test(raw.evidenceQuote ?? ""))) {
    return [raw];
  }

  const titleParts = splitClauses(raw.title);
  if (titleParts.length < 2 || titleParts.length > 4) {
    return [raw];
  }

  // Case 1: Every split title clause resolves independently inside originalRequest
  const directMatches = titleParts.map((part) =>
    matchEvidenceQuote(originalRequest, part)
  );
  if (directMatches.every((m) => m.matched && m.evidenceQuote)) {
    return titleParts.map((part, idx) => ({
      ...raw,
      id: `${raw.id}-part${idx + 1}`,
      title: part.charAt(0).toUpperCase() + part.slice(1),
      description: `${part.charAt(0).toUpperCase() + part.slice(1)} (separated into an atomic requirement from "${raw.title}").`,
      evidenceQuote: directMatches[idx]!.evidenceQuote,
    }));
  }

  // Case 2: Model paraphrased title clauses matching equal-count evidence clauses (e.g., "User registration and password reset" <-> "register and reset their passwords")
  const quoteParts = splitClauses(raw.evidenceQuote);
  if (quoteParts.length === titleParts.length) {
    const quoteMatches = quoteParts.map((qPart) =>
      matchEvidenceQuote(originalRequest, qPart)
    );
    if (quoteMatches.every((m) => m.matched && m.evidenceQuote)) {
      return titleParts.map((part, idx) => ({
        ...raw,
        id: `${raw.id}-part${idx + 1}`,
        title: part.charAt(0).toUpperCase() + part.slice(1),
        description: `${part.charAt(0).toUpperCase() + part.slice(1)} (separated into an atomic requirement from "${raw.title}").`,
        evidenceQuote: quoteMatches[idx]!.evidenceQuote,
      }));
    }
  }

  return [raw];
}

export interface RequirementValidationResult {
  requirements: Requirement[];
  warnings: string[];
  rejectedIds: Set<string>;
}

/**
 * Validates raw model requirements against originalRequest using deterministic rules:
 * - Verifies exact/Unicode-safe quotes & offsets
 * - Rejects fabricated quotes on confirmed/unclear claims
 * - Downgrades vague qualifiers or ungrounded tech assumptions to unclear/flagged
 * - Preserves explicit exclusions and ensures excluded items are never confirmed scope
 * - Deduplicates requirements and merges context-aware missing decisions
 */
export function validateAndVerifyRequirements(
  originalRequest: string,
  projectTypeContext: ProjectTypeContext,
  rawRequirements: RawModelRequirement[]
): RequirementValidationResult {
  const verified: Requirement[] = [];
  const warnings: string[] = [];
  const rejectedIds = new Set<string>();
  const usedSpans: TextSpan[] = [];
  const seenKeys = new Set<string>();

  const exclusions = detectExplicitExclusions(originalRequest);
  const expandedInputs: RawModelRequirement[] = rawRequirements.flatMap((raw) =>
    expandCompoundFeatureIfSafe(raw, originalRequest)
  );

  for (const raw of expandedInputs) {
    // Missing requirements must never have evidence quotes or offsets.
    if (raw.status === "missing") {
      const missingItem: Requirement = {
        id: raw.id,
        category: raw.category,
        title: raw.title.trim(),
        description: raw.description.trim(),
        status: "missing",
        evidenceQuote: null,
        evidenceStart: null,
        evidenceEnd: null,
        verificationStatus: "not_applicable",
        explanation: raw.explanation.trim(),
      };

      const key = normalizeDedupKey(missingItem);
      const duplicate = verified.some(
        (existing) =>
          existing.status === "missing" &&
          existing.category === missingItem.category &&
          areTitlesNearDuplicate(existing.title, missingItem.title)
      );
      if (!seenKeys.has(key) && !duplicate) {
        seenKeys.add(key);
        verified.push(missingItem);
      }
      continue;
    }

    // Confirmed and unclear requirements MUST have verified source evidence.
    const match = matchEvidenceQuote(
      originalRequest,
      raw.evidenceQuote,
      usedSpans
    );

    if (!match.matched || match.evidenceStart === null || match.evidenceEnd === null) {
      rejectedIds.add(raw.id);
      warnings.push(
        `Rejected unverified requirement "${raw.title}" because its cited evidence was not found in the original request.`
      );
      continue;
    }

    usedSpans.push({ start: match.evidenceStart, end: match.evidenceEnd });

    let status = raw.status;
    let category = raw.category;
    let verificationStatus: Requirement["verificationStatus"] = "verified";
    let explanation = raw.explanation.trim();
    let title = raw.title.trim();

    // Check explicit exclusion alignment
    const matchedExclusion =
      isSubjectExcluded(match.evidenceQuote ?? "", exclusions) ??
      (raw.isExplicitExclusion || category === "exclusions"
        ? undefined
        : isSubjectExcluded(`${title} ${raw.description}`, exclusions));

    if (raw.isExplicitExclusion || category === "exclusions") {
      category = "exclusions";
      status = "confirmed";
    } else if (
      matchedExclusion &&
      /\b(no|without|exclude|don't|do not|skip)\b/i.test(
        match.evidenceQuote ?? ""
      )
    ) {
      category = "exclusions";
      status = "confirmed";
      if (!/exclud/i.test(title)) {
        title = `${matchedExclusion.excludedSubject} (explicitly excluded)`;
      }
      explanation = `Explicit exclusion detected in source phrase "${match.evidenceQuote}".`;
    } else if (matchedExclusion) {
      // Model extracted a feature that was explicitly excluded elsewhere in the request
      rejectedIds.add(raw.id);
      warnings.push(
        `Blocked requirement "${raw.title}" because "${matchedExclusion.phrase}" explicitly excludes it.`
      );
      continue;
    }

    // Check ungrounded specifics on confirmed items
    if (status === "confirmed") {
      const ungroundedToken = hasUngroundedTechClaim(raw, originalRequest);
      if (ungroundedToken) {
        status = "unclear";
        verificationStatus = "flagged";
        explanation = `Flagged for review: requirement mentions "${ungroundedToken}", which does not appear in the original request.`;
        warnings.push(
          `Downgraded "${raw.title}" from confirmed to unclear because "${ungroundedToken}" was not present in the original request.`
        );
      }
    }

    // Check vague/subjective qualifiers
    if (status === "confirmed" && category !== "exclusions") {
      const vagueMatches = detectVagueQualifiers(
        `${match.evidenceQuote} ${title}`,
        category
      );
      // Only downgrade when the matched requirement itself is a design/timeline/generic scope item
      // driven by a vague qualifier, rather than a concrete feature whose sentence also has a vague adjective.
      const quoteVague = detectVagueQualifiers(match.evidenceQuote ?? "", category);
      const titleOrDescVague = detectVagueQualifiers(
        `${title} ${raw.description}`,
        category
      );
      const relevantVague =
        titleOrDescVague.length > 0 ? titleOrDescVague : quoteVague;

      if (
        relevantVague.length > 0 &&
        (category === "design" ||
          category === "timeline" ||
          titleOrDescVague.length > 0)
      ) {
        // Check if the requirement's primary focus IS concrete (e.g. "Login functionality" even if quote says "modern website with login")
        const isConcreteFeature =
          category === "features" && titleOrDescVague.length === 0;
        if (!isConcreteFeature) {
          status = "unclear";
          verificationStatus = "flagged";
          const terms = relevantVague.map((v) => `"${v.term}"`).join(", ");
          explanation = `Flagged as unclear because it relies on subjective wording (${terms}). ${relevantVague[0]?.reason ?? ""}`;
        }
      } else if (vagueMatches.length > 0 && category === "design") {
        status = "unclear";
        verificationStatus = "flagged";
      }
    }

    const item: Requirement = {
      id: raw.id,
      category,
      title,
      description: raw.description.trim(),
      status,
      evidenceQuote: match.evidenceQuote,
      evidenceStart: match.evidenceStart,
      evidenceEnd: match.evidenceEnd,
      verificationStatus,
      explanation,
    };

    const key = normalizeDedupKey(item);
    const duplicate = verified.some(
      (existing) =>
        existing.category === item.category &&
        areTitlesNearDuplicate(existing.title, item.title)
    );
    if (!seenKeys.has(key) && !duplicate) {
      seenKeys.add(key);
      verified.push(item);
    }
  }

  // Ensure any explicit exclusions directly present in originalRequest are captured
  for (const ex of exclusions) {
    const alreadyPresent = verified.some(
      (r) =>
        r.category === "exclusions" &&
        areTitlesNearDuplicate(r.title, ex.excludedSubject)
    );
    if (!alreadyPresent) {
      const exactSlice = originalRequest.slice(ex.start, ex.end);
      const id = `exclusion-${verified.length + 1}`;
      verified.push({
        id,
        category: "exclusions",
        title: `No ${ex.excludedSubject}`,
        description: `The client explicitly excluded ${ex.excludedSubject}.`,
        status: "confirmed",
        evidenceQuote: exactSlice,
        evidenceStart: ex.start,
        evidenceEnd: ex.end,
        verificationStatus: "verified",
        explanation: `Explicit exclusion found in source text ("${exactSlice}").`,
      });
    }
  }

  // Ensure vague timeline/design terms mentioned in the request aren't silently skipped
  // when neither confirmed nor unclear timeline/design exists yet.
  const requestVagueTerms = detectVagueQualifiers(originalRequest);
  for (const vague of requestVagueTerms) {
    if (vague.category !== "timeline" && vague.category !== "design") continue;
    const alreadyCovered = verified.some((r) => {
      if (r.category === vague.category) return true;
      const inTitle = r.title.toLowerCase().includes(vague.matchedText.toLowerCase());
      const inQuote = (r.evidenceQuote ?? "")
        .toLowerCase()
        .includes(vague.matchedText.toLowerCase());
      return inTitle || inQuote;
    });
    if (!alreadyCovered) {
      const match = matchEvidenceQuote(
        originalRequest,
        vague.matchedText,
        usedSpans
      );
      if (
        match.matched &&
        match.evidenceStart !== null &&
        match.evidenceEnd !== null
      ) {
        usedSpans.push({ start: match.evidenceStart, end: match.evidenceEnd });
        verified.push({
          id: `vague-${vague.term.toLowerCase().replace(/[^a-z0-9]/g, "")}-${verified.length + 1}`,
          category: vague.category,
          title:
            vague.category === "timeline"
              ? `Timeline preference ("${vague.matchedText}")`
              : `Design preference ("${vague.matchedText}")`,
          description: vague.reason,
          status: "unclear",
          evidenceQuote: match.evidenceQuote,
          evidenceStart: match.evidenceStart,
          evidenceEnd: match.evidenceEnd,
          verificationStatus: "flagged",
          explanation: vague.reason,
        });
      }
    }
  }

  // Deduplicate redundant missing timeline if an unclear timeline is already present
  const hasUnclearOrConfirmedTimeline = verified.some(
    (r) => r.category === "timeline" && r.status !== "missing"
  );
  const filtered = verified.filter(
    (r) => !(r.status === "missing" && r.category === "timeline" && hasUnclearOrConfirmedTimeline)
  );

  // Add context-aware missing project decisions
  const missingAdditions = detectMissingDecisions(projectTypeContext, filtered);

  return {
    requirements: [...filtered, ...missingAdditions],
    warnings,
    rejectedIds,
  };
}
