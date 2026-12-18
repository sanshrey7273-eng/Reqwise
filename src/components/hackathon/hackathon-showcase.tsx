"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Code2,
  Compass,
  Cpu,
  Database,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  GitBranch,
  GitCompare,
  GraduationCap,
  HelpCircle,
  Layers,
  Lock,
  MessageSquareMore,
  Rocket,
  SearchCheck,
  ShieldCheck,
  TrendingUp,
  Users,
  XCircle,
} from "lucide-react";
import { AnimatePresence, motion, MotionConfig } from "motion/react";
import BlurText from "@/components/BlurText";
import CountUp from "@/components/CountUp";
import GlareHover from "@/components/GlareHover";
import { ScrollLifecycleBlock } from "@/components/hackathon/scroll-lifecycle";
import {
  HeroBrandTitle,
  HeroDepthColumn,
  HeroEntranceItem,
  HeroParallaxSection,
} from "@/components/landing/hero-motion";
import TrueFocus from "@/components/react-bits/TrueFocus";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { InteractiveSpotlightCard } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const CHAPTER_NAV = [
  { id: "problem", label: "Real Problem" },
  { id: "round-1", label: "Round 1 Plan" },
  { id: "round-2", label: "Round 2 Built" },
  { id: "comparison", label: "Plan vs Reality" },
  { id: "round-3", label: "Round 3 Promises" },
  { id: "architecture", label: "How It Works" },
  { id: "workflow", label: "9-Step Guide" },
  { id: "team", label: "Our Team" },
] as const;

const HERO_ROUNDS = [
  {
    key: "round-1",
    tabLabel: "Round 1 · Plan",
    eyebrow: "OUR FIRST IDEA & DESIGN",
    status: "Proposed",
    badgeVariant: "champagne" as const,
    headline: "Round 1: Planning a No-Guessing Helper",
    summary:
      "We noticed freelancers, students, and small agencies waste days arguing over half-written client messages. So we designed a simple rule: read the message, separate what is clear from what is missing, and prove every point using the client's exact words.",
    highlights: [
      "Planned a 4-stage pipeline from raw WhatsApp text to a clean project brief",
      "Decided AI must show the exact quote for every Confirmed requirement",
      "Separated Confusing words and Missing answers instead of letting AI guess",
    ],
    anchor: "#round-1",
  },
  {
    key: "round-2",
    tabLabel: "Round 2 · Built",
    eyebrow: "LIVE WORKING WEBSITE",
    status: "Working Now",
    badgeVariant: "confirmed" as const,
    headline: "Round 2: Full Working Product Deployed Live",
    summary:
      "We went far beyond our Round 1 plan and built the complete website. Anyone can test it right now without login, or sign in to save projects securely and download a clean 5-tab Excel workbook for the client.",
    highlights: [
      "Google Gemini AI + our own server checker blocks 22 unstated tech guesses",
      "Instant Guest Mode PLUS free private Login & Dashboard via Supabase",
      "5-sheet Excel export with yellow answer boxes + 59 unit & 10 browser tests passing",
    ],
    anchor: "#round-2",
  },
  {
    key: "round-3",
    tabLabel: "Round 3 · Next",
    eyebrow: "PLANNED FOR NEXT ROUND",
    status: "Coming Next",
    badgeVariant: "unclear" as const,
    headline: "Round 3: Three Honest Promises Ahead",
    summary:
      "These 3 features are not built yet—they are our clear next goals for Round 3 to help clients and developers reply, approve changes, and track progress together.",
    highlights: [
      "PROMISE 01: Catch contradictions across long multi-message client chats",
      "PROMISE 02: Shared client reply, edit & approval workflow before coding",
      "PROMISE 03: Simple readiness meter & Done / Pending progress tracking",
    ],
    anchor: "#round-3",
  },
] as const;

const PROBLEM_CAUSES = [
  {
    code: "01",
    tag: "DEVELOPERS GUESS",
    title: "Silent Assumptions Go Wrong",
    description:
      'Suppose a shop owner texts: "Make a website for my shop, need it quickly." They did not say login, budget, or hosting—so the developer guesses, and builds the wrong thing.',
    icon: AlertTriangle,
    accent: "#D4B483",
  },
  {
    code: "02",
    tag: "WASTED TIME",
    title: "Rebuilding Halfway Through",
    description:
      'When coding is 60% done, the client sees it and says: "Wait, where is Cash on Delivery? I needed mobile login too!" Now the team wastes weeks reworking everything.',
    icon: XCircle,
    accent: "#C97B7B",
  },
  {
    code: "03",
    tag: "CONFUSING WORDS",
    title: "Same Words, Different Meanings",
    description:
      'To a client, "modern look" might mean dark luxury cards; to a coder, it might mean bright white pages. Words like "ASAP" or "basic features" always cause confusion.',
    icon: MessageSquareMore,
    accent: "#D4C4A8",
  },
  {
    code: "04",
    tag: "AI INVENTS STUFF",
    title: "Normal Chatbots Lie Smoothly",
    description:
      'If you paste a tiny note into ChatGPT, it happily invents login, Razorpay/Stripe, admin panels, and deadlines the client NEVER asked for—creating false promises.',
    icon: SearchCheck,
    accent: "#D4C4A8",
  },
] as const;

const TARGET_AUDIENCES = [
  {
    role: "Freelance Coders & College Builders",
    need: "Avoid unpaid extra work when a client says 'just add one small feature' later.",
  },
  {
    role: "Small Tech Teams & Startups",
    need: "Make sure designer, backend coder, and founder read the exact same requirement list.",
  },
  {
    role: "Agencies & Project Leads",
    need: "Ask the client clear missing questions on Day 1 before giving a price or date.",
  },
  {
    role: "Shop Owners & Non-Tech Clients",
    need: "Answer simple plain-English questions in an Excel sheet instead of tech jargon.",
  },
] as const;

const ROUND1_PHASES = [
  {
    phase: "Step 01",
    title: "Take the Raw Client Message",
    summary:
      "The user pastes any real WhatsApp chat, email, or call note directly—without cleaning or formatting it first.",
    steps: [
      "1. Paste any short or messy message (e.g. a clothing shop WhatsApp text)",
      "2. Keep every single letter untouched so our quote checker knows exact positions",
      "3. Check that the message is valid and within safe text size limits",
    ],
  },
  {
    phase: "Step 02",
    title: "AI Reads & Extracts Points",
    summary:
      "AI reads the message like a careful analyst and lists what the client wants, along with which exact words prove it.",
    steps: [
      "4. Send the text to AI with strict instructions: do NOT invent anything outside the text",
      "5. Collect each point together with the exact line copied from the client's note",
      "6. Spot fuzzy words like 'modern' or 'fast' and prepare helpful questions",
    ],
  },
  {
    phase: "Step 03",
    title: "Server Code Verifies Every Quote",
    summary:
      "Never trust AI blindly! Our own code checks whether the quote really exists in the client's original text.",
    steps: [
      "7. Search for the quoted words inside the original message automatically",
      "8. Record the exact start-to-end character number so the UI can highlight it",
      "9. If AI guessed something not written by the client, downgrade it from Confirmed to Unclear",
    ],
  },
  {
    phase: "Step 04",
    title: "Show Clear Plan to the User",
    summary:
      "Organize everything into easy buckets and let the human review and edit before sending to the client.",
    steps: [
      "10. Sort items cleanly into Confirmed (green), Unclear (yellow), and Missing (red)",
      "11. Fill a neat Project Brief and Deliverables to-do checklist",
      "12. List top Client Questions so missing facts get answered quickly",
      "13. Let the developer edit any box and copy it in one click",
    ],
  },
] as const;

const ROUND1_FEATURES = [
  "Paste WhatsApp, email, or rough call notes directly",
  "Clear 3 buckets: Confirmed, Unclear, and Missing",
  "Click any requirement to highlight the exact client sentence",
  "Clean multi-section Project Brief template",
  "Edit any line yourself—full human control",
  "Ready-made Deliverables task checklist",
  "Ranked questions to ask the client back",
  "Instant warning flags on vague words like 'ASAP'",
  "One-click copy as clean text or Markdown",
  "Built-in example messages so anyone can test in seconds",
  "Works safely without needing heavy setup first",
] as const;

const ROUND1_ORIGINALITY = [
  {
    criteria: "Where did this requirement come from?",
    manual: "Buried somewhere in 100 WhatsApp messages",
    genericAi: "Rewrites the text; you cannot verify exact proof",
    reqwise: "Shows exact client quote + highlights it in the original note",
  },
  {
    criteria: "Does AI invent fake features?",
    manual: "Developers often assume extra features by mistake",
    genericAi: "Yes — adds databases, dashboards & hosting without asking",
    reqwise: "No — server code blocks fake claims automatically",
  },
  {
    criteria: "Do you see what is missing?",
    manual: "Discovered only after coding starts (too late!)",
    genericAi: "Hides gaps inside long smooth paragraphs",
    reqwise: "Puts gaps in a red Missing box + writes client questions",
  },
  {
    criteria: "Is it easy to share with a client?",
    manual: "Takes hours typing a clean Word/Google doc",
    genericAi: "Gives long robotic text clients rarely read",
    reqwise: "Gives an editable brief, checklist & clear questions",
  },
] as const;

