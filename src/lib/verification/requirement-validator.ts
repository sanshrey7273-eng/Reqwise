import type {
  ClientMessageItem,
  EvidenceReference,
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
      description: `${part.charAt(0).toUpperCase() + part.slice(1)} capability explicitly requested by the client.`,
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
        description: `${part.charAt(0).toUpperCase() + part.slice(1)} capability explicitly requested by the client.`,
        evidenceQuote: quoteMatches[idx]!.evidenceQuote,
      }));
    }
  }

  return [raw];
}

const GENERIC_NON_SUBSTANTIVE_QUOTES = new Set([
  "ok",
  "okay",
  "yes",
  "no",
  "thanks",
  "thank you",
  "hi",
  "hello",
  "please",
  "sure",
  "sounds good",
]);

function hasMinimumSemanticSubstance(
  req: RawModelRequirement,
  quote: string
): boolean {
  const normalizedQuote = quote
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!normalizedQuote) return false;
  if (GENERIC_NON_SUBSTANTIVE_QUOTES.has(normalizedQuote)) {
    return false;
  }

  // Allow short concrete/vague qualifiers if the model mapped a real noun/keyword or timeline/design adjective
  const quoteWords = normalizedQuote.split(" ").filter((w) => w.length >= 2);
  if (quoteWords.length === 0) return false;

  // Guard against completely disjoint topic citations when quote is multi-word sentence fragment
  const claimTokens = new Set(
    `${req.title} ${req.description}`
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length >= 4)
  );
  if (quoteWords.length >= 4 && claimTokens.size >= 3) {
    const hasExactWordOverlap = quoteWords.some((w) => claimTokens.has(w));
    // Also allow common synonyms/numbers/dates/currencies cleanly
    const hasNumericOrDomainToken = /\d|asap|fast|quick|sleek|modern|clean|simple|email|mail|chat|app|web|store|pay|shop|cart|book|auth|login|api/i.test(
      normalizedQuote
    );
    if (!hasExactWordOverlap && !hasNumericOrDomainToken) {
      return false;
    }
  }
  return true;
}

function resolveCandidateSourceMessage(
  raw: RawModelRequirement,
  messages: ClientMessageItem[],
  messageMap: Map<string, ClientMessageItem>
): ClientMessageItem {
  if (raw.evidenceRefs && raw.evidenceRefs.length > 0) {
    const firstValid = raw.evidenceRefs.find((r) => messageMap.has(r.messageId));
    if (firstValid) return messageMap.get(firstValid.messageId)!;
  }
  if (raw.evidenceQuote) {
    for (const msg of messages) {
      if (matchEvidenceQuote(msg.body, raw.evidenceQuote).matched) {
        return msg;
      }
    }
  }
  return messages[0]!;
}

function expandCompoundFeatureForThread(
  raw: RawModelRequirement,
  messages: ClientMessageItem[],
  messageMap: Map<string, ClientMessageItem>
): RawModelRequirement[] {
  const sourceMsg = resolveCandidateSourceMessage(raw, messages, messageMap);
  const expanded = expandCompoundFeatureIfSafe(raw, sourceMsg.body);
  if (!raw.evidenceRefs || raw.evidenceRefs.length === 0) {
    return expanded;
  }
  return expanded.map((part) => ({
    ...part,
    evidenceRefs:
      part.evidenceQuote && part.id !== raw.id
        ? [{ messageId: sourceMsg.id, evidenceQuote: part.evidenceQuote }]
        : part.evidenceRefs,
  }));
}

export interface RequirementValidationOptions {
  messages?: ClientMessageItem[];
  approvedRequirements?: Requirement[];
}

export interface RequirementValidationResult {
  requirements: Requirement[];
  warnings: string[];
  rejectedIds: Set<string>;
}

/**
 * Validates raw model requirements against originalRequest (or an ordered multi-message thread)
 * using deterministic rules:
 * - Verifies exact/Unicode-safe quotes & offsets relative to each declared source message
 * - Rejects unknown messageIds, cross-message mismatches, and fabricated quotes
 * - Supports multiple EvidenceReferences per requirement across messages
 * - Downgrades vague qualifiers or ungrounded tech assumptions to unclear/flagged
 * - Preserves explicit exclusions and ensures excluded items are never confirmed scope
 * - Deduplicates requirements (merging multi-message evidence) and adds missing decisions
 */
