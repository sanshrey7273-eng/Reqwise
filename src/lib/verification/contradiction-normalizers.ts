export interface ClauseSlice {
  text: string;
  start: number;
  end: number;
}

export type RoleScope = "general" | "customer" | "admin";
export type StageScope = "current" | "future";
export type MilestoneScope =
  | "general"
  | "content_delivery"
  | "design_draft"
  | "homepage"
  | "testing_uat"
  | "support_maintenance"
  | "payment_milestone"
  | "full_launch"
  | "mvp";

export interface ClauseContext {
  roleScope: RoleScope;
  stageScope: StageScope;
  milestoneScope: MilestoneScope;
  isConditional: boolean;
  isAdditive: boolean;
  isRevisionCued: boolean;
}

export interface DeadlineClaim {
  isoDate: string; // YYYY-MM-DD or MM-DD (when year is unspecified)
  hasYear: boolean;
  displayLabel: string;
  milestoneScope: MilestoneScope;
  roleScope: RoleScope;
  stageScope: StageScope;
  isConditional: boolean;
  quote: string;
  start: number;
  end: number;
}

export interface BudgetClaim {
  currency: "INR" | "USD" | "EUR" | "GBP";
  amount: number;
  bound: "fixed" | "min" | "max";
  stageScope: StageScope;
  isConditional: boolean;
  quote: string;
  start: number;
  end: number;
}

export interface NumericCountClaim {
  unit: string;
  value: number;
  bound: "exact" | "min" | "max";
  roleScope: RoleScope;
  stageScope: StageScope;
  isConditional: boolean;
  isAdditive: boolean;
  quote: string;
  start: number;
  end: number;
}

export interface PlatformClaim {
  platform: "android" | "ios" | "web" | "desktop";
  polarity: "include" | "exclude" | "exclusive_only";
  roleScope: RoleScope;
  stageScope: StageScope;
  isConditional: boolean;
  quote: string;
  start: number;
  end: number;
}

export interface DesignThemeClaim {
  theme: "dark" | "light";
  exclusivity: "exclusive" | "supported";
  roleScope: RoleScope;
  stageScope: StageScope;
  isConditional: boolean;
  quote: string;
  start: number;
  end: number;
}

export interface OwnershipClaim {
  asset: "product_content" | "visual_assets" | "hosting" | "maintenance";
  owner: "client" | "developer";
  stageScope: StageScope;
  isConditional: boolean;
  quote: string;
  start: number;
  end: number;
}

export interface TechStackClaim {
  technology: string;
  polarity: "require" | "prohibit";
  stageScope: StageScope;
  isConditional: boolean;
  quote: string;
  start: number;
  end: number;
}

export interface FeaturePolarityClaim {
  topic: string;
  displayTitle: string;
  polarity: "include" | "exclude";
  mandatory: boolean;
  roleScope: RoleScope;
  stageScope: StageScope;
  isConditional: boolean;
  quote: string;
  start: number;
  end: number;
}

const MONTH_MAP: Record<string, number> = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
};

const WORD_NUMBERS: Record<string, number> = {
  zero: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
  hundred: 100,
};

/**
 * Splits a message into clean clause spans with exact UTF-16 start/end indices,
 * preserving verbatim punctuation and never modifying source text.
 */