const ROUND1_CHALLENGES = [
  {
    challenge: "What if AI imagines features like payment gateway or login?",
    plan: "Run our own quote verification code after AI finishes—downgrade anything unproved.",
  },
  {
    challenge: 'What about short words like "modern website" or "ASAP"?',
    plan: "Tag them as Unclear instead of Confirmed and suggest a clear follow-up question.",
  },
  {
    challenge: "What if AI copies a quote with slightly different spacing?",
    plan: "Match both exact text and cleaned whitespace while keeping true highlight positions.",
  },
  {
    challenge: "How to finish a clean prototype within hackathon time?",
    plan: "Keep Round 1 simple with browser-only saving first before adding full databases.",
  },
] as const;

const ROUND1_OUT_OF_SCOPE = [
  "Automatic Jira / GitHub / Linear ticket creation",
  "Multiple people typing in the same document live at once",
  "Writing application code automatically from the brief",
  "Invoicing, billing, and payment collection",
  "Big company HR / multi-team admin controls",
  "Full sprint calendar & daily employee tracking",
] as const;

const ROUND2_EVIDENCE_SAMPLE = {
  items: [
    {
      id: "REQ-01",
      status: "Confirmed" as const,
      title: "Five core pages included",
      quote: "Home, About, Projects, Contact and Resume pages",
      span: "Chars 38–88",
      explanation: "Verified directly from the client's exact words.",
    },
    {
      id: "REQ-08",
      status: "Confirmed" as const,
      title: "Deadline: 20 December",
      quote: "Deliver it by 20 December",
      span: "Chars 129–154",
      explanation: "Clear finish date clearly written in the request.",
    },
    {
      id: "REQ-09",
      status: "Unclear" as const,
      title: "Look, colors, and style of the site",
      quote: "portfolio website",
      span: "Chars 18–35",
      explanation:
        "Client wants a portfolio site, but did not say colors, dark/light theme, or examples.",
    },
    {
      id: "REQ-11",
      status: "Missing" as const,
      title: "How Contact works & where site is hosted",
      quote: null,
      span: "Not written",
      explanation:
        "Message didn't say if Contact sends an email, opens WhatsApp, or needs a form—and didn't name hosting.",
    },
  ],
} as const;

const ROUND2_SHIPPED_FEATURES = [
  {
    index: "01",
    tag: "NO-GUESSING CHECKER",
    title: "Proof Checker That Blocks AI Lies",
    badge: "Live Code",
    icon: ShieldCheck,
    description:
      "After Gemini extracts points, our backend checks every quote word-for-word. If AI guesses 22 unstated tech terms (like React, Stripe, AWS, PostgreSQL) or uses vague words (14 rules), Reqwise catches it immediately.",
  },
  {
    index: "02",
    tag: "GUEST + PRIVATE LOGIN",
    title: "Try Without Login OR Save Safely",
    badge: "Database Live",
    icon: Database,
    description:
      "Judges can test everything right away in Guest Mode—no signup wall! If you create a free account, Supabase saves all your projects privately across 5 database tables so nobody else can see them.",
  },
  {
    index: "03",
    tag: "READY CLIENT EXCEL",
    title: "5-Sheet Protected .XLSX Workbook",
    badge: "Real Export",
    icon: FileSpreadsheet,
    description:
      'One click downloads an Excel file that opens directly on "Client Clarifications" with yellow boxes highlighted—so even a non-technical shop owner just types their replies and sends the file back!',
  },
  {
    index: "04",
    tag: "SAFETY & FAIR LIMITS",
    title: "Protected Inputs & Smart Rate Limits",
    badge: "Hardened",
    icon: Lock,
    description:
      "Checks every request for safety (blocks fake origins, oversized payloads, and unsafe Excel formulas) and shares API limits safely across our database (12/min, 400/day) so the app stays stable.",
  },
] as const;

const ROUND2_COMPARISON = [
  {
    dimension: "Accounts & Saving Work",
    round1: "Only temporary browser tabs — closing the tab could lose drafts.",
    round2:
      "Instant Guest Mode PLUS full Sign Up / Login, personal Dashboard, Settings, and 5 private database tables in Supabase.",
  },
  {
    dimension: "Files You Can Share",
    round1: "Only on-screen text and copy-paste buttons.",
    round2:
      "Full 4-tab workspace, 11-section editable brief, live preview popup, AND a 5-sheet protected Excel (.xlsx) workbook for clients.",
  },
  {
    dimension: "Catching AI Mistakes",
    round1: "Basic plan for checking quoted sentences.",
    round2:
      "Two-step quote matcher, blocks 22 unstated tech guesses, detects 14 vague phrases, finds domain gaps (e.g. login/shop checks), and keeps tabs consistent.",
  },
  {
    dimension: "App Safety & Limits",
    round1: "Basic form length checks planned.",
    round2:
      "Origin verification, strict Zod input checks, CSP security headers, safe Excel cells, and live database rate limiting.",
  },
  {
    dimension: "Testing & Live Hosting",
    round1: "Just a hackathon concept document.",
    round2:
      "Hosted live on Vercel (reqwise-analyser.vercel.app) with 59 automated unit tests + 10 real browser Playwright tests passing.",
  },
] as const;

const ROUND3_COMMITMENTS = [
  {
    number: "01",
    promiseTitle:
      "PROMISE 01: Advanced Requirement Verification & Consistency",
    pdfAnchor: "Round 3 · Advanced Verification",
    icon: GitCompare,
    summary:
      "Transform requirement analysis into a more reliable, evidence-backed verification engine that maintains consistency across the entire project lifecycle.",
    points: [
      "Detect contradictory requirements across multiple client messages.",
      "Identify exact conflicting statements and their source evidence.",
      "Improve deterministic requirement verification and classification.",
      "Maintain accurate source evidence after manual edits and clarification resolution.",
      'Preserve exact client intent, including important performance constraints such as "within 3 seconds".',
      "Prevent incorrect readiness scores caused by inconsistent project states.",
    ],
  },
  {
    number: "02",
    promiseTitle:
      "PROMISE 02: Intelligent Conflict Resolution & Collaborative Scope Management",
    pdfAnchor: "Round 3 · Conflict Resolution",
    icon: ClipboardCheck,
    summary:
      "Make requirement clarification and project scope management more reliable, transparent and actionable.",
    points: [
      "Improved conflict resolution workflows.",
      "Synchronize approved client clarifications with confirmed project requirements.",
      "Maintain consistency between project brief, functional requirements and acceptance criteria.",
      "Improve multi-message conversation handling.",
      "Enhance the conflict resolution dialog and evidence viewer.",
      "Maintain accurate project information after edits, conflict resolution and saved-project restoration.",
    ],
  },
  {
    number: "03",
    promiseTitle:
      "PROMISE 03: Reliable Project Readiness, Reporting & Export System",
    pdfAnchor: "Round 3 · Reliability & Reporting",
    icon: TrendingUp,
    summary:
      "Make project decisions and analysis more trustworthy through consistent reporting, accurate readiness evaluation and reliable exports.",
    points: [
      "Improve project state reconciliation and readiness calculations.",
      "Keep confirmed requirements, unresolved conflicts and blockers synchronized.",
      "Align PDF, Markdown, Excel and Copy All Output with the reconciled project scope.",
      "Improve export privacy and consistency.",
      "Enhance export preview and overall usability.",
      "Strengthen reliability through extensive regression testing and end-to-end verification.",
    ],
  },
] as const;

const ROUND3_VERIFICATION_STATS = [
  { label: "ESLint", value: "Passed (0 errors, 0 warnings)" },
  { label: "TypeScript Typecheck", value: "Passed" },
  { label: "Full Vitest Suite", value: "30/30 files · 209/209 passed" },
  {
    label: "Playwright E2E",
    value: "25 passed · 3 skipped (credentials unavailable)",
  },
  { label: "Production Build", value: "Passed" },
  { label: "origin/round3-dev", value: "4 logical commits pushed" },
] as const;

const ARCHITECTURE_LAYERS = [
  {
    step: "01",
    name: "User Interface (Frontend)",
    detail: "Next.js 16 + React 19 clean workspace — works on laptop and mobile",
  },
  {
    step: "02",
    name: "Entry Safety Check",
    detail: "Checks valid JSON, safe message size, and verifies user login session",
  },
  {
    step: "03",
    name: "Fair Usage Limiter",
    detail: "Supabase quota guard limits traffic to 12/min & 400/day so server never crashes",
  },
  {
    step: "04",
    name: "Gemini AI Reader",
    detail: "Reads client note using strict JSON format at low creativity (temp 0.1)",
  },
  {
    step: "05",
    name: "Deterministic Quote Verifier",
    detail: "Checks every AI quote letter-by-letter & blocks 22 unstated tech guesses",
  },
  {
    step: "06",
    name: "Brief & Question Builder",
    detail: "Creates 11 editable brief sections, checklist tasks, and ranked client questions",
  },
  {
    step: "07",
    name: "Private Database Storage",
    detail: "PostgreSQL + Supabase Row Level Security keeps each user's work private",
  },
  {
    step: "08",
    name: "5-Sheet Excel Generator",
    detail: "Builds protected .xlsx workbook in memory ready to email or WhatsApp to client",
  },
] as const;

