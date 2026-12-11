import { describe, expect, it } from "vitest";
import {
  matchEvidenceQuote,
  type TextSpan,
} from "@/lib/verification/evidence-matcher";

describe("evidence-matcher", () => {
  it("matches exact substrings with accurate UTF-16 character offsets", () => {
    const original =
      "Build a modern website for my clothing business with login. No payment gateway. Need it ASAP.";
    const res = matchEvidenceQuote(original, "with login");
    expect(res.matched).toBe(true);
    expect(res.matchType).toBe("exact");
    expect(res.evidenceQuote).toBe("with login");
    expect(res.evidenceStart).toBe(48);
    expect(res.evidenceEnd).toBe(58);
    expect(original.slice(res.evidenceStart!, res.evidenceEnd!)).toBe(
      "with login"
    );
  });

  it("preserves original casing when model quote differs in case", () => {
    const original = "Need a Client Portal and Admin Dashboard ASAP.";
    const res = matchEvidenceQuote(original, "client portal");
    expect(res.matched).toBe(true);
    expect(res.matchType).toBe("normalized");
    expect(res.evidenceQuote).toBe("Client Portal");
    expect(original.slice(res.evidenceStart!, res.evidenceEnd!)).toBe(
      "Client Portal"
    );
  });

  it("assigns distinct sequential offsets for repeated source phrases", () => {
    const original = "Need login for customers and login for staff.";
    const used: TextSpan[] = [];

    const first = matchEvidenceQuote(original, "login", used);
    expect(first.matched).toBe(true);
    expect(first.evidenceStart).toBe(5);
    expect(first.evidenceEnd).toBe(10);
    used.push({ start: first.evidenceStart!, end: first.evidenceEnd! });

    const second = matchEvidenceQuote(original, "login", used);
    expect(second.matched).toBe(true);
    expect(second.evidenceStart).toBe(29);
    expect(second.evidenceEnd).toBe(34);
    expect(original.slice(second.evidenceStart!, second.evidenceEnd!)).toBe(
      "login"
    );
  });

  it("handles Unicode emojis, curly quotes, and case-folding expansion safely", () => {
    const original = "🚀 Build an İstanbul café site with “modern” look and login.";
    const res = matchEvidenceQuote(original, "i̇stanbul café site");
    expect(res.matched).toBe(true);
    expect(res.evidenceQuote).toBe("İstanbul café site");
    expect(original.slice(res.evidenceStart!, res.evidenceEnd!)).toBe(
      "İstanbul café site"
    );

    const curly = matchEvidenceQuote(original, '"modern" look');
    expect(curly.matched).toBe(true);
    expect(curly.evidenceQuote).toBe("“modern” look");
    expect(original.slice(curly.evidenceStart!, curly.evidenceEnd!)).toBe(
      "“modern” look"
    );
  });

  it("rejects fabricated quotations and does not invent replacement text", () => {
    const original = "Build a simple portfolio website.";
    const res = matchEvidenceQuote(original, "Stripe payment integration");
    expect(res.matched).toBe(false);
    expect(res.evidenceQuote).toBeNull();
    expect(res.evidenceStart).toBeNull();
    expect(res.evidenceEnd).toBeNull();
  });
});