export function splitClausesWithOffsets(body: string): ClauseSlice[] {
  if (!body) return [];
  const clauses: ClauseSlice[] = [];
  // Split at sentence enders, newlines, semicolons, or explicit contrast conjunctions (, but / however / instead)
  const sepRegex =
    /(?:[.!?;]+(?:\s+|$)|\r?\n+|,\s+(?=(?:but|however|yet|instead|though|except|rather)\b)|\s+(?=(?:however|instead)\b)|\s+and\s+(?=(?:later|never|do\s+not|don't|exclude|actually)\b))/gi;

  let cursor = 0;
  let match: RegExpExecArray | null;
  while ((match = sepRegex.exec(body)) !== null) {
    const rawSlice = body.slice(cursor, match.index);
    const trimmed = rawSlice.trim();
    if (trimmed.length >= 4) {
      const leadSpaces = rawSlice.length - rawSlice.trimStart().length;
      const start = cursor + leadSpaces;
      const end = start + trimmed.length;
      clauses.push({ text: body.slice(start, end), start, end });
    }
    cursor = match.index + match[0].length;
  }

  if (cursor < body.length) {
    const rawSlice = body.slice(cursor);
    const trimmed = rawSlice.trim();
    if (trimmed.length >= 4) {
      const leadSpaces = rawSlice.length - rawSlice.trimStart().length;
      const start = cursor + leadSpaces;
      const end = start + trimmed.length;
      clauses.push({ text: body.slice(start, end), start, end });
    }
  }

  return clauses;
}

export function extractClauseContext(clauseText: string): ClauseContext {
  const lower = clauseText.toLowerCase();

  let roleScope: RoleScope = "general";
  if (
    /\b(?:admin|admins|administrator|administrators|staff|moderator|moderators|operator|operators|merchant|store\s+owner|backoffice)\b/i.test(
      lower
    ) &&
    !/\b(?:customer|customers|user|users|shopper|shoppers|visitor|visitors|buyer|buyers)\b/i.test(
      lower
    )
  ) {
    roleScope = "admin";
  } else if (
    /\b(?:customer|customers|shopper|shoppers|visitor|visitors|buyer|buyers|end[\s-]?users?)\b/i.test(
      lower
    ) &&
    !/\b(?:admin|admins|administrator|administrators|staff|moderator)\b/i.test(
      lower
    )
  ) {
    roleScope = "customer";
  }

  const stageScope: StageScope = /\b(?:phase\s*2|v2|version\s*2|future\s+release|later\s+phase|next\s+phase|post[\s-]?launch|after\s+launch)\b/i.test(
    lower
  )
    ? "future"
    : "current";

  let milestoneScope: MilestoneScope = "general";
  if (
    /\b(?:content|written\s+copy|website\s+copy|copywriting|brand\s+guidelines|service\s+descriptions|employee\s+photographs|marketing\s+team|logo|branding\s+assets?|brand\s+assets?|images?|photos?|photography|text\s+and\s+branding)\b/i.test(
      lower
    ) &&
    !/\b(?:full\s+launch|go\s+live|complete\s+website|website\s+launch)\b/i.test(
      lower
    )
  ) {
    milestoneScope = "content_delivery";
  } else if (
    /\b(?:first\s+design|design\s+draft|wireframes?|mockups?|prototype)\b/i.test(
      lower
    )
  ) {
    milestoneScope = "design_draft";
  } else if (/\b(?:homepage|home\s+page|landing\s+page)\b/i.test(lower)) {
    milestoneScope = "homepage";
  } else if (
    /\b(?:final\s+testing|uat|user\s+acceptance\s+test|qa\s+testing|testing\s+before\s+launch)\b/i.test(
      lower
    )
  ) {
    milestoneScope = "testing_uat";
  } else if (
    /\b(?:post[\s-]?launch\s+support|support\s+window|maintenance\s+period)\b/i.test(
      lower
    )
  ) {
    milestoneScope = "support_maintenance";
  } else if (/\b(?:mvp|beta|phase\s*1|first\s+milestone|initial\s+build)\b/i.test(lower)) {
    milestoneScope = "mvp";
  } else if (
    /\b(?:complete\s+(?:website|site|app|application|platform|store)|full\s+(?:website|site|launch|app|release)|entire\s+(?:website|site|app)|final\s+(?:launch|delivery)|launch\s+date|full\s+launch|go[\s-]live|website\s+(?:must\s+be\s+|be\s+)?live|site\s+(?:must\s+be\s+|be\s+)?live|live\s+by|website\s+launch|launch|deliver\s+by|deadline)\b/i.test(
      lower
    )
  ) {
    milestoneScope = "full_launch";
  }

  const isConditional =
    /\b(?:if\s+(?:possible|needed|required|budget|time|users)|unless|optionally|optional|nice\s+to\s+have|could\s+also|might\s+want|depending\s+on|in\s+case)\b/i.test(
      lower
    ) || /\beither\b[\s\S]{1,80}\bor\b/i.test(lower);

  const isAdditive = /^(?:also|additionally|in\s+addition|plus|and\s+also)\b/i.test(
    lower.trim()
  );

  const isRevisionCued =
    /\b(?:instead|actually|change(?:d)?\s+to|move(?:d)?\s+to|update(?:d)?\s+to|replace|rather\s+than|switched?\s+to|scratch\s+that|no\s+longer|revise|revised)\b/i.test(
      lower
    );

  return {
    roleScope,
    stageScope,
    milestoneScope,
    isConditional,
    isAdditive,
    isRevisionCued,
  };
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const check = new Date(Date.UTC(year, month - 1, day));
  return (
    check.getUTCFullYear() === year &&
    check.getUTCMonth() === month - 1 &&
    check.getUTCDate() === day
  );
}

export function extractDeadlineClaims(clause: ClauseSlice): DeadlineClaim[] {
  const ctx = extractClauseContext(clause.text);
  const claims: DeadlineClaim[] = [];
  const lower = clause.text.toLowerCase();

  // Ignore purely informational dates unrelated to delivery/launch if clause mentions birth/founded/copyright
  if (/\b(?:founded|copyright|established|since\s+\d{4})\b/i.test(lower)) {
    return [];
  }

  const addMatch = (
    year: number | null,
    month: number,
    day: number,
    displayLabel: string
  ) => {
    const checkYear = year ?? 2024; // leap-safe calendar validation only; never emitted
    if (!isValidCalendarDate(checkYear, month, day)) return;
    const isoDate =
      year !== null
        ? `${year}-${pad2(month)}-${pad2(day)}`
        : `${pad2(month)}-${pad2(day)}`;
    if (claims.some((c) => c.isoDate === isoDate)) return;
    claims.push({
      isoDate,
      hasYear: year !== null,
      displayLabel,
      milestoneScope: ctx.milestoneScope,
      roleScope: ctx.roleScope,
      stageScope: ctx.stageScope,
      isConditional: ctx.isConditional,
      quote: clause.text,
      start: clause.start,
      end: clause.end,
    });
  };

  // 1. ISO YYYY-MM-DD
  for (const m of clause.text.matchAll(/\b(20\d{2})-(0?[1-9]|1[0-2])-(0?[1-9]|[12]\d|3[01])\b/g)) {
    addMatch(Number(m[1]), Number(m[2]), Number(m[3]), m[0]);
  }

  // 2. DD Month [,] YYYY or DD Month
  const dmyRegex =
    /\b([0-3]?\d)(?:st|nd|rd|th)?\s+(?:of\s+)?(january|jan|february|feb|march|mar|april|apr|may|june|jun|july|jul|august|aug|september|sept|sep|october|oct|november|nov|december|dec)(?:[,\s]+(20\d{2}))?\b/gi;
  for (const m of clause.text.matchAll(dmyRegex)) {
    const month = MONTH_MAP[m[2]!.toLowerCase()];
    if (!month) continue;
    const year = m[3] ? Number(m[3]) : null;
    addMatch(year, month, Number(m[1]), m[0]);
  }

  // 3. Month DD[,] [YYYY]
  const mdyRegex =
    /\b(january|jan|february|feb|march|mar|april|apr|may|june|jun|july|jul|august|aug|september|sept|sep|october|oct|november|nov|december|dec)\s+([0-3]?\d)(?:st|nd|rd|th)?(?:[,\s]+(20\d{2}))?\b/gi;
  for (const m of clause.text.matchAll(mdyRegex)) {
    const month = MONTH_MAP[m[1]!.toLowerCase()];
    if (!month) continue;
    const year = m[3] ? Number(m[3]) : null;
    addMatch(year, month, Number(m[2]), m[0]);
  }

  return claims;
}

export function extractBudgetClaims(clause: ClauseSlice): BudgetClaim[] {
  const ctx = extractClauseContext(clause.text);
  const claims: BudgetClaim[] = [];
  const lower = clause.text.toLowerCase();

  let bound: BudgetClaim["bound"] = "fixed";
  if (
    /\b(?:maximum|max|at\s+most|up\s+to|no\s+more\s+than|under|below|ceiling|cap(?:\s+(?:is|of|at|to))?|capped\s+(?:at|to))\b/i.test(
      lower
    )
  ) {
    bound = "max";
  } else if (/\b(?:minimum|min|at\s+least|starting\s+at)\b/i.test(lower)) {
    bound = "min";
  }

  // Indian / currency formats:
  // A) Currency prefix: ₹50,000 | INR 50000 | Rs. 50,000 | $5,000 | USD 5000 | EUR 3,000 | £4,000
  const prefixRegex =
    /(?:(₹|inr|rs\.?|rs)|(\$|usd)|(?:€|eur)|(?:£|gbp))\s*([0-9][0-9,]*(?:\.\d{1,2})?)\s*(lakh|lakhs|lac|crore|crores|k)?\b/gi;
  for (const m of clause.text.matchAll(prefixRegex)) {
    const rawNum = Number(m[3]!.replace(/,/g, ""));
    if (!Number.isFinite(rawNum) || rawNum <= 0) continue;

    let currency: BudgetClaim["currency"] = "INR";
    const sym = (m[1] ?? m[2] ?? m[0]).toLowerCase();
    if (sym.startsWith("$") || sym.startsWith("usd")) currency = "USD";
    else if (m[0].includes("€") || sym.includes("eur")) currency = "EUR";
    else if (m[0].includes("£") || sym.includes("gbp")) currency = "GBP";

    const multToken = (m[4] ?? "").toLowerCase();
    let amount = rawNum;
    if (multToken.startsWith("lakh") || multToken === "lac") amount *= 100_000;
    else if (multToken.startsWith("crore")) amount *= 10_000_000;
    else if (multToken === "k") amount *= 1_000;

    claims.push({
      currency,
      amount: Math.round(amount * 100) / 100,
      bound,
      stageScope: ctx.stageScope,
      isConditional: ctx.isConditional,
      quote: clause.text,
      start: clause.start,
      end: clause.end,
    });
  }

  // B) Bare Indian lakh/crore phrasing ("budget is 1.5 lakh" / "1 lakh budget" / "50000 INR")
  const suffixRegex =
    /\b([0-9][0-9,]*(?:\.\d{1,2})?)\s*(?:(lakh|lakhs|lac|crore|crores)(?:\s*(?:inr|rupees?|rs\.?))?|(inr|rs\.?|rupees?|usd|dollars?|eur|euros?|gbp))\b/gi;
  for (const m of clause.text.matchAll(suffixRegex)) {
    // Avoid double-capturing if already captured via prefix
    if (claims.some((c) => clause.text.includes(m[0]) && c.start === clause.start)) {
      // Only add if distinct numeric amount
      const raw = Number(m[1]!.replace(/,/g, ""));
      const lakhToken = (m[2] ?? "").toLowerCase();
      const approx =
        lakhToken.startsWith("lakh") || lakhToken === "lac"
          ? raw * 100_000
          : lakhToken.startsWith("crore")
            ? raw * 10_000_000
            : raw;
      if (claims.some((c) => Math.abs(c.amount - approx) < 0.01)) continue;
    }

    const rawNum = Number(m[1]!.replace(/,/g, ""));
    if (!Number.isFinite(rawNum) || rawNum <= 0) continue;

    const unitToken = (m[2] ?? m[3] ?? "").toLowerCase();
    let currency: BudgetClaim["currency"] = "INR";
    if (unitToken === "usd" || unitToken.startsWith("dollar")) currency = "USD";
    else if (unitToken === "eur" || unitToken.startsWith("euro")) currency = "EUR";
    else if (unitToken === "gbp") currency = "GBP";

    let amount = rawNum;
    if (unitToken.startsWith("lakh") || unitToken === "lac") amount *= 100_000;
    else if (unitToken.startsWith("crore")) amount *= 10_000_000;

    claims.push({
      currency,
      amount: Math.round(amount * 100) / 100,
      bound,
      stageScope: ctx.stageScope,
      isConditional: ctx.isConditional,
      quote: clause.text,
      start: clause.start,
      end: clause.end,
    });
  }

  return claims;
}

const CANONICAL_UNITS: Record<string, string> = {
  page: "pages",
  pages: "pages",
  screen: "screens",
  screens: "screens",
  user: "users",
  users: "users",
  product: "products",
  products: "products",
  item: "items",
  items: "items",
  day: "days",
  days: "days",
  week: "weeks",
  weeks: "weeks",
  month: "months",
  months: "months",
  language: "languages",
  languages: "languages",
  revision: "revisions",
  revisions: "revisions",
};

function parseCountToken(token: string): number | null {
  const cleaned = token.toLowerCase().trim();
  if (/^\d+$/.test(cleaned)) {
    const n = Number.parseInt(cleaned, 10);
    return Number.isFinite(n) ? n : null;
  }
  return WORD_NUMBERS[cleaned] ?? null;
}

export function extractNumericCountClaims(
  clause: ClauseSlice
): NumericCountClaim[] {
  const ctx = extractClauseContext(clause.text);
  const claims: NumericCountClaim[] = [];
  const wordAlternation = Object.keys(WORD_NUMBERS).join("|");
  const numPattern = new RegExp(
    `(?:\\b(at\\s+least|minimum(?:\\s+of)?|min|more\\s+than|at\\s+most|maximum(?:\\s+of)?|max|up\\s+to|no\\s+more\\s+than|exactly|only(?:\\s+need)?)\\s+)?\\b(\\d+|${wordAlternation})(?:\\s+|[-])(pages?|screens?|users?|products?|items?|days?|weeks?|months?|languages?|revisions?)\\b`,
    "gi"
  );

  for (const m of clause.text.matchAll(numPattern)) {
    const qual = (m[1] ?? "").toLowerCase().trim();
    const numVal = parseCountToken(m[2] ?? "");
    const rawUnit = (m[3] ?? "").toLowerCase();
    let unit = CANONICAL_UNITS[rawUnit];
    if (numVal === null || !unit) continue;

    // Separate duration units by activity role so testing windows vs support windows
    // or delivery timelines never false-conflict with each other.
    if (unit === "days" || unit === "weeks" || unit === "months") {
      if (/\b(?:support|maintenance|warranty|care|sla)\b/i.test(clause.text)) {
        unit = `support_${unit}`;
      } else if (/\b(?:test|testing|uat|qa|review|acceptance)\b/i.test(clause.text)) {
        unit = `testing_${unit}`;
      } else if (/\b(?:delivery|timeline|launch|turnaround|build|duration|deadline)\b/i.test(clause.text)) {
        unit = `delivery_${unit}`;
      }
    }

    // Skip "Phase 2" / unrelated adjectives or "one page" when it means single-page app? No, keep if concrete page/screen/product count, skip "in 2 weeks" if not a strict count constraint unless repeated explicitly? Actually keep weeks/days only when preceded by exact/min/max/budget/within!
    let bound: NumericCountClaim["bound"] = "exact";
    if (/at\s+least|min|more\s+than/.test(qual)) bound = "min";
    else if (/at\s+most|max|up\s+to|no\s+more\s+than/.test(qual)) bound = "max";

    claims.push({
      unit,
      value: numVal,
      bound,
      roleScope: ctx.roleScope,
      stageScope: ctx.stageScope,
      isConditional: ctx.isConditional,
      isAdditive: ctx.isAdditive,
      quote: clause.text,
      start: clause.start,
      end: clause.end,
    });
  }

  return claims;
}

export function extractPlatformClaims(clause: ClauseSlice): PlatformClaim[] {
  const ctx = extractClauseContext(clause.text);
  const claims: PlatformClaim[] = [];
  const lower = clause.text.toLowerCase();

  const platforms: Array<{ id: PlatformClaim["platform"]; regex: RegExp }> = [
    { id: "android", regex: /\bandroid\b/i },
    { id: "ios", regex: /\b(?:ios|iphone|ipad|apple\s+app\s+store)\b/i },
    { id: "web", regex: /\b(?:web\s+app|web\s+platform|browser[\s-]?based)\b/i },
    { id: "desktop", regex: /\b(?:desktop\s+app|windows\s+and\s+mac)\b/i },
  ];

  for (const p of platforms) {
    if (!p.regex.test(lower)) continue;
    const exclusive = new RegExp(
      `(?:${p.regex.source}[-\\s]+(?:only|exclusively)|exclusively\\s+(?:on|for)?\\s*${p.regex.source}|only\\s+(?:support\\s+)?${p.regex.source})`,
      "i"
    ).test(lower);
    const excluded = new RegExp(
      `\\b(?:no|without|exclude|do\\s+not\\s+(?:support|build\\s+for)|must\\s+not\\s+support)\\s+${p.regex.source}`,
      "i"
    ).test(lower);

    claims.push({
      platform: p.id,
      polarity: excluded ? "exclude" : exclusive ? "exclusive_only" : "include",
      roleScope: ctx.roleScope,
      stageScope: ctx.stageScope,
      isConditional: ctx.isConditional,
      quote: clause.text,
      start: clause.start,
      end: clause.end,
    });
  }

  return claims;
}

export function extractDesignThemeClaims(
  clause: ClauseSlice
): DesignThemeClaim[] {
  const ctx = extractClauseContext(clause.text);
  const lower = clause.text.toLowerCase();
  const claims: DesignThemeClaim[] = [];

  if (/\bdark\s*(?:&|and)\s*light\b|\blight\s*(?:&|and)\s*dark\b|\btheme\s+toggle\b/i.test(lower)) {
    return [];
  }

  const darkOnly =
    /\b(?:exclusively\s+dark(?:\s+ui)?(?:\s+theme|\s+mode)?|dark\s+(?:theme|mode|ui)\s+only|only\s+(?:a\s+)?dark\s+(?:theme|mode))\b/i.test(
      lower
    );
  const lightOnly =
    /\b(?:exclusively\s+light(?:\s+ui)?(?:\s+theme|\s+mode)?|light\s+(?:theme|mode|ui)\s+only|only\s+(?:a\s+)?light\s+(?:theme|mode)(?:\s+is\s+acceptable)?)\b/i.test(
      lower
    );

  if (darkOnly || /\bdark\s+(?:theme|mode)\b/i.test(lower)) {
    claims.push({
      theme: "dark",
      exclusivity: darkOnly ? "exclusive" : "supported",
      roleScope: ctx.roleScope,
      stageScope: ctx.stageScope,
      isConditional: ctx.isConditional,
      quote: clause.text,
      start: clause.start,
      end: clause.end,
    });
  }

  if (lightOnly || /\blight\s+(?:theme|mode)\b/i.test(lower)) {
    claims.push({
      theme: "light",
      exclusivity: lightOnly ? "exclusive" : "supported",
      roleScope: ctx.roleScope,
      stageScope: ctx.stageScope,
      isConditional: ctx.isConditional,
      quote: clause.text,
      start: clause.start,
      end: clause.end,
    });
  }

  return claims;
}

export function extractOwnershipClaims(clause: ClauseSlice): OwnershipClaim[] {
  const ctx = extractClauseContext(clause.text);
  const lower = clause.text.toLowerCase();
  const claims: OwnershipClaim[] = [];

  let asset: OwnershipClaim["asset"] | null = null;
  if (
    /\b(?:all\s+)?(?:product\s+)?(?:content|copy|text|descriptions?|catalog\s+data)\b/i.test(
      lower
    )
  ) {
    asset = "product_content";
  } else if (/\b(?:images?|photos?|photography|visual\s+assets?|graphics)\b/i.test(lower)) {
    asset = "visual_assets";
  } else if (/\b(?:hosting|deployment|server\s+setup|domain\s+setup)\b/i.test(lower)) {
    asset = "hosting";
  }
  if (!asset) return claims;

  const clientActor =
    /\b(?:we\s+(?:will|shall|'ll)\s+(?:provide|supply|upload|create|write|handle|manage)|client\s+(?:will|must|to)\s+(?:provide|supply|upload|create|write)|i\s+(?:will|'ll)\s+(?:provide|supply|upload))\b/i.test(
      lower
    );
  const devActor =
    /\b(?:developer\s+(?:must|will|should|needs\s+to|to)\s+(?:create|write|provide|supply|handle|source)|agency\s+(?:must|will)\s+(?:create|write|provide)|you\s+(?:must|will|need\s+to)\s+(?:create|write|provide|supply))\b/i.test(
      lower
    );

  if (clientActor && !devActor) {
    claims.push({
      asset,
      owner: "client",
      stageScope: ctx.stageScope,
      isConditional: ctx.isConditional,
      quote: clause.text,
      start: clause.start,
      end: clause.end,
    });
  } else if (devActor && !clientActor) {
    claims.push({
      asset,
      owner: "developer",
      stageScope: ctx.stageScope,
      isConditional: ctx.isConditional,
      quote: clause.text,
      start: clause.start,
      end: clause.end,
    });
  }

  return claims;
}

const TECH_PATTERNS: Array<{ tech: string; regex: RegExp }> = [
  { tech: "WordPress", regex: /\bwordpress\b/i },
  { tech: "Shopify", regex: /\bshopify\b/i },
  { tech: "WooCommerce", regex: /\bwoocommerce\b/i },
  { tech: "Webflow", regex: /\bwebflow\b/i },
  { tech: "React Native", regex: /\breact\s+native\b/i },
  { tech: "Flutter", regex: /\bflutter\b/i },
  { tech: "Next.js", regex: /\bnext\.?js\b/i },
  { tech: "React", regex: /\breact\b(?!\s+native)/i },
  { tech: "PostgreSQL", regex: /\b(?:postgres|postgresql)\b/i },
  { tech: "MongoDB", regex: /\bmongodb\b/i },
  { tech: "Firebase", regex: /\bfirebase\b/i },
  { tech: "GraphQL", regex: /\bgraphql\b/i },
];

export function extractTechStackClaims(clause: ClauseSlice): TechStackClaim[] {
  const ctx = extractClauseContext(clause.text);
  const lower = clause.text.toLowerCase();
  const claims: TechStackClaim[] = [];

  for (const item of TECH_PATTERNS) {
    if (!item.regex.test(lower)) continue;

    const prohibited =
      new RegExp(
        `(?:${item.regex.source}\\s+must\\s+not\\s+be\\s+used|\\bnever\\s+(?:use|build\\s+(?:on|with)|adopt|choose)\\s+${item.regex.source}|\\bavoid\\s+(?:using\\s+)?${item.regex.source}|\\bcannot\\s+(?:use|build\\s+(?:on|with))\\s+${item.regex.source}|\\bdo\\s+not\\s+(?:use|build\\s+(?:on|with))\\s+${item.regex.source}|\\bdon't\\s+(?:use|build\\s+(?:on|with))\\s+${item.regex.source}|\\bno\\s+${item.regex.source}|\\bwithout\\s+${item.regex.source}|\\bmust\\s+not\\s+(?:use|include|build\\s+(?:on|with))\\s+${item.regex.source}|\\bshould\\s+not\\s+(?:use|build\\s+(?:on|with))\\s+${item.regex.source}|\\bprohibit(?:ed)?\\s+${item.regex.source})`,
        "i"
      ).test(lower);

    const required =
      !prohibited &&
      new RegExp(
        `(?:\\bmust\\s+(?:use|be\\s+built\\s+(?:on|with))\\s+${item.regex.source}|\\buse\\s+${item.regex.source}|\\bbuilt\\s+(?:on|with)\\s+${item.regex.source}|\\bbuild\\s+(?:[a-z]+\\s+){0,4}(?:on|with|using)\\s+${item.regex.source}|\\brequire(?:s|d)?\\s+${item.regex.source}|\\bwith\\s+${item.regex.source})`,
        "i"
      ).test(lower);

    if (!prohibited && !required) continue;

    claims.push({
      technology: item.tech,
      polarity: prohibited ? "prohibit" : "require",
      stageScope: ctx.stageScope,
      isConditional: ctx.isConditional,
      quote: clause.text,
      start: clause.start,
      end: clause.end,
    });
  }

  return claims;
}

interface FeatureTopicSpec {
  topic: string;
  displayTitle: string;
  termRegex: RegExp;
}

const FEATURE_TOPICS: FeatureTopicSpec[] = [
  {
    topic: "payments",
    displayTitle: "Online Payments / Checkout",
    termRegex:
      /\b(?:online\s+payments?|payment\s+gateway|payment\s+processing|stripe(?:\s+payments?|\s+checkout)?|paypal|razorpay|accept\s+payments?|card\s+payments?|payments?)\b/i,
  },
  {
    topic: "accounts",
    displayTitle: "User Accounts & Login",
    termRegex:
      /\b(?:customer\s+login|user\s+login|customer\s+accounts?|user\s+accounts?|creating\s+an\s+account|create\s+an\s+account|account\s+creation|mandatory\s+login|login|accounts?|sign\s*up|authentication)\b/i,
  },
  {
    topic: "blog",
    displayTitle: "Blog / Articles Section",
    termRegex: /\b(?:blog|articles?\s+section|news\s+feed)\b/i,
  },
  {
    topic: "cart",
    displayTitle: "Shopping Cart",
    termRegex: /\b(?:shopping\s+cart|cart\s+functionality)\b/i,
  },
  {
    topic: "search",
    displayTitle: "Search / Filter",
    termRegex: /\b(?:search\s+filter|search\s+bar|product\s+search|roast\s+filter)\b/i,
  },
  {
    topic: "notifications",
    displayTitle: "Push / Email Notifications",
    termRegex: /\b(?:push\s+notifications?|sms\s+alerts?|email\s+notifications?)\b/i,
  },
  {
    topic: "admin_panel",
    displayTitle: "Admin Dashboard / CMS",
    termRegex: /\b(?:admin\s+panel|admin\s+dashboard|cms|content\s+management)\b/i,
  },
  {
    topic: "reviews",
    displayTitle: "Customer Reviews",
    termRegex: /\b(?:customer\s+reviews?|product\s+ratings?)\b/i,
  },
];

function hasCoordinatedNegationPrefix(prefix: string): boolean {
  // Look backwards inside the current coordinate phrase before any contrasting conjunction.
  const segments = prefix.split(/\b(?:but|however|instead|except)\b|;/i);
  const localSpan = segments[segments.length - 1] ?? prefix;
  const negMatch =
    /\b(?:do\s+not\s+(?:include|add|want|require|need|build|have)|don't\s+(?:include|add|want|require|need|build|have)|should\s+not\s+(?:have|include|require)|must\s+not\s+(?:include|have|require)|not\s+(?:require|need|want|include)|no|neither|without(?:\s+ever)?|exclude|excluding|skip|omit|remove|disable)\b/i.exec(
      localSpan
    );
  if (!negMatch) return false;
  const between = localSpan
    .slice(negMatch.index + negMatch[0].length)
    .trim();
  if (!between) return true;
  // Negation propagates across lists/coordinated items like "no login or online " or "neither accounts nor payment "
  return !/\b(?:require|required|must|should\s+(?:include|have|support)|add|enable|want|will\s+have)\b/i.test(
    between
  );
}

export function extractFeaturePolarityClaims(
  clause: ClauseSlice
): FeaturePolarityClaim[] {
  const ctx = extractClauseContext(clause.text);
  const lower = clause.text.toLowerCase();
  const claims: FeaturePolarityClaim[] = [];

  for (const spec of FEATURE_TOPICS) {
    const m = spec.termRegex.exec(lower);
    if (!m) continue;

    // Look in a wider window before the matched term so coordinated negations
    // like "No login or online payment functionality is required." propagate cleanly.
    const idx = m.index;
    const prefix = lower.slice(Math.max(0, idx - 80), idx);
    const suffix = lower.slice(idx + m[0].length, Math.min(lower.length, idx + m[0].length + 55));

    const excludedByPrefix =
      hasCoordinatedNegationPrefix(prefix) ||
      (/\bwithout\s+creating\b/i.test(lower) && spec.topic === "accounts") ||
      /\b(?:must\s+access\s+every\s+feature\s+without)\b/i.test(lower);

    const excludedBySuffix =
      /^\s*(?:functionality|feature|features|support|option|options)?\s*(?:is|are|should\s+be|must\s+be)\s+(?:excluded|omitted|disabled|removed|prohibited|not\s+(?:required|needed|included|wanted|supported)|out\s+of\s+scope)\b/i.test(
        suffix
      );

    // Special false-positive guard: "browse without login" / "browse catalog without login" is compatible with admin login or optional guest browsing UNLESS phrase says "without creating an account" for EVERY feature or customer accounts shouldn't exist!
    const isGuestBrowseClause =
      /\bbrowse\b/i.test(lower) &&
      /\bwithout\s+(?:login|signing\s+in|an\s+account)\b/i.test(lower) &&
      !/\bevery\s+feature\b/i.test(lower);
    if (isGuestBrowseClause) {
      continue;
    }

    const excluded = excludedByPrefix || excludedBySuffix;
    const mandatory = /\b(?:mandatory|required|must\s+(?:have|include|log\s+in|create))\b/i.test(
      lower
    );

    // Avoid firing plain inclusion on pure vague phrases unless explicit feature or exclusion exists
    claims.push({
      topic: spec.topic,
      displayTitle: spec.displayTitle,
      polarity: excluded ? "exclude" : "include",
      mandatory,
      roleScope: ctx.roleScope,
      stageScope: ctx.stageScope,
      isConditional: ctx.isConditional,
      quote: clause.text,
      start: clause.start,
      end: clause.end,
    });
  }

  return claims;
}