const TECH_STACK_GROUPS = [
  {
    category: "Website & Design",
    icon: Layers,
    items: [
      "Next.js 16.5.1 & React 19.3.1",
      "TypeScript for bug-free code",
      "Tailwind CSS v4 dark obsidian UI",
      "Motion, GSAP & React Bits effects",
    ],
  },
  {
    category: "AI & Quote Checking",
    icon: Cpu,
    items: [
      "Google Gemini API (@google/genai)",
      "Zod strict structure checks",
      "Exact character span matcher",
      "14 vague-word & gap rules",
    ],
  },
  {
    category: "Login, Data & Safety",
    icon: Database,
    items: [
      "Supabase Auth & SSR Cookies",
      "PostgreSQL + 5 private RLS tables",
      "Database rate limiter & Origin guard",
      "Strict security headers (CSP)",
    ],
  },
  {
    category: "Exports & Quality Checks",
    icon: Code2,
    items: [
      "ExcelJS 5-sheet .xlsx generator",
      "Vitest (59/59 unit tests passing)",
      "Playwright (10/10 E2E browser tests)",
      "Hosted live on Vercel",
    ],
  },
] as const;

const PRODUCT_WORKFLOW_STEPS = [
  {
    num: "01",
    title: "Paste Client Chat",
    detail: "Drop any email or WhatsApp note—like a boutique or cafe website request.",
  },
  {
    num: "02",
    title: "Click Analyse",
    detail: "Reqwise sends the note cleanly to AI with strict no-guessing rules.",
  },
  {
    num: "03",
    title: "See Requirements Split",
    detail: "Every point is sorted neatly instead of mixed in one long paragraph.",
  },
  {
    num: "04",
    title: "Check Proof Quote",
    detail: "Click any card to light up the exact words the client wrote on the left.",
  },
  {
    num: "05",
    title: "Spot Missing Decisions",
    detail: "Red and yellow flags warn you immediately about unclear costs, logins, or dates.",
  },
  {
    num: "06",
    title: "Edit Your Brief",
    detail: "Tweak any of the 11 Project Brief sections directly before sharing.",
  },
  {
    num: "07",
    title: "Check Deliverables",
    detail: "Review, edit, or tick off concrete tasks your team needs to deliver.",
  },
  {
    num: "08",
    title: "Copy Questions for Client",
    detail: "One-click copy ranked questions to paste back into WhatsApp or email.",
  },
  {
    num: "09",
    title: "Download Client Excel (.xlsx)",
    detail: "Send a 5-sheet workbook with yellow reply cells so client can sign off.",
  },
] as const;

const TEAM_MEMBERS = [
  {
    name: "Samyak Gedam",
    role: "Backend, AI Pipeline & Quote Verifier Lead",
    college: "Vishwakarma Institute of Technology (VIT), Pune",
    focus: "Gemini setup, no-guessing quote checker, Supabase security & rate limits",
  },
  {
    name: "Sanshrey Sanagar",
    role: "Frontend UI, Editor & Design Lead",
    college: "Vishwakarma Institute of Technology (VIT), Pune",
    focus: "Interactive workspace, quote highlighting, brief editor & visual polish",
  },
  {
    name: "Sanchita Sahare",
    role: "Product Research & Requirement Rules Lead",
    college: "MIT-ADT University, Pune",
    focus: "Requirement categories, vague-word rules & clear client question phrasing",
  },
  {
    name: "Vaishnavi Sandbhor",
    role: "UX Research & Quality Testing Lead",
    college: "Vishwakarma Institute of Technology (VIT), Pune",
    focus: "Simple user flow testing, mobile/desktop checks & QA verification",
  },
] as const;

