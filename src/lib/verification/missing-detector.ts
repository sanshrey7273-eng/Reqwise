import type { ProjectTypeContext, Requirement } from "@/types/analysis";

interface MissingRule {
  idSuffix: string;
  category: Requirement["category"];
  title: string;
  description: string;
  explanation: string;
  appliesTo: (ctx: ProjectTypeContext, reqs: Requirement[]) => boolean;
  isCoveredBy: (reqs: Requirement[]) => boolean;
}

function hasAnyCategory(
  reqs: Requirement[],
  categories: Requirement["category"][]
): boolean {
  return reqs.some((r) => categories.includes(r.category));
}

function hasTopicMatch(reqs: Requirement[], pattern: RegExp): boolean {
  return reqs.some(
    (r) =>
      pattern.test(r.title) ||
      pattern.test(r.description) ||
      (r.evidenceQuote ? pattern.test(r.evidenceQuote) : false)
  );
}

const MISSING_RULES: MissingRule[] = [
  {
    idSuffix: "missing-pages",
    category: "pages",
    title: "Required pages or screens",
    description:
      "The exact list of pages, views, or screens to include in the release is not specified.",
    explanation:
      "Missing project decision: no specific page or screen inventory was provided.",
    appliesTo: (ctx) =>
      ctx === "website" ||
      ctx === "web_app" ||
      ctx === "ecommerce" ||
      ctx === "portfolio" ||
      ctx === "mobile_app",
    isCoveredBy: (reqs) =>
      hasAnyCategory(reqs, ["pages"]) ||
      hasTopicMatch(reqs, /\b(pages?|screens?|views?|routes?)\b/i),
  },
  // E-commerce specific domain considerations
  {
    idSuffix: "missing-product-variations",
    category: "scope",
    title: "Product variations and options",
    description:
      "Whether catalog items have size, weight, flavour, grind, or other selectable variations is not stated.",
    explanation:
      "E-commerce scope consideration: product options directly affect catalog setup and cart behaviour.",
    appliesTo: (ctx, reqs) =>
      ctx === "ecommerce" &&
      hasTopicMatch(reqs, /\b(store|shop|catalog(ue)?|products?|merch)\b/i),
    isCoveredBy: (reqs) =>
      hasTopicMatch(
        reqs,
        /\b(variants?|variations?|sizes?|weights?|grind|options?|attributes?|sku)\b/i
      ),
  },
  {
    idSuffix: "missing-shipping-fulfilment",
    category: "scope",
    title: "Shipping, delivery, or pickup options",
    description:
      "How physical orders will be fulfilled (shipping carriers, delivery regions, or local pickup) is unspecified.",
    explanation:
      "E-commerce fulfilment decision: clarifies whether customers receive orders via shipping, pickup, or both.",
    appliesTo: (ctx, reqs) =>
      ctx === "ecommerce" &&
      hasTopicMatch(reqs, /\b(store|shop|cart|checkout|orders?)\b/i),
    isCoveredBy: (reqs) =>
      hasTopicMatch(
        reqs,
        /\b(shipping|delivery|pickup|fulfilment|fulfillment|carrier|postage|courier|digital\s+only)\b/i
      ),
  },
  {
    idSuffix: "missing-inventory-tracking",
    category: "features",
    title: "Optional inventory management needs",
    description:
      "It is unclear whether automated stock level tracking or low-inventory alerts are needed for products.",
    explanation:
      "Optional e-commerce consideration: clarify whether stock tracking is required rather than assuming it.",
    appliesTo: (ctx, reqs) =>
      ctx === "ecommerce" &&
      hasTopicMatch(reqs, /\b(store|shop|catalog(ue)?|products?)\b/i),
    isCoveredBy: (reqs) =>
      hasTopicMatch(
        reqs,
        /\b(inventory|stock\s+level|stock\s+tracking|out\s+of\s+stock|warehouse)\b/i
      ),
  },
  {
    idSuffix: "missing-tax-refund-policies",
    category: "constraints",
    title: "Tax handling and refund policy",
    description:
      "Sales tax calculation requirements and return/refund rules for customer orders are omitted.",
    explanation:
      "E-commerce policy consideration: needed before configuring checkout and post-purchase flows.",
    appliesTo: (ctx, reqs) =>
      ctx === "ecommerce" &&
      hasTopicMatch(reqs, /\b(checkout|stripe|razorpay|paypal|payment|orders?)\b/i) &&
      !hasTopicMatch(reqs, /\bno\s+payment\b/i),
    isCoveredBy: (reqs) =>
      hasTopicMatch(
        reqs,
        /\b(tax|vat|gst|refund|returns?|return\s+policy|cancellation)\b/i
      ),
  },
  // Mobile application specific considerations
  {
    idSuffix: "missing-mobile-platforms",
    category: "constraints",
    title: "Target mobile platforms",
    description:
      "The request does not specify whether the mobile app must support iOS, Android, or both platforms.",
    explanation:
      "Mobile platform decision: platform choice materially determines build scope and cost.",
    appliesTo: (ctx) => ctx === "mobile_app",
    isCoveredBy: (reqs) =>
      hasTopicMatch(
        reqs,
        /\b(ios|android|cross[\s-]?platform|iphone|ipad|app\s+store|play\s+store|flutter|react\s+native)\b/i
      ),
  },
  {
    idSuffix: "missing-mobile-notifications",
    category: "features",
    title: "Optional push notifications or reminders",
    description:
      "The request does not clarify whether users need push notifications, SMS, or email reminders.",
    explanation:
      "Optional mobile consideration: clarify whether alerts or reminders are expected.",
    appliesTo: (ctx, reqs) =>
      ctx === "mobile_app" &&
      hasTopicMatch(reqs, /\b(booking|appointment|schedule|tracking|tracker|class)\b/i),
    isCoveredBy: (reqs) =>
      hasTopicMatch(
        reqs,
        /\b(notification|push|reminder|alert|sms|email\s+confirm)\b/i
      ),
  },
  {
    idSuffix: "missing-timeline",
    category: "timeline",
    title: "Exact delivery deadline",
    description:
      "No target launch date, milestone schedule, or concrete timeframe was provided.",
    explanation:
      "Missing project decision: neither a concrete deadline nor a timeline qualifier was mentioned.",
    appliesTo: () => true,
    // Crucial: if an unclear timeline (like "ASAP", "quickly", or "next month") already exists, do NOT emit a duplicate missing deadline.
    isCoveredBy: (reqs) =>
      hasAnyCategory(reqs, ["timeline"]) ||
      hasTopicMatch(
        reqs,
        /\b(deadline|timeline|launch\s+date|schedule|delivery\s+date|timeframe|asap|quickly|next\s+month|next\s+week|this\s+month)\b/i
      ),
  },
  {
    idSuffix: "missing-content-ownership",
    category: "content_ownership",
    title: "Content and asset ownership",
    description:
      "The request does not state who will provide copy, images, product data, or branding assets.",
    explanation:
      "Missing project decision: content, media, and product asset ownership was omitted.",
    appliesTo: (ctx) => ctx !== "api_backend",
    isCoveredBy: (reqs) =>
      hasAnyCategory(reqs, ["content_ownership"]) ||
      hasTopicMatch(
        reqs,
        /\b(content|copy|images?|photos?|branding|assets?|logo|catalog(ue)?\s+data|product\s+data)\b/i
      ),
  },
  {
    idSuffix: "missing-responsibilities",
    category: "responsibilities",
    title: "Delivery and hosting responsibilities",
    description:
      "Responsibilities for domain, hosting/deployment, testing, and post-launch maintenance are unspecified.",
    explanation:
      "Missing project decision: team and client responsibilities were not defined.",
    appliesTo: () => true,
    isCoveredBy: (reqs) =>
      hasAnyCategory(reqs, ["responsibilities"]) ||
      hasTopicMatch(
        reqs,
        /\b(responsibilit|hosting|deploy|maintenance|ownership|client\s+provides)\b/i
      ),
  },
  {
    idSuffix: "missing-acceptance",
    category: "acceptance_criteria",
    title: "Acceptance criteria / definition of done",
    description:
      "No measurable criteria or sign-off conditions are specified to define project completion.",
    explanation:
      "Missing project decision: acceptance criteria and sign-off expectations are absent.",
    appliesTo: () => true,
    isCoveredBy: (reqs) =>
      hasAnyCategory(reqs, ["acceptance_criteria"]) ||
      hasTopicMatch(
        reqs,
        /\b(acceptance|definition\s+of\s+done|sign[\s-]?off|qa\s+criteria)\b/i
      ),
  },
];

/**
 * Ensures relevant context-aware missing decisions are surfaced without duplicating
 * existing confirmed, unclear (e.g., ASAP or relative timelines), or missing requirements.
 */
export function detectMissingDecisions(
  projectTypeContext: ProjectTypeContext,
  existingRequirements: Requirement[]
): Requirement[] {
  const additions: Requirement[] = [];
  const usedIds = new Set(existingRequirements.map((r) => r.id));

  for (const rule of MISSING_RULES) {
    const combined = [...existingRequirements, ...additions];
    if (!rule.appliesTo(projectTypeContext, combined)) continue;
    if (rule.isCoveredBy(combined)) continue;

    let id = rule.idSuffix;
    let counter = 2;
    while (usedIds.has(id)) {
      id = `${rule.idSuffix}-${counter}`;
      counter += 1;
    }
    usedIds.add(id);

    additions.push({
      id,
      category: rule.category,
      title: rule.title,
      description: rule.description,
      status: "missing",
      evidenceQuote: null,
      evidenceStart: null,
      evidenceEnd: null,
      verificationStatus: "not_applicable",
      explanation: rule.explanation,
    });
  }

  return additions;
}
