import { describe, expect, it } from "vitest";
import { detectRequirementContradictions } from "@/lib/verification/contradiction-detector";
import { CONTRADICTION_BENCHMARK_30 } from "../fixtures/contradiction-benchmark-dataset";

describe("Phase 13.6 — 30-Case Contradiction Detection Evaluation Benchmark", () => {
  it("achieves high precision, recall, F1, evidence integrity, and zero duplicate conflicts across all 30 scenarios", () => {
    let detTP = 0;
    let detFP = 0;
    let detFN = 0;
    let detTN = 0;

    let hybTP = 0;
    let hybFP = 0;
    let hybFN = 0;
    let hybTN = 0;

    let totalEvidenceChecks = 0;
    let exactEvidenceMatches = 0;
    let duplicateKeyCount = 0;

    for (const scenario of CONTRADICTION_BENCHMARK_30) {
      // 1. Pure Deterministic Evaluation (no AI semantic candidates)
      const detOut = detectRequirementContradictions({
        messages: scenario.messages,
        requirements: scenario.approvedRequirements ?? [],
      });
      const detHas = detOut.contradictions.length > 0;
      if (scenario.expectConflictPresent && detHas) detTP += 1;
      else if (!scenario.expectConflictPresent && detHas) detFP += 1;
      else if (scenario.expectConflictPresent && !detHas) detFN += 1;
      else detTN += 1;

      // 2. Hybrid Evaluation (deterministic rules + validated semantic AI candidates)
      const hybOut = detectRequirementContradictions({
        messages: scenario.messages,
        requirements: scenario.approvedRequirements ?? [],
        rawCandidates: scenario.mockedAiCandidates,
      });
      const hybHas = hybOut.contradictions.length > 0;
      if (scenario.expectConflictPresent && hybHas) hybTP += 1;
      else if (!scenario.expectConflictPresent && hybHas) hybFP += 1;
      else if (scenario.expectConflictPresent && !hybHas) hybFN += 1;
      else hybTN += 1;

      // Verify category/subtype coverage on expected conflicts
      for (const expectedSub of scenario.expectedSubtypes) {
        expect(
          hybOut.contradictions.some((c) => c.subtype === expectedSub),
          `Scenario ${scenario.id} (${scenario.label}) missing expected subtype ${expectedSub}`
        ).toBe(true);
      }

      if (scenario.expectConflictPresent) {
        expect(
          hybOut.contradictions.length,
          `Scenario ${scenario.id} (${scenario.label}) expected >= ${scenario.expectedCount} conflicts`
        ).toBeGreaterThanOrEqual(scenario.expectedCount);
      } else {
        expect(
          hybOut.contradictions,
          `Scenario ${scenario.id} (${scenario.label}) produced unexpected false-positive conflict: ${hybOut.contradictions.map((c) => c.title).join("; ")}`
        ).toHaveLength(0);
      }

      // Check dedupe keys uniqueness & exact UTF-16 evidence integrity
      const keys = new Set<string>();
      const msgMap = new Map(scenario.messages.map((m) => [m.id, m.body]));
      for (const c of hybOut.contradictions) {
        if (keys.has(c.dedupeKey)) duplicateKeyCount += 1;
        keys.add(c.dedupeKey);

        for (const ev of c.evidence) {
          if (ev.sourceType !== "client_message") continue;
          totalEvidenceChecks += 1;
          const body = ev.messageId ? msgMap.get(ev.messageId) : undefined;
          if (
            body &&
            typeof ev.evidenceStart === "number" &&
            typeof ev.evidenceEnd === "number" &&
            body.slice(ev.evidenceStart, ev.evidenceEnd) === ev.evidenceQuote
          ) {
            exactEvidenceMatches += 1;
          }
        }
      }
    }

    const detPrecision = detTP / Math.max(1, detTP + detFP);
    const detRecall = detTP / Math.max(1, detTP + detFN);
    const detF1 =
      (2 * detPrecision * detRecall) / Math.max(1e-9, detPrecision + detRecall);

    const hybPrecision = hybTP / Math.max(1, hybTP + hybFP);
    const hybRecall = hybTP / Math.max(1, hybTP + hybFN);
    const hybF1 =
      (2 * hybPrecision * hybRecall) / Math.max(1e-9, hybPrecision + hybRecall);
    const evidenceAccuracy =
      totalEvidenceChecks > 0 ? exactEvidenceMatches / totalEvidenceChecks : 1;

    console.log(
      JSON.stringify(
        {
          totalScenarios: CONTRADICTION_BENCHMARK_30.length,
          deterministic: {
            TP: detTP,
            FP: detFP,
            FN: detFN,
            TN: detTN,
            precision: Number(detPrecision.toFixed(4)),
            recall: Number(detRecall.toFixed(4)),
            f1: Number(detF1.toFixed(4)),
          },
          hybridWithMockedSemantic: {
            TP: hybTP,
            FP: hybFP,
            FN: hybFN,
            TN: hybTN,
            precision: Number(hybPrecision.toFixed(4)),
            recall: Number(hybRecall.toFixed(4)),
            f1: Number(hybF1.toFixed(4)),
          },
          evidenceAccuracy: Number(evidenceAccuracy.toFixed(4)),
          totalEvidenceChecks,
          exactEvidenceMatches,
          duplicateKeyCount,
        },
        null,
        2
      )
    );

    const expectedPos = CONTRADICTION_BENCHMARK_30.filter(
      (s) => s.expectConflictPresent
    ).length;
    const expectedNeg = CONTRADICTION_BENCHMARK_30.length - expectedPos;

    expect(detFP).toBe(0);
    expect(detPrecision).toBe(1);
    expect(detRecall).toBeGreaterThanOrEqual(0.9);
    expect(hybTP).toBe(expectedPos);
    expect(hybFP).toBe(0);
    expect(hybFN).toBe(0);
    expect(hybTN).toBe(expectedNeg);
    expect(hybF1).toBe(1);
    expect(evidenceAccuracy).toBe(1);
    expect(duplicateKeyCount).toBe(0);
  });
});