export function HackathonShowcase() {
  const [heroRoundIndex, setHeroRoundIndex] = useState(1);
  const [activePhase, setActivePhase] = useState(0);
  const [selectedSampleId, setSelectedSampleId] = useState<string>(
    ROUND2_EVIDENCE_SAMPLE.items[0].id
  );
  const [activeSection, setActiveSection] = useState<string>("problem");

  useEffect(() => {
    const observers: IntersectionObserver[] = [];
    for (const item of CHAPTER_NAV) {
      const el = document.getElementById(item.id);
      if (!el) continue;
      const obs = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              setActiveSection(item.id);
            }
          }
        },
        { rootMargin: "-30% 0px -55% 0px", threshold: 0 }
      );
      obs.observe(el);
      observers.push(obs);
    }
    return () => observers.forEach((obs) => obs.disconnect());
  }, []);

  const heroRound = HERO_ROUNDS[heroRoundIndex];
  const selectedSample =
    ROUND2_EVIDENCE_SAMPLE.items.find((i) => i.id === selectedSampleId) ??
    ROUND2_EVIDENCE_SAMPLE.items[0];

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative">
        {/* Initial Page Load Emerald Scan Sweep */}
        <motion.div
          aria-hidden="true"
          initial={{ scaleX: 0, opacity: 1 }}
          animate={{ scaleX: [0, 1, 1], opacity: [1, 1, 0] }}
          transition={{ duration: 0.9, times: [0, 0.65, 1], ease: [0.22, 1, 0.36, 1] }}
          className="pointer-events-none fixed top-0 right-0 left-0 z-50 h-[2px] origin-left bg-gradient-to-r from-[#D4C4A8]/30 via-[#D4C4A8] to-[#D4C4A8]"
        />

        {/* ================================================================ */}
        {/* SECTION 1: HERO                                                  */}
        {/* ================================================================ */}
        <HeroParallaxSection>
          <div className="reqwise-container">
            <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
              <HeroDepthColumn className="lg:col-span-6">
                <HeroEntranceItem delay={0.04}>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="inline-flex items-center gap-2 rounded-full border border-[#D4C4A8]/30 bg-[#1B263B]/85 px-3 py-1 font-sans text-[11px] font-semibold tracking-[0.08em] text-[#D4C4A8] uppercase backdrop-blur-md">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#D4C4A8] shadow-[0_0_8px_rgba(212, 196, 168,0.85)]" />
                      CODERSINPUNE HACKATHON 2026
                    </span>
                    <Badge variant="champagne">TEAM DEPLOY_OR_DIE</Badge>
                  </div>
                </HeroEntranceItem>

                <HeroEntranceItem delay={0.08}>
                  <div className="mt-3.5 flex flex-wrap items-center gap-5">
                    <HeroBrandTitle />
                    <div className="pt-1 font-mono text-[11px] font-semibold tracking-[0.1em] text-[#C4CAD4] uppercase">
                      <TrueFocus
                        sentence="Read|Check|Ask|Deliver"
                        separator="|"
                        manualMode={false}
                        focusStyle="brackets"
                        borderColor="#D4C4A8"
                        glowColor="rgba(212, 196, 168, 0.32)"
                        blurAmount={0}
                        unfocusedOpacity={0.38}
                        cornerSize={7}
                        borderWidth={1.5}
                        animationDuration={0.42}
                        pauseBetweenAnimations={1.35}
                        className="gap-4 sm:gap-5"
                        wordClassName="px-1.5 py-0.5"
                      />
                    </div>
                  </div>
                </HeroEntranceItem>

                <motion.h1
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.48, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
                  className="type-h1 relative mt-4 mb-5 max-w-2xl text-[#F4F1DE]"
                >
                  <span className="block">Turn messy chats into </span>
                  <span className="relative inline-block">
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute -inset-x-3 inset-y-1 rounded-full bg-[#D4C4A8]/12 blur-2xl"
                    />
                    <span className="relative bg-gradient-to-r from-[#D4C4A8] via-[#E2D5BE] to-[#D4C4A8] bg-clip-text text-transparent">
                      clear project plans.
                    </span>
                  </span>
                </motion.h1>

                <HeroEntranceItem delay={0.14}>
                  <BlurText
                    as="p"
                    text="Most software projects fail or get delayed because clients send short WhatsApp or email notes where key details are missing. See how Team Deploy_or_Die built Reqwise across Round 1, Round 2, and Round 3 so both sides agree clearly before coding starts."
                    trigger="load"
                    animateBy="words"
                    direction="bottom"
                    delay={14}
                    stepDuration={0.22}
                    blur={3}
                    distance={10}
                    className="type-body max-w-xl text-[#C4CAD4]"
                  />
                </HeroEntranceItem>

                <HeroEntranceItem delay={0.2}>
                  <div className="mt-6 flex flex-wrap items-center gap-3">
                    <Link
                      href="/workspace/new"
                      className={buttonVariants({
                        variant: "primary",
                        size: "md",
                        className:
                          "group relative rounded-full bg-gradient-to-r from-[#D4C4A8] to-[#D4C4A8] px-5 py-2.5 shadow-[0_10px_28px_-10px_rgba(212, 196, 168,0.55)] hover:shadow-[0_12px_32px_-8px_rgba(212, 196, 168,0.75)]",
                      })}
                    >
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 overflow-hidden rounded-full"
                      >
                        <span className="block h-full w-full -translate-x-full bg-gradient-to-r from-transparent via-white/30 to-transparent transition-transform duration-700 ease-out group-hover:translate-x-full" />
                      </span>
                      <span className="relative z-10 whitespace-nowrap">
                        Try Live Workspace
                      </span>
                      <ArrowRight
                        className="relative z-10 h-4 w-4 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </Link>

                    <a
                      href="#round-3"
                      className={buttonVariants({
                        variant: "outline-accent",
                        size: "md",
                        className:
                          "group relative rounded-full border-[#D4C4A8]/35 bg-[#1B263B]/88 px-5 py-2.5 text-[#F4F1DE] hover:border-[#D4C4A8]/70 hover:bg-[#23324D]",
                      })}
                    >
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 overflow-hidden rounded-full"
                      >
                        <span className="block h-full w-full -translate-x-full bg-gradient-to-r from-transparent via-[#D4C4A8]/15 to-transparent transition-transform duration-700 ease-out group-hover:translate-x-full" />
                      </span>
                      <span className="relative z-10 whitespace-nowrap">
                        Round 3 Promises
                      </span>
                    </a>

                    <a
                      href="#workflow"
                      className={buttonVariants({
                        variant: "champagne",
                        size: "md",
                        className:
                          "group relative rounded-full border-[#D4C4A8]/30 bg-[#1B263B]/82 px-5 py-2.5 text-[#E2D5BE] hover:border-[#D4C4A8]/60 hover:bg-[#23324D]",
                      })}
                    >
                      <Compass
                        className="relative z-10 h-4 w-4 shrink-0 transition-transform duration-300 group-hover:rotate-45"
                        aria-hidden="true"
                      />
                      <span className="relative z-10 whitespace-nowrap">
                        9-Step Guide
                      </span>
                    </a>
                  </div>
                </HeroEntranceItem>

                <HeroEntranceItem delay={0.25}>
                  <div className="mt-6 grid max-w-xl grid-cols-3 gap-5 border-t border-[#415A77]/36 pt-5 sm:gap-7">
                    <div>
                      <p className="font-mono text-2xl font-bold tracking-tight text-[#D4C4A8] sm:text-[28px]">
                        <CountUp to={59} duration={0.9} />/59
                      </p>
                      <p className="mt-1 font-sans text-xs font-medium text-[#C4CAD4]">
                        Tests passing cleanly
                      </p>
                    </div>
                    <div>
                      <p className="font-mono text-2xl font-bold tracking-tight text-[#F4F1DE] sm:text-[28px]">
                        3 Rounds
                      </p>
                      <p className="mt-1 font-sans text-xs font-medium text-[#C4CAD4]">
                        From idea to live app
                      </p>
                    </div>
                    <div>
                      <p className="font-mono text-2xl font-bold tracking-tight text-[#D4C4A8] sm:text-[28px]">
                        5-Sheet
                      </p>
                      <p className="mt-1 font-sans text-xs font-medium text-[#C4CAD4]">
                        Client sign-off Excel
                      </p>
                    </div>
                  </div>
                </HeroEntranceItem>
              </HeroDepthColumn>

              {/* Right Column: Interactive Hackathon Round Explorer */}
              <HeroEntranceItem
                delay={0.14}
                className="relative min-w-0 lg:col-span-6"
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -inset-6 rounded-3xl bg-[radial-gradient(ellipse_at_center,rgba(212, 196, 168,0.18)_0%,rgba(65, 90, 119,0.12)_48%,transparent_72%)] blur-2xl"
                />

                <GlareHover
                  width="100%"
                  height="auto"
                  background="transparent"
                  borderRadius="20px"
                  borderColor="rgba(212, 196, 168, 0.24)"
                  glareColor="#D4C4A8"
                  glareOpacity={0.18}
                  rimGlint={true}
                  mode="hover"
                  className="relative"
                >
                  <div className="relative overflow-hidden rounded-[20px] border border-[#415A77]/36 bg-[#1B263B]/92 shadow-[0_32px_80px_-34px_rgba(5, 11, 20,0.92)] backdrop-blur-xl">
                    <div
                      aria-hidden="true"
                      className="h-px w-full bg-gradient-to-r from-transparent via-[#D4C4A8]/60 to-transparent"
                    />

                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#415A77]/36 bg-[#1B263B]/90 px-5 py-3.5">
                      <div className="flex items-center gap-2">
                        <span className="h-2.5 w-2.5 rounded-full bg-[#C97B7B]/75" />
                        <span className="h-2.5 w-2.5 rounded-full bg-[#D4B483]/75" />
                        <span className="h-2.5 w-2.5 rounded-full bg-[#D4C4A8]/80" />
                        <span className="ml-2 font-mono text-[10.5px] tracking-[0.12em] text-[#C4CAD4] uppercase">
                          reqwise · 3-round summary
                        </span>
                      </div>
                      <Badge variant={heroRound.badgeVariant}>
                        {heroRound.status}
                      </Badge>
                    </div>

                    <div className="border-b border-[#415A77]/36 bg-[#0D1B2A]/80 px-4 py-2.5">
                      <div className="grid grid-cols-3 gap-2">
                        {HERO_ROUNDS.map((round, idx) => {
                          const isSelected = idx === heroRoundIndex;
                          return (
                            <button
                              key={round.key}
                              type="button"
                              onClick={() => setHeroRoundIndex(idx)}
                              className={cn(
                                "cursor-pointer rounded-xl px-2.5 py-2 text-center font-mono text-[11px] transition-all",
                                isSelected
                                  ? "border border-[#D4C4A8]/45 bg-[#1B263B] text-[#D4C4A8] shadow-[0_0_20px_-8px_rgba(212, 196, 168,0.6)]"
                                  : "border border-transparent text-[#8FA2B6] hover:bg-white/[0.04] hover:text-[#F4F1DE]"
                              )}
                            >
                              {round.tabLabel}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="p-5 sm:p-6">
                      <AnimatePresence mode="wait">
                        <motion.div
                          key={heroRound.key}
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -6 }}
                          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                          className="space-y-4"
                        >
                          <div>
                            <span className="font-mono text-[10.5px] tracking-[0.14em] text-[#D4C4A8] uppercase">
                              {heroRound.eyebrow}
                            </span>
                            <h2 className="mt-1 font-editorial text-xl text-[#F4F1DE] sm:text-2xl">
                              {heroRound.headline}
                            </h2>
                            <p className="mt-2 text-sm leading-relaxed text-[#C4CAD4]">
                              {heroRound.summary}
                            </p>
                          </div>

                          <div className="space-y-2.5 rounded-2xl border border-[#415A77]/36 bg-[#0D1B2A]/85 p-4">
                            {heroRound.highlights.map((line) => (
                              <div
                                key={line}
                                className="flex items-start gap-2.5 text-xs leading-relaxed text-[#F4F1DE]"
                              >
                                <CheckCircle2
                                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#D4C4A8]"
                                  aria-hidden="true"
                                />
                                <span>{line}</span>
                              </div>
                            ))}
                          </div>

                          <div className="flex items-center justify-between gap-3 pt-1">
                            <span className="font-mono text-[11px] text-[#8FA2B6]">
                              Switch rounds above to compare quickly
                            </span>
                            <a
                              href={heroRound.anchor}
                              className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-[#D4C4A8] hover:underline"
                            >
                              Read full section
                              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                            </a>
                          </div>
                        </motion.div>
                      </AnimatePresence>
                    </div>
                  </div>
                </GlareHover>
              </HeroEntranceItem>
            </div>
          </div>
        </HeroParallaxSection>

        {/* Sticky Chapter Indicator Strip */}
        <div className="sticky top-[58px] z-30 border-b border-[#415A77]/36 bg-[#0D1B2A]/82 backdrop-blur-xl">
          <nav
            aria-label="Hackathon sections"
            className="reqwise-container flex items-center gap-1.5 overflow-x-auto py-2.5"
          >
            <span className="mr-2 shrink-0 font-mono text-[10.5px] tracking-[0.14em] text-[#8FA2B6] uppercase">
              Jump To:
            </span>
            {CHAPTER_NAV.map((item) => {
              const active = activeSection === item.id;
              return (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  className={cn(
                    "shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-all",
                    active
                      ? "border border-[#D4C4A8]/35 bg-[#1B263B] text-[#D4C4A8]"
                      : "text-[#C4CAD4] hover:bg-white/[0.04] hover:text-[#F4F1DE]"
                  )}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>
        </div>

        {/* ================================================================ */}
        {/* SECTION 2: THE PROBLEM                                           */}
        {/* ================================================================ */}
        <section
          id="problem"
          className="relative scroll-mt-28 border-b border-[#415A77]/36 py-20 lg:py-24"
        >
          <div className="reqwise-container space-y-10">
            <ScrollLifecycleBlock withBlur>
              <div className="max-w-3xl">
                <span className="text-eyebrow mb-3 block">
                  SECTION 02 · THE REAL PROBLEM WE SOLVE
                </span>
                <h2 className="type-h2 type-gap-h2 text-[#F4F1DE]">
                  Why Do Software Projects Go Wrong Before Coding Even Starts?
                </h2>
                <p className="type-body text-[#C4CAD4]">
                  In India, most freelance and startup projects begin on WhatsApp or a
                  quick phone call—not with a 20-page document. When a client writes
                  one vague line, 10 important decisions stay hidden. Both sides think
                  the other understood them, until problems explode weeks later.
                </p>
              </div>
            </ScrollLifecycleBlock>

            <ScrollLifecycleBlock withScale>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
                {PROBLEM_CAUSES.map((cause) => {
                  const Icon = cause.icon;
                  return (
                    <InteractiveSpotlightCard
                      key={cause.code}
                      spotlightColor={cause.accent}
                      className="rounded-2xl border border-[#415A77]/36 p-6"
                    >
                      <div className="mb-4 flex items-center justify-between">
                        <span className="font-mono text-[10.5px] tracking-[0.14em] text-[#D4C4A8]">
                          {cause.code} · {cause.tag}
                        </span>
                        <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#415A77]/36 bg-[#23324D] text-[#D4C4A8]">
                          <Icon className="h-4 w-4" aria-hidden="true" />
                        </div>
                      </div>
                      <h3 className="font-editorial text-lg text-[#F4F1DE]">
                        {cause.title}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-[#C4CAD4]">
                        {cause.description}
                      </p>
                    </InteractiveSpotlightCard>
                  );
                })}
              </div>
            </ScrollLifecycleBlock>

            <ScrollLifecycleBlock withBlur>
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <InteractiveSpotlightCard className="rounded-2xl border border-[#415A77]/36 p-6 lg:col-span-7">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[11px] tracking-[0.12em] text-[#D4C4A8] uppercase">
                      Everyday Real-Life Example (WhatsApp Message)
                    </span>
                    <Badge variant="neutral">Real Shop Request</Badge>
                  </div>
                  <div className="rounded-xl border border-[#415A77]/36 bg-[#0D1B2A] p-4 font-mono text-sm text-[#F4F1DE]">
                    &ldquo;Build a modern website for my clothing business with login. No
                    payment gateway. Need it ASAP.&rdquo;
                  </div>

                  <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="rounded-xl border border-[#C97B7B]/25 bg-[#2A1C24]/65 p-4">
                      <p className="font-mono text-[11px] font-semibold tracking-[0.1em] text-[#F6DDDD] uppercase">
                        What Guesswork Does (Dangerous)
                      </p>
                      <ul className="mt-2.5 space-y-1.5 text-xs leading-relaxed text-[#E6C7C7]">
                        <li>• Assumed React + MongoDB without asking</li>
                        <li>• Built online cart/checkout even though client said NO</li>
                        <li>• Guessed 1-week deadline without confirming</li>
                      </ul>
                    </div>
                    <div className="rounded-xl border border-[#D4C4A8]/30 bg-[#162829]/75 p-4">
                      <p className="font-mono text-[11px] font-semibold tracking-[0.1em] text-[#D4C4A8] uppercase">
                        What Reqwise Shows Honestly
                      </p>
                      <ul className="mt-2.5 space-y-1.5 text-xs leading-relaxed text-[#E3ECE4]">
                        <li>• Confirmed: Login (&ldquo;with login&rdquo;)</li>
                        <li>• Not Included: Payments (&ldquo;No payment gateway&rdquo;)</li>
                        <li>• Unclear: &ldquo;modern website&rdquo; &amp; &ldquo;ASAP&rdquo;</li>
                        <li>• Missing: Pages list, brand logo &amp; hosting</li>
                      </ul>
                    </div>
                  </div>
                </InteractiveSpotlightCard>

                <InteractiveSpotlightCard className="rounded-2xl border border-[#415A77]/36 p-6 lg:col-span-5">
                  <div className="mb-4 flex items-center gap-2">
                    <Users className="h-4 w-4 text-[#D4C4A8]" aria-hidden="true" />
                    <span className="font-mono text-[11px] tracking-[0.12em] text-[#D4C4A8] uppercase">
                      Who Gets Helped Every Day?
                    </span>
                  </div>
                  <div className="space-y-3">
                    {TARGET_AUDIENCES.map((aud) => (
                      <div
                        key={aud.role}
                        className="rounded-xl border border-[#415A77]/36 bg-[#1B263B]/85 px-4 py-3"
                      >
                        <p className="text-sm font-semibold text-[#F4F1DE]">
                          {aud.role}
                        </p>
                        <p className="mt-0.5 text-xs leading-relaxed text-[#C4CAD4]">
                          {aud.need}
                        </p>
                      </div>
                    ))}
                  </div>
                </InteractiveSpotlightCard>
              </div>
            </ScrollLifecycleBlock>
          </div>
        </section>

        {/* ================================================================ */}
        {/* SECTION 3: ROUND 1 - OUR PROPOSAL                                */}
        {/* ================================================================ */}
        <section
          id="round-1"
          className="relative scroll-mt-28 border-b border-[#415A77]/36 py-20 lg:py-24"
        >
          <div className="reqwise-container space-y-10">
            <ScrollLifecycleBlock withBlur>
              <div className="max-w-3xl">
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  <span className="text-eyebrow">SECTION 03 · ROUND 1 PROPOSAL</span>
                  <Badge variant="champagne">Our Original Plan</Badge>
                </div>
                <h2 className="type-h2 type-gap-h2 text-[#F4F1DE]">
                  Round 1: Our Original Idea &amp; Strict Rules
                </h2>
                <p className="type-body text-[#C4CAD4]">
                  Before writing our full app, we submitted our Round 1 plan (earlier
                  called BriefReady). Our core goal was simple: let AI save hours of
                  typing, while strict server code stops AI from making up fake details.
                </p>
              </div>
            </ScrollLifecycleBlock>

            <ScrollLifecycleBlock withScale>
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  "1. Use Only Client Words — AI cannot invent features from outside the note",
                  "2. Show Exact Proof — Every green Confirmed point links to the client's quote",
                  "3. Three Honest Buckets — Clear facts, Confusing words, and Missing info",
                  "4. Developer Has Final Say — Edit any line freely before sending to client",
                ].map((principle) => (
                  <InteractiveSpotlightCard
                    key={principle}
                    spotlightColor="#D4C4A8"
                    className="rounded-2xl border border-[#D4C4A8]/22 px-5 py-4 text-sm leading-relaxed text-[#F4F1DE]"
                  >
                    {principle}
                  </InteractiveSpotlightCard>
                ))}
              </div>
            </ScrollLifecycleBlock>

            <ScrollLifecycleBlock>
              <div className="relative overflow-hidden rounded-2xl border border-[#415A77]/36 bg-[#1B263B]/90 p-6 shadow-[0_24px_60px_-28px_rgba(5, 11, 20,0.9)] backdrop-blur-xl lg:p-8">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#D4C4A8]/40 to-transparent"
                />
                <div className="mb-6 flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                  <div>
                    <span className="font-mono text-[10.5px] tracking-[0.14em] text-[#D4C4A8] uppercase">
                      Click Each Step To See How We Planned It
                    </span>
                    <h3 className="mt-1 font-editorial text-2xl text-[#F4F1DE]">
                      Our 4-Stage Pipeline (13 Simple Steps)
                    </h3>
                  </div>

                  <div
                    role="tablist"
                    aria-label="Round 1 workflow phases"
                    className="flex flex-wrap gap-2"
                  >
                    {ROUND1_PHASES.map((phase, idx) => {
                      const active = idx === activePhase;
                      return (
                        <button
                          key={phase.phase}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => setActivePhase(idx)}
                          className={cn(
                            "cursor-pointer rounded-xl border px-3.5 py-2 font-mono text-xs transition-all",
                            active
                              ? "border-[#D4C4A8]/60 bg-[#1B263B] text-[#D4C4A8]"
                              : "border-[#415A77]/36 bg-[#1B263B] text-[#C4CAD4] hover:border-white/20 hover:text-[#F4F1DE]"
                          )}
                        >
                          {phase.phase}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <motion.div
                  key={ROUND1_PHASES[activePhase].phase}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.22 }}
                  className="grid grid-cols-1 gap-6 lg:grid-cols-12"
                >
                  <div className="rounded-2xl border border-[#D4C4A8]/25 bg-[#0D1B2A]/85 p-5 lg:col-span-5">
                    <p className="font-mono text-xs text-[#D4C4A8]">
                      {ROUND1_PHASES[activePhase].phase}
                    </p>
                    <p className="mt-1 font-editorial text-xl text-[#F4F1DE]">
                      {ROUND1_PHASES[activePhase].title}
                    </p>
                    <p className="mt-2 text-sm leading-relaxed text-[#C4CAD4]">
                      {ROUND1_PHASES[activePhase].summary}
                    </p>
                  </div>
                  <div className="space-y-2.5 lg:col-span-7">
                    {ROUND1_PHASES[activePhase].steps.map((step) => (
                      <div
                        key={step}
                        className="flex items-start gap-3 rounded-xl border border-[#415A77]/36 bg-[#1B263B]/85 px-4 py-3 text-sm text-[#F4F1DE]"
                      >
                        <CheckCircle2
                          className="mt-0.5 h-4 w-4 shrink-0 text-[#D4C4A8]"
                          aria-hidden="true"
                        />
                        <span>{step}</span>
                      </div>
                    ))}
                  </div>
                </motion.div>
              </div>
            </ScrollLifecycleBlock>

            <ScrollLifecycleBlock>
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <InteractiveSpotlightCard className="rounded-2xl border border-[#415A77]/36 p-6 lg:col-span-5">
                  <span className="font-mono text-[10.5px] tracking-[0.14em] text-[#D4C4A8] uppercase">
                    11 Planned Features
                  </span>
                  <h3 className="mt-1 font-editorial text-xl text-[#F4F1DE]">
                    What We Listed in Our Round 1 Plan
                  </h3>
                  <ul className="mt-4 space-y-2">
                    {ROUND1_FEATURES.map((feat, idx) => (
                      <li
                        key={feat}
                        className="flex items-start gap-2.5 text-sm text-[#C4CAD4]"
                      >
                        <span className="mt-0.5 font-mono text-[11px] text-[#D4C4A8]">
                          {String(idx + 1).padStart(2, "0")}
                        </span>
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </InteractiveSpotlightCard>

                <InteractiveSpotlightCard className="rounded-2xl border border-[#415A77]/36 p-6 lg:col-span-7">
                  <span className="font-mono text-[10.5px] tracking-[0.14em] text-[#D4C4A8] uppercase">
                    Why Reqwise Is Better
                  </span>
                  <h3 className="mt-1 font-editorial text-xl text-[#F4F1DE]">
                    Manual Notes vs ChatGPT vs Reqwise
                  </h3>
                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full min-w-[540px] border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#415A77]/36 font-mono text-[10.5px] text-[#C4CAD4] uppercase">
                          <th className="py-2.5 pr-3">Question</th>
                          <th className="py-2.5 px-3">Manual Notes</th>
                          <th className="py-2.5 px-3">Generic AI Chat</th>
                          <th className="py-2.5 pl-3 text-[#D4C4A8]">Reqwise</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#415A77]/30">
                        {ROUND1_ORIGINALITY.map((row) => (
                          <tr key={row.criteria}>
                            <td className="py-3 pr-3 font-medium text-[#F4F1DE]">
                              {row.criteria}
                            </td>
                            <td className="py-3 px-3 text-[#8FA2B6]">{row.manual}</td>
                            <td className="py-3 px-3 text-[#8FA2B6]">{row.genericAi}</td>
                            <td className="py-3 pl-3 font-medium text-[#F4F1DE]">
                              {row.reqwise}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </InteractiveSpotlightCard>
              </div>
            </ScrollLifecycleBlock>

            <ScrollLifecycleBlock>
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <InteractiveSpotlightCard className="rounded-2xl border border-[#415A77]/36 p-6">
                  <span className="font-mono text-[10.5px] tracking-[0.12em] text-[#D4C4A8] uppercase">
                    Problems We Expected &amp; Solved
                  </span>
                  <div className="mt-4 space-y-3">
                    {ROUND1_CHALLENGES.map((item) => (
                      <div
                        key={item.challenge}
                        className="rounded-xl border border-[#415A77]/36 bg-[#1B263B]/80 p-3.5"
                      >
                        <p className="text-sm font-medium text-[#F4F1DE]">
                          {item.challenge}
                        </p>
                        <p className="mt-1 text-xs text-[#C4CAD4]">
                          Our Fix: {item.plan}
                        </p>
                      </div>
                    ))}
                  </div>
                </InteractiveSpotlightCard>

                <InteractiveSpotlightCard className="rounded-2xl border border-[#415A77]/36 p-6">
                  <span className="font-mono text-[10.5px] tracking-[0.12em] text-[#C4CAD4] uppercase">
                    What We Kept Outside Scope (For Later)
                  </span>
                  <p className="mt-1 text-sm text-[#C4CAD4]">
                    To keep our hackathon build crisp and focused, we intentionally did
                    not include heavy enterprise tools like:
                  </p>
                  <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {ROUND1_OUT_OF_SCOPE.map((item) => (
                      <div
                        key={item}
                        className="flex items-start gap-2 rounded-xl border border-[#415A77]/36 bg-[#1B263B]/75 px-3.5 py-2.5 text-xs text-[#C4CAD4]"
                      >
                        <span className="mt-0.5 text-[#8FA2B6]">•</span>
                        <span>{item}</span>
                      </div>
                    ))}
                  </div>
                  <p className="mt-4 rounded-xl border border-[#D4C4A8]/20 bg-[#1B263B]/70 px-3.5 py-2.5 font-mono text-[11px] text-[#D4C4A8]">
                    Bonus in Round 2: In Round 1 we planned no database and no Excel export—both
                    are now built and live!
                  </p>
                </InteractiveSpotlightCard>
              </div>
            </ScrollLifecycleBlock>
          </div>
        </section>

        {/* ================================================================ */}
        {/* SECTION 4: ROUND 2 - WHAT WE BUILT                               */}
        {/* ================================================================ */}
        <section
          id="round-2"
          className="relative scroll-mt-28 border-b border-[#415A77]/36 py-20 lg:py-24"
        >
          <div className="reqwise-container space-y-10">
            <ScrollLifecycleBlock withBlur>
              <div className="max-w-3xl">
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  <span className="text-eyebrow">
                    SECTION 04 · ROUND 2 WORKING PRODUCT
                  </span>
                  <Badge variant="confirmed">Live &amp; Tested</Badge>
                </div>
                <h2 className="type-h2 type-gap-h2 text-[#F4F1DE]">
                  Round 2: What We Actually Built &amp; Shipped
                </h2>
                <p className="type-body text-[#C4CAD4]">
                  For Round 2, we built the complete working website—not slides or
                  mockups. You can paste a real client message today as a guest, or sign
                  in to save projects privately and download a ready-to-fill 5-tab
                  Excel workbook.
                </p>
              </div>
            </ScrollLifecycleBlock>

            <ScrollLifecycleBlock withScale>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {ROUND2_SHIPPED_FEATURES.map((feat) => {
                  const Icon = feat.icon;
                  return (
                    <InteractiveSpotlightCard
                      key={feat.title}
                      className="rounded-2xl border border-[#D4C4A8]/24 p-6"
                    >
                      <div className="mb-4 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#D4C4A8]/30 bg-[#1B263B] text-[#D4C4A8]">
                            <Icon className="h-5 w-5" aria-hidden="true" />
                          </div>
                          <span className="font-mono text-[10.5px] tracking-[0.14em] text-[#C4CAD4]">
                            {feat.index} · {feat.tag}
                          </span>
                        </div>
                        <Badge variant="confirmed">{feat.badge}</Badge>
                      </div>
                      <h3 className="font-editorial text-xl text-[#F4F1DE]">
                        {feat.title}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-[#C4CAD4]">
                        {feat.description}
                      </p>
                    </InteractiveSpotlightCard>
                  );
                })}
              </div>
            </ScrollLifecycleBlock>

            {/* Interactive Traceability Example */}
            <ScrollLifecycleBlock withBlur>
              <GlareHover
                width="100%"
                height="auto"
                background="transparent"
                borderRadius="20px"
                borderColor="rgba(212, 196, 168, 0.28)"
                glareColor="#D4C4A8"
                glareOpacity={0.14}
                rimGlint={true}
                mode="hover"
              >
                <div className="relative overflow-hidden rounded-[20px] border border-[#D4C4A8]/28 bg-[#0D1B2A]/92 p-6 backdrop-blur-xl lg:p-8">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#D4C4A8]/55 to-transparent"
                  />
                  <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <span className="font-mono text-[10.5px] tracking-[0.14em] text-[#D4C4A8] uppercase">
                        Try Clicking Any Card On The Right
                      </span>
                      <h3 className="mt-1 font-editorial text-2xl text-[#F4F1DE]">
                        Live Example: Portfolio Site Request (Real Output)
                      </h3>
                    </div>
                    <Link
                      href="/workspace/new?example=clothing"
                      className={buttonVariants({
                        variant: "outline-accent",
                        size: "sm",
                      })}
                    >
                      <span>Test Real Workspace</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>

                  <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                    <div className="rounded-2xl border border-[#415A77]/36 bg-[#0D1B2A] p-5 lg:col-span-5">
                      <p className="mb-2.5 font-mono text-[10.5px] tracking-[0.12em] text-[#8FA2B6] uppercase">
                        Client&apos;s Exact Original Message
                      </p>
                      <p className="text-sm leading-[1.85] text-[#F4F1DE]">
                        Build a five-page{" "}
                        <span
                          className={cn(
                            "rounded px-1.5 py-0.5 transition-colors",
                            selectedSample.id === "REQ-09"
                              ? "border border-[#D4C4A8] bg-[#D4C4A8]/22 text-[#F4F1DE]"
                              : "bg-[#D4C4A8]/12 text-[#D4C4A8]"
                          )}
                        >
                          portfolio website
                        </span>{" "}
                        with{" "}
                        <span
                          className={cn(
                            "rounded px-1.5 py-0.5 transition-colors",
                            selectedSample.id === "REQ-01"
                              ? "border border-[#D4C4A8] bg-[#D4C4A8]/25 text-white"
                              : "bg-[#D4C4A8]/12 text-[#E2D5BE]"
                          )}
                        >
                          Home, About, Projects, Contact and Resume pages
                        </span>
                        . I will provide all content and images.{" "}
                        <span
                          className={cn(
                            "rounded px-1.5 py-0.5 transition-colors",
                            selectedSample.id === "REQ-08"
                              ? "border border-[#D4C4A8] bg-[#D4C4A8]/25 text-white"
                              : "bg-[#D4C4A8]/12 text-[#E2D5BE]"
                          )}
                        >
                          Deliver it by 20 December
                        </span>
                        .
                      </p>

                      <div className="mt-5 rounded-xl border border-[#415A77]/36 bg-[#1B263B] p-3.5">
                        <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                          <span className="text-[#D4C4A8]">{selectedSample.id}</span>
                          <span className="text-[#C4CAD4]">{selectedSample.span}</span>
                        </div>
                        <p className="mt-1.5 text-xs text-[#C4CAD4]">
                          {selectedSample.explanation}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-7">
                      {ROUND2_EVIDENCE_SAMPLE.items.map((item) => {
                        const isSelected = item.id === selectedSample.id;
                        const badgeVariant =
                          item.status === "Confirmed"
                            ? "confirmed"
                            : item.status === "Unclear"
                              ? "unclear"
                              : "missing";
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => setSelectedSampleId(item.id)}
                            className={cn(
                              "cursor-pointer rounded-2xl border p-4 text-left transition-all",
                              isSelected
                                ? "border-[#D4C4A8]/55 bg-[#1B263B]/75"
                                : "border-[#415A77]/36 bg-[#1B263B]/85 hover:border-white/20"
                            )}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-[11px] text-[#C4CAD4]">
                                {item.id}
                              </span>
                              <Badge variant={badgeVariant}>{item.status}</Badge>
                            </div>
                            <p className="mt-2 text-sm font-semibold text-[#F4F1DE]">
                              {item.title}
                            </p>
                            <p className="mt-1.5 font-mono text-[11px] text-[#8FA2B6]">
                              {item.quote ? `"${item.quote}"` : "No quote in client note"}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </GlareHover>
            </ScrollLifecycleBlock>

            <ScrollLifecycleBlock>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                {[
                  {
                    icon: FileText,
                    label: "11-Section Project Brief",
                    text: "Clean sections covering Summary, Confirmed Work, Not Included, Missing Info, Tasks & Deadline. Anything the client never said shows 'To be confirmed'—never fake info.",
                  },
                  {
                    icon: HelpCircle,
                    label: "Questions Ready to Ask Client",
                    text: "Every Missing or Unclear point becomes a polite High/Medium/Low question you can copy in one click and paste straight into WhatsApp or email.",
                  },
                  {
                    icon: FileSpreadsheet,
                    label: "5-Sheet Excel Workbook (.XLSX)",
                    text: "Downloads a neat Excel file with yellow reply boxes for the client, plus Overview, Confirmed Requirements, Deliverables Checklist, and Quote Proof sheet.",
                  },
                ].map((card) => {
                  const Icon = card.icon;
                  return (
                    <InteractiveSpotlightCard
                      key={card.label}
                      className="rounded-2xl border border-[#415A77]/36 p-6"
                    >
                      <Icon className="h-5 w-5 text-[#D4C4A8]" aria-hidden="true" />
                      <h3 className="mt-3 font-editorial text-lg text-[#F4F1DE]">
                        {card.label}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-[#C4CAD4]">
                        {card.text}
                      </p>
                    </InteractiveSpotlightCard>
                  );
                })}
              </div>
            </ScrollLifecycleBlock>
          </div>
        </section>

        {/* ================================================================ */}
        {/* SECTION 5: ROUND 1 vs ROUND 2 COMPARISON                         */}
        {/* ================================================================ */}
        <section
          id="comparison"
          className="relative scroll-mt-28 border-b border-[#415A77]/36 py-20 lg:py-24"
        >
          <div className="reqwise-container space-y-8">
            <ScrollLifecycleBlock withBlur>
              <div className="max-w-3xl">
                <span className="text-eyebrow mb-3 block">
                  SECTION 05 · PLAN VS REALITY
                </span>
                <h2 className="type-h2 type-gap-h2 text-[#F4F1DE]">
                  Round 1 Plan vs. Round 2 Built Product
                </h2>
                <p className="type-body text-[#C4CAD4]">
                  An honest look at what we proposed in Round 1 versus how much more we
                  built and tested in Round 2.
                </p>
              </div>
            </ScrollLifecycleBlock>

            <ScrollLifecycleBlock>
              <div className="relative overflow-hidden rounded-2xl border border-[#415A77]/36 bg-[#1B263B]/92 shadow-[0_24px_60px_-28px_rgba(5, 11, 20,0.85)] backdrop-blur-xl">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#D4C4A8]/40 to-transparent"
                />
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-[#415A77]/36 bg-[#1B263B] font-mono text-[11px] tracking-[0.1em] text-[#C4CAD4] uppercase">
                        <th className="px-5 py-4">Part of App</th>
                        <th className="px-5 py-4 text-[#D4C4A8]">Round 1 (Planned)</th>
                        <th className="px-5 py-4 text-[#D4C4A8]">
                          Round 2 (Delivered)
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#415A77]/30">
                      {ROUND2_COMPARISON.map((row) => (
                        <tr key={row.dimension} className="hover:bg-white/[0.02]">
                          <td className="px-5 py-4 font-semibold text-[#F4F1DE]">
                            {row.dimension}
                          </td>
                          <td className="px-5 py-4 text-[#C4CAD4]">{row.round1}</td>
                          <td className="px-5 py-4 text-[#F4F1DE]">{row.round2}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </ScrollLifecycleBlock>
          </div>
        </section>

        {/* ================================================================ */}
        {/* SECTION 6: ROUND 3 - THREE MAJOR COMMITMENTS                    */}
        {/* ================================================================ */}
        <section
          id="round-3"
          className="relative scroll-mt-28 border-b border-[#415A77]/36 py-20 lg:py-24"
        >
          <div className="reqwise-container space-y-10">
            <ScrollLifecycleBlock withBlur>
              <div className="max-w-3xl">
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  <span className="text-eyebrow">
                    SECTION 06 · ROUND 3 DELIVERED
                  </span>
                  <Badge variant="confirmed">
                    <CheckCircle2
                      className="h-3 w-3 text-[#9DB3A0]"
                      aria-hidden="true"
                    />
                    DELIVERED IN ROUND 3
                  </Badge>
                </div>
                <h2 className="type-h2 type-gap-h2 text-[#F4F1DE]">
                  Three Major Round 3 Commitments — Now Delivered
                </h2>
                <p className="type-body text-[#C4CAD4]">
                  Every commitment we outlined for Round 3 has now been built,
                  verified, and delivered on{" "}
                  <code className="font-mono text-xs text-[#D4C4A8]">
                    origin/round3-dev
                  </code>
                  : evidence-backed verification, collaborative conflict
                  resolution, deterministic readiness scoring, and reconciled
                  exports.
                </p>
              </div>
            </ScrollLifecycleBlock>

            <ScrollLifecycleBlock withScale className="space-y-6">
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                {ROUND3_COMMITMENTS.map((promise) => {
                  const Icon = promise.icon;
                  return (
                    <InteractiveSpotlightCard
                      key={promise.number}
                      spotlightColor="#778D7A"
                      intensity={0.18}
                      className="flex flex-col justify-between rounded-[24px] border border-[#778D7A]/40 bg-gradient-to-b from-[#1B263B]/92 to-[#0D1B2A]/94 p-6"
                    >
                      <div>
                        <div className="mb-4 flex items-center justify-between gap-2">
                          <span className="font-mono text-2xl font-bold text-[#D4C4A8]">
                            {promise.number}
                          </span>
                          <Badge variant="confirmed">
                            <CheckCircle2
                              className="h-3 w-3 text-[#9DB3A0]"
                              aria-hidden="true"
                            />
                            DELIVERED IN ROUND 3
                          </Badge>
                        </div>

                        <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl border border-[#778D7A]/38 bg-[#162829] text-[#9DB3A0]">
                          <Icon className="h-5 w-5" aria-hidden="true" />
                        </div>

                        <h3 className="font-editorial text-xl leading-snug text-[#F4F1DE]">
                          {promise.promiseTitle}
                        </h3>
                        <p className="mt-2.5 text-sm leading-relaxed text-[#C4CAD4]">
                          {promise.summary}
                        </p>

                        <ul className="mt-4 space-y-2 border-t border-[#415A77]/36 pt-4">
                          {promise.points.map((pt) => (
                            <li
                              key={pt}
                              className="flex items-start gap-2.5 text-xs leading-relaxed text-[#F4F1DE]"
                            >
                              <CheckCircle2
                                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#9DB3A0]"
                                aria-hidden="true"
                              />
                              <span>{pt}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="mt-5 rounded-xl border border-[#415A77]/40 bg-[#1B263B]/85 px-3.5 py-2.5 font-mono text-[10.5px] text-[#C4CAD4]">
                        {promise.pdfAnchor}
                      </div>
                    </InteractiveSpotlightCard>
                  );
                })}
              </div>

              <div className="rounded-2xl border border-[#415A77]/38 bg-[#0D1B2A]/88 p-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-semibold tracking-[0.06em] text-[#D4C4A8] uppercase">
                    Verified Phase 15.1 Delivery Record
                  </span>
                  <span className="font-mono text-[11px] text-[#9DB3A0]">
                    4 logical commits pushed to origin/round3-dev
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {ROUND3_VERIFICATION_STATS.map((item) => (
                    <div
                      key={item.label}
                      className="rounded-xl border border-[#415A77]/34 bg-[#1B263B]/75 px-3.5 py-2.5"
                    >
                      <span className="block font-mono text-[10.5px] text-[#8FA2B6]">
                        {item.label}
                      </span>
                      <span className="mt-0.5 block text-xs font-medium text-[#F4F1DE]">
                        {item.value}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </ScrollLifecycleBlock>
          </div>
        </section>

        {/* ================================================================ */}
        {/* SECTION 7: TECHNOLOGY & ARCHITECTURE                             */}
        {/* ================================================================ */}
        <section
          id="architecture"
          className="relative scroll-mt-28 border-b border-[#415A77]/36 py-20 lg:py-24"
        >
          <div className="reqwise-container space-y-10">
            <ScrollLifecycleBlock withBlur>
              <div className="max-w-3xl">
                <span className="text-eyebrow mb-3 block">
                  SECTION 07 · HOW IT WORKS INSIDE
                </span>
                <h2 className="type-h2 type-gap-h2 text-[#F4F1DE]">
                  8 Simple Steps Behind the Scenes (Tech Stack)
                </h2>
                <p className="type-body text-[#C4CAD4]">
                  Every message travels cleanly through safety checks, Google Gemini
                  AI, our quote verifier, and private database saving before giving you
                  your brief and Excel sheet.
                </p>
              </div>
            </ScrollLifecycleBlock>

            <ScrollLifecycleBlock withScale>
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
                {ARCHITECTURE_LAYERS.map((layer) => (
                  <InteractiveSpotlightCard
                    key={layer.step}
                    className="rounded-2xl border border-[#415A77]/36 p-5"
                  >
                    <div className="mb-2 flex items-center justify-between">
                      <span className="font-mono text-[11px] font-semibold text-[#D4C4A8]">
                        STEP {layer.step}
                      </span>
                      <span className="h-1.5 w-1.5 rounded-full bg-[#D4C4A8]/75" />
                    </div>
                    <p className="text-sm font-semibold text-[#F4F1DE]">
                      {layer.name}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-[#C4CAD4]">
                      {layer.detail}
                    </p>
                  </InteractiveSpotlightCard>
                ))}
              </div>
            </ScrollLifecycleBlock>

            <ScrollLifecycleBlock>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {TECH_STACK_GROUPS.map((group) => {
                  const Icon = group.icon;
                  return (
                    <InteractiveSpotlightCard
                      key={group.category}
                      className="rounded-2xl border border-[#415A77]/36 p-5"
                    >
                      <div className="mb-3 flex items-center gap-2.5">
                        <Icon className="h-4 w-4 text-[#D4C4A8]" aria-hidden="true" />
                        <h3 className="font-editorial text-base text-[#F4F1DE]">
                          {group.category}
                        </h3>
                      </div>
                      <ul className="space-y-2 text-xs text-[#C4CAD4]">
                        {group.items.map((item) => (
                          <li key={item} className="flex items-start gap-2">
                            <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[#D4C4A8]" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </InteractiveSpotlightCard>
                  );
                })}
              </div>
            </ScrollLifecycleBlock>
          </div>
        </section>

        {/* ================================================================ */}
        {/* SECTION 8: PRODUCT WORKFLOW (9 STEPS)                            */}
        {/* ================================================================ */}
        <section
          id="workflow"
          className="relative scroll-mt-28 border-b border-[#415A77]/36 py-20 lg:py-24"
        >
          <div className="reqwise-container space-y-10">
            <ScrollLifecycleBlock withBlur>
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div className="max-w-3xl">
                  <span className="text-eyebrow mb-3 block">
                    SECTION 08 · HOW A USER USES REQWISE
                  </span>
                  <h2 className="type-h2 type-gap-h2 text-[#F4F1DE]">
                    9 Easy Steps from WhatsApp Note to Client Sign-Off
                  </h2>
                  <p className="type-body text-[#C4CAD4]">
                    Want to see it live right now? Try our ready-made Clothing Shop
                    example—no login required!
                  </p>
                </div>
                <Link
                  href="/workspace/new?example=clothing"
                  className={buttonVariants({ variant: "primary", size: "md" })}
                >
                  <span>Try Clothing Shop Example</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </ScrollLifecycleBlock>

            <ScrollLifecycleBlock withScale>
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                {PRODUCT_WORKFLOW_STEPS.map((step) => (
                  <InteractiveSpotlightCard
                    key={step.num}
                    className="flex items-start gap-3.5 rounded-2xl border border-[#415A77]/36 p-5"
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#D4C4A8]/35 bg-[#1B263B] font-mono text-xs font-semibold text-[#D4C4A8]">
                      {step.num}
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-[#F4F1DE]">
                        {step.title}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-[#C4CAD4]">
                        {step.detail}
                      </p>
                    </div>
                  </InteractiveSpotlightCard>
                ))}
              </div>
            </ScrollLifecycleBlock>
          </div>
        </section>

        {/* ================================================================ */}
        {/* SECTION 9: FINAL SHOWCASE - TEAM DEPLOY_OR_DIE & LINKS           */}
        {/* ================================================================ */}
        <section id="team" className="relative scroll-mt-28 py-20 lg:py-24">
          <div className="reqwise-container">
            <ScrollLifecycleBlock withBlur>
              <GlareHover
                width="100%"
                height="auto"
                background="transparent"
                borderRadius="28px"
                borderColor="rgba(212, 196, 168, 0.28)"
                glareColor="#D4C4A8"
                glareOpacity={0.14}
                rimGlint={true}
                mode="hover"
              >
                <div className="relative overflow-hidden rounded-[28px] border border-[#D4C4A8]/30 bg-gradient-to-br from-[#1B263B]/92 via-[#0D1B2A]/95 to-[#1B263B]/92 p-7 lg:p-10">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#D4C4A8]/55 to-transparent"
                  />
                  <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
                    <div className="space-y-4 lg:col-span-5">
                      <div className="inline-flex items-center gap-2 rounded-full border border-[#D4C4A8]/30 bg-[#1B263B] px-3 py-1 font-mono text-[10.5px] tracking-[0.12em] text-[#D4C4A8] uppercase">
                        <Rocket className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Team Deploy_or_Die · Pune</span>
                      </div>
                      <h2 className="type-h2 text-[#F4F1DE]">
                        Turn Vague Requests Into Clear Requirements.
                      </h2>
                      <p className="type-body-sm leading-relaxed text-[#C4CAD4]">
                        Built with care by students from Vishwakarma Institute of
                        Technology (VIT) Pune and MIT-ADT University Pune so clients
                        and developers never suffer from unclear project scopes again.
                      </p>

                      <div className="flex flex-wrap gap-3 pt-2">
                        <Link
                          href="/workspace/new"
                          className={buttonVariants({
                            variant: "primary",
                            size: "md",
                          })}
                        >
                          <span>Open Reqwise Workspace</span>
                          <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        </Link>
                        <a
                          href="https://reqwise-analyser.vercel.app/"
                          target="_blank"
                          rel="noopener noreferrer"
                          className={buttonVariants({
                            variant: "outline-accent",
                            size: "md",
                          })}
                        >
                          <span>Live Product</span>
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        </a>
                        <a
                          href="https://github.com/sanshrey7273-eng/Reqwise"
                          target="_blank"
                          rel="noopener noreferrer"
                          className={buttonVariants({
                            variant: "secondary",
                            size: "md",
                          })}
                        >
                          <GitBranch className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>GitHub Code</span>
                        </a>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:col-span-7">
                      {TEAM_MEMBERS.map((member) => (
                        <InteractiveSpotlightCard
                          key={member.name}
                          className="rounded-2xl border border-[#415A77]/36 p-4"
                        >
                          <p className="font-editorial text-lg text-[#F4F1DE]">
                            {member.name}
                          </p>
                          <p className="mt-0.5 text-xs font-medium text-[#D4C4A8]">
                            {member.role}
                          </p>
                          <p className="mt-2 flex items-center gap-1.5 text-[11.5px] text-[#D4C4A8]">
                            <GraduationCap
                              className="h-3.5 w-3.5 shrink-0"
                              aria-hidden="true"
                            />
                            <span>{member.college}</span>
                          </p>
                          <p className="mt-2 text-xs leading-relaxed text-[#C4CAD4]">
                            {member.focus}
                          </p>
                        </InteractiveSpotlightCard>
                      ))}
                    </div>
                  </div>
                </div>
              </GlareHover>
            </ScrollLifecycleBlock>
          </div>
        </section>
      </div>
    </MotionConfig>
  );
}