export function validateAndVerifyRequirements(
  originalRequest: string,
  projectTypeContext: ProjectTypeContext,
  rawRequirements: RawModelRequirement[],
  options: RequirementValidationOptions = {}
): RequirementValidationResult {
  const verified: Requirement[] = [];
  const warnings: string[] = [];
  const rejectedIds = new Set<string>();
  const seenKeys = new Set<string>();

  const threadMessages: ClientMessageItem[] =
    options.messages && options.messages.length > 0
      ? options.messages
      : [
          {
            id: "msg-1",
            sequenceNumber: 1,
            label: "Original Request",
            sourceType: "original_request",
            body: originalRequest,
          },
        ];
  const isMultiMessageMode = Boolean(
    options.messages && options.messages.length > 0
  );
  const messageMap = new Map(threadMessages.map((m) => [m.id, m]));
  const usedSpansByMessage = new Map<string, TextSpan[]>();
  for (const msg of threadMessages) {
    usedSpansByMessage.set(msg.id, []);
  }
  const combinedSourceText = threadMessages.map((m) => m.body).join("\n");

  const exclusions = threadMessages.flatMap((msg) =>
    detectExplicitExclusions(msg.body).map((ex) => ({
      ...ex,
      message: msg,
    }))
  );
  const expandedInputs: RawModelRequirement[] = rawRequirements.flatMap((raw) =>
    expandCompoundFeatureForThread(raw, threadMessages, messageMap)
  );

  const combinedSourceLower = combinedSourceText.toLowerCase();
  const approvedReqs = options.approvedRequirements ?? [];

  for (const raw of expandedInputs) {
    // Skip re-validating items that merely echo already-approved clarification/human requirements
    // citing answer text outside threadMessages, preventing false "rejected evidence" warnings.
    if (approvedReqs.length > 0 && raw.status !== "missing") {
      const candidateQuote = (
        raw.evidenceQuote ||
        raw.evidenceRefs?.[0]?.evidenceQuote ||
        ""
      )
        .trim()
        .toLowerCase();
      const isEchoedApprovedClarification = approvedReqs.some((approved) => {
        const sameId =
          approved.id === raw.id &&
          (approved.provenanceType === "clarification_answer" ||
            approved.provenanceType === "human_edit");
        const quoteInApprovedOnly =
          candidateQuote.length >= 10 &&
          !combinedSourceLower.includes(candidateQuote) &&
          (`${approved.evidenceQuote ?? ""} ${approved.description}`
            .toLowerCase()
            .includes(candidateQuote));
        const unknownMsgRefOnApproved =
          sameId &&
          Boolean(raw.evidenceRefs?.some((r) => !messageMap.has(r.messageId)));
        return (sameId && (quoteInApprovedOnly || !candidateQuote || unknownMsgRefOnApproved)) || quoteInApprovedOnly;
      });
      if (isEchoedApprovedClarification) {
        continue;
      }
    }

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

    // Confirmed and unclear requirements MUST have verified per-message source evidence.
    const verifiedRefs: EvidenceReference[] = [];
    const candidatePairs: Array<{
      messageId: string | null;
      quote: string;
    }> = [];

    if (raw.evidenceRefs && raw.evidenceRefs.length > 0) {
      for (const ref of raw.evidenceRefs) {
        if (!messageMap.has(ref.messageId)) {
          warnings.push(
            `Rejected evidence reference for "${raw.title}" targeting unknown message "${ref.messageId}".`
          );
          continue;
        }
        candidatePairs.push({
          messageId: ref.messageId,
          quote: ref.evidenceQuote,
        });
      }
      // Also include raw.evidenceQuote if it adds something extra and wasn't purely cross-message forged
      if (
        candidatePairs.length === 0 &&
        raw.evidenceQuote &&
        !raw.evidenceRefs.every((r) => !messageMap.has(r.messageId))
      ) {
        candidatePairs.push({ messageId: null, quote: raw.evidenceQuote });
      }
    } else if (raw.evidenceQuote) {
      candidatePairs.push({ messageId: null, quote: raw.evidenceQuote });
    }

    for (const candidate of candidatePairs) {
      if (candidate.messageId !== null) {
        const targetMsg = messageMap.get(candidate.messageId);
        if (!targetMsg) continue;
        const msgUsedSpans = usedSpansByMessage.get(targetMsg.id) ?? [];
        const m = matchEvidenceQuote(
          targetMsg.body,
          candidate.quote,
          msgUsedSpans
        );
        if (
          m.matched &&
          m.evidenceQuote !== null &&
          m.evidenceStart !== null &&
          m.evidenceEnd !== null
        ) {
          msgUsedSpans.push({ start: m.evidenceStart, end: m.evidenceEnd });
          const alreadyHasSpan = verifiedRefs.some(
            (existing) =>
              existing.messageId === targetMsg.id &&
              existing.evidenceStart === m.evidenceStart &&
              existing.evidenceEnd === m.evidenceEnd
          );
          if (!alreadyHasSpan) {
            verifiedRefs.push({
              messageId: targetMsg.id,
              messageSequence: targetMsg.sequenceNumber,
              messageLabel: targetMsg.label,
              evidenceQuote: m.evidenceQuote,
              evidenceStart: m.evidenceStart,
              evidenceEnd: m.evidenceEnd,
            });
          }
        } else {
          warnings.push(
            `Rejected evidence quote "${candidate.quote}" because it did not match Message ${targetMsg.sequenceNumber} ("${targetMsg.label}").`
          );
        }
      } else {
        // Backward-compatible single-quote lookup: scan messages sequentially until verified match
        for (const msg of threadMessages) {
          const msgUsedSpans = usedSpansByMessage.get(msg.id) ?? [];
          const m = matchEvidenceQuote(
            msg.body,
            candidate.quote,
            msgUsedSpans
          );
          if (
            m.matched &&
            m.evidenceQuote !== null &&
            m.evidenceStart !== null &&
            m.evidenceEnd !== null
          ) {
            msgUsedSpans.push({ start: m.evidenceStart, end: m.evidenceEnd });
            verifiedRefs.push({
              messageId: msg.id,
              messageSequence: msg.sequenceNumber,
              messageLabel: msg.label,
              evidenceQuote: m.evidenceQuote,
              evidenceStart: m.evidenceStart,
              evidenceEnd: m.evidenceEnd,
            });
            break;
          }
        }
      }
    }

    const primaryRef = verifiedRefs[0];
    if (!primaryRef) {
      rejectedIds.add(raw.id);
      warnings.push(
        `Rejected unverified requirement "${raw.title}" because its cited evidence was not found in the supplied client message(s).`
      );
      continue;
    }

    if (!hasMinimumSemanticSubstance(raw, primaryRef.evidenceQuote)) {
      rejectedIds.add(raw.id);
      warnings.push(
        `Rejected weakly supported requirement "${raw.title}" because the cited phrase "${primaryRef.evidenceQuote}" is insufficient to substantiate the claim.`
      );
      continue;
    }

    let status = raw.status;
    let category = raw.category;
    if (category === "design") {
      const designCombined = `${raw.title} ${raw.description} ${primaryRef.evidenceQuote}`;
      if (
        /\b(?:user[\s-]?friendly|usability|intuitive|navigation|accessible|accessibility|keyboard)\b/i.test(
          designCombined
        ) &&
        !/\b(?:modern|clean|professional|minimalist|sleek|colou?r|font|typography|palette|branding|imagery)\b/i.test(
          designCombined
        )
      ) {
        category = "constraints";
      }
    }
    let verificationStatus: Requirement["verificationStatus"] = "verified";
    let explanation = raw.explanation.trim();
    let title = raw.title.trim();
    const cleanedDescription = raw.description
      .trim()
      .replace(
        /\s*\(separated into an atomic requirement from\s+["'“][^"'”]+["'”]\)\.?/gi,
        " capability explicitly requested by the client."
      );

    // Reject purely tautological objectives (e.g. "Consulting company website: A website for a consulting company.")
    if (category === "objective" && status === "confirmed") {
      const lowerSummary = `${title} ${cleanedDescription}`.toLowerCase();
      const hasOutcomeVerb =
        /\b(generate|increase|grow|sell|book|capture|manage|automate|convert|deliver|showcase|attract|streamline|reduce|enquir|inquir|leads?|revenue|credibility|clients?|self[\s-]?service)\b/i.test(
          lowerSummary
        );
      const isGenericProjectRestatement =
        /\b(website|web\s*app|platform|portal|application|store|site)\s+for\s+(?:a|an|our|the)?\s*[a-z0-9\s]{2,40}$/i.test(
          cleanedDescription.replace(/[.]+$/, "").trim()
        );
      if (!hasOutcomeVerb && isGenericProjectRestatement) {
        status = "unclear";
        verificationStatus = "flagged";
        explanation =
          "Objective reiterates the project type without defining a concrete business goal or measurable outcome.";
      }
    }

    // Check explicit exclusion alignment across the conversation
    const matchedExclusion =
      isSubjectExcluded(primaryRef.evidenceQuote, exclusions) ??
      (raw.isExplicitExclusion || category === "exclusions"
        ? undefined
        : isSubjectExcluded(`${title} ${raw.description}`, exclusions));

    if (raw.isExplicitExclusion || category === "exclusions") {
      category = "exclusions";
      status = "confirmed";
    } else if (
      matchedExclusion &&
      /\b(no|without|exclude|don't|do not|skip)\b/i.test(
        primaryRef.evidenceQuote
      )
    ) {
      category = "exclusions";
      status = "confirmed";
      if (!/exclud/i.test(title)) {
        title = `${matchedExclusion.excludedSubject} (explicitly excluded)`;
      }
      explanation = `Explicit exclusion detected in source phrase "${primaryRef.evidenceQuote}".`;
    } else if (matchedExclusion) {
      rejectedIds.add(raw.id);
      warnings.push(
        `Blocked requirement "${raw.title}" because "${matchedExclusion.phrase}" explicitly excludes it.`
      );
      continue;
    }

    // Check ungrounded specifics against all messages in thread
    if (status === "confirmed") {
      const ungroundedToken = hasUngroundedTechClaim(raw, combinedSourceText);
      if (ungroundedToken) {
        status = "unclear";
        verificationStatus = "flagged";
        explanation = `Flagged for review: requirement mentions "${ungroundedToken}", which does not appear in any client message.`;
        warnings.push(
          `Downgraded "${raw.title}" from confirmed to unclear because "${ungroundedToken}" was not present in the client messages.`
        );
      }
    }

    // Check vague/subjective qualifiers
    if (status === "confirmed" && category !== "exclusions") {
      const vagueMatches = detectVagueQualifiers(
        `${primaryRef.evidenceQuote} ${title}`,
        category
      );
      const quoteVague = detectVagueQualifiers(primaryRef.evidenceQuote, category);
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

    const msg1Id = threadMessages[0]!.id;
    const isFollowUpPrimary = primaryRef.messageId !== msg1Id;

    const item: Requirement = {
      id: raw.id,
      category,
      title,
      description: cleanedDescription,
      status,
      evidenceQuote: primaryRef.evidenceQuote,
      evidenceStart: primaryRef.evidenceStart,
      evidenceEnd: primaryRef.evidenceEnd,
      verificationStatus,
      explanation,
      ...(isMultiMessageMode
        ? {
            provenanceType: isFollowUpPrimary
              ? ("client_message" as const)
              : ("original_request" as const),
            sourceMessageId: primaryRef.messageId,
            evidenceReferences: verifiedRefs,
          }
        : {}),
    };

    const key = normalizeDedupKey(item);
    const existingDuplicate = verified.find(
      (existing) =>
        normalizeDedupKey(existing) === key ||
        (existing.category === item.category &&
          areTitlesNearDuplicate(existing.title, item.title))
    );
    if (!existingDuplicate && !seenKeys.has(key)) {
      seenKeys.add(key);
      verified.push(item);
    } else if (
      existingDuplicate &&
      isMultiMessageMode &&
      item.evidenceReferences &&
      item.evidenceReferences.length > 0
    ) {
      const merged = [...(existingDuplicate.evidenceReferences ?? [])];
      for (const nextRef of item.evidenceReferences) {
        const hasRef = merged.some(
          (r) =>
            r.messageId === nextRef.messageId &&
            r.evidenceStart === nextRef.evidenceStart &&
            r.evidenceEnd === nextRef.evidenceEnd
        );
        if (!hasRef) merged.push(nextRef);
      }
      existingDuplicate.evidenceReferences = merged;
    }
  }

  // Ensure any explicit exclusions directly present in any message are captured
  for (const ex of exclusions) {
    const alreadyPresent = verified.some(
      (r) =>
        r.category === "exclusions" &&
        areTitlesNearDuplicate(r.title, ex.excludedSubject)
    );
    if (!alreadyPresent) {
      const exactSlice = ex.message.body.slice(ex.start, ex.end);
      const id = `exclusion-${verified.length + 1}`;
      const isFollowUpEx = ex.message.id !== threadMessages[0]!.id;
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
        ...(isMultiMessageMode
          ? {
              provenanceType: isFollowUpEx
                ? ("client_message" as const)
                : ("original_request" as const),
              sourceMessageId: ex.message.id,
              evidenceReferences: [
                {
                  messageId: ex.message.id,
                  messageSequence: ex.message.sequenceNumber,
                  messageLabel: ex.message.label,
                  evidenceQuote: exactSlice,
                  evidenceStart: ex.start,
                  evidenceEnd: ex.end,
                },
              ],
            }
          : {}),
      });
    }
  }

    // Ensure vague timeline/design/usability terms mentioned across messages aren't silently skipped
  const requestVagueTerms = threadMessages.flatMap((msg) =>
    detectVagueQualifiers(msg.body).map((vague) => ({ ...vague, message: msg }))
  );
  for (const vague of requestVagueTerms) {
    if (
      vague.category !== "timeline" &&
      vague.category !== "design" &&
      vague.term !== "user-friendly"
    ) {
      continue;
    }
    const alreadyCovered = verified.some((r) => {
      if (vague.term === "user-friendly") {
        const lowerTitleDesc = `${r.title} ${r.description}`.toLowerCase();
        const isPureUsability =
          (lowerTitleDesc.includes("user-friendly") ||
            lowerTitleDesc.includes("usability")) &&
          !/\b(modern|clean|professional|sleek)\b/i.test(lowerTitleDesc);
        return isPureUsability;
      }
      if (r.category === vague.category) return true;
      const inTitle = r.title.toLowerCase().includes(vague.matchedText.toLowerCase());
      const inQuote = (r.evidenceQuote ?? "")
        .toLowerCase()
        .includes(vague.matchedText.toLowerCase());
      return inTitle || inQuote;
    });
    if (!alreadyCovered) {
      const msgSpans = usedSpansByMessage.get(vague.message.id) ?? [];
      const match = matchEvidenceQuote(
        vague.message.body,
        vague.matchedText,
        msgSpans
      );
      if (
        match.matched &&
        match.evidenceQuote !== null &&
        match.evidenceStart !== null &&
        match.evidenceEnd !== null
      ) {
        msgSpans.push({ start: match.evidenceStart, end: match.evidenceEnd });
        const isFollowUpVague = vague.message.id !== threadMessages[0]!.id;
        verified.push({
          id: `vague-${vague.term.toLowerCase().replace(/[^a-z0-9]/g, "")}-${verified.length + 1}`,
          category: vague.category,
          title:
            vague.category === "timeline"
              ? `Timeline preference ("${vague.matchedText}")`
              : vague.term === "user-friendly"
                ? `Usability expectation ("${vague.matchedText}")`
                : `Design preference ("${vague.matchedText}")`,
          description: vague.reason,
          status: "unclear",
          evidenceQuote: match.evidenceQuote,
          evidenceStart: match.evidenceStart,
          evidenceEnd: match.evidenceEnd,
          verificationStatus: "flagged",
          explanation: vague.reason,
          ...(isMultiMessageMode
            ? {
                provenanceType: isFollowUpVague
                  ? ("client_message" as const)
                  : ("original_request" as const),
                sourceMessageId: vague.message.id,
                evidenceReferences: [
                  {
                    messageId: vague.message.id,
                    messageSequence: vague.message.sequenceNumber,
                    messageLabel: vague.message.label,
                    evidenceQuote: match.evidenceQuote,
                    evidenceStart: match.evidenceStart,
                    evidenceEnd: match.evidenceEnd,
                  },
                ],
              }
            : {}),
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
