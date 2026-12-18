import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

const DEMO_PROJECT_TITLE = "Meridian Health & Booking Portal (Judge Demo)";
const JUDGE_FULL_NAME = "Reqwise Judge Demo";

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim();
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

function buildOffset(text, quote) {
  const start = text.indexOf(quote);
  if (start < 0) {
    throw new Error(`Quote not found in message text: "${quote}"`);
  }
  return { quote, start, end: start + quote.length };
}

async function findUserByEmail(adminClient, email) {
  const normalized = email.trim().toLowerCase();
  let page = 1;
  while (page <= 20) {
    const { data, error } = await adminClient.auth.admin.listUsers({
      page,
      perPage: 100,
    });
    if (error) throw new Error(`listUsers failed: ${error.message}`);
    const users = data?.users ?? [];
    const found = users.find(
      (u) => (u.email ?? "").trim().toLowerCase() === normalized
    );
    if (found) return found;
    if (users.length < 100) break;
    page += 1;
  }
  return null;
}

async function main() {
  loadEnvLocal();

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const publishableKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
  const secretKey =
    process.env.SUPABASE_SECRET_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const judgeEmail = (
    process.env.REQWISE_JUDGE_DEMO_EMAIL?.trim() || "judge@reqwise.app"
  ).toLowerCase();
  const judgePassword = process.env.REQWISE_JUDGE_DEMO_PASSWORD?.trim();

  if (!url || !publishableKey || !secretKey || !judgePassword) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY, or REQWISE_JUDGE_DEMO_PASSWORD."
    );
  }

  const admin = createClient(url, secretKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  // 1. Idempotent Supabase Auth Admin user creation / synchronization
  const existingUser = await findUserByEmail(admin, judgeEmail);
  let judgeUser;
  if (!existingUser) {
    const { data, error } = await admin.auth.admin.createUser({
      email: judgeEmail,
      password: judgePassword,
      email_confirm: true,
      app_metadata: {
        role: "judge",
        is_demo_judge: true,
      },
      user_metadata: {
        full_name: JUDGE_FULL_NAME,
      },
    });
    if (error || !data.user) {
      throw new Error(error?.message || "Failed to create judge auth user.");
    }
    judgeUser = data.user;
    console.log(`Created judge user ${judgeUser.id}`);
  } else {
    const { data, error } = await admin.auth.admin.updateUserById(
      existingUser.id,
      {
        password: judgePassword,
        email_confirm: true,
        app_metadata: {
          ...(existingUser.app_metadata ?? {}),
          role: "judge",
          is_demo_judge: true,
        },
        user_metadata: {
          ...(existingUser.user_metadata ?? {}),
          full_name: JUDGE_FULL_NAME,
        },
      }
    );
    if (error || !data.user) {
      throw new Error(error?.message || "Failed to update judge auth user.");
    }
    judgeUser = data.user;
    console.log(`Synchronized existing judge user ${judgeUser.id}`);
  }

  await admin
    .from("profiles")
    .upsert(
      { id: judgeUser.id, full_name: JUDGE_FULL_NAME },
      { onConflict: "id" }
    );

  // 2. Verify real client-side signInWithPassword + standard RLS session
  const judgeClient = createClient(url, publishableKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: signInData, error: signInError } =
    await judgeClient.auth.signInWithPassword({
      email: judgeEmail,
      password: judgePassword,
    });
  if (signInError || !signInData.session || !signInData.user) {
    throw new Error(
      signInError?.message || "Judge signInWithPassword verification failed."
    );
  }
  console.log(
    `Verified real auth sign-in for ${signInData.user.email} (app_metadata.role=${signInData.user.app_metadata?.role})`
  );

  // 3. Verify isolation: judgeClient only sees its own projects under RLS
  const { data: existingProjects, error: listErr } = await judgeClient
    .from("projects")
    .select("id, title, user_id")
    .order("updated_at", { ascending: false });

  if (listErr) {
    throw new Error(`Failed to list judge projects: ${listErr.message}`);
  }

  const foreignProjects = (existingProjects ?? []).filter(
    (p) => p.user_id !== judgeUser.id
  );
  if (foreignProjects.length > 0) {
    throw new Error("SECURITY VIOLATION: Foreign projects visible under RLS.");
  }

  const alreadySeeded = (existingProjects ?? []).find(
    (p) => p.title === DEMO_PROJECT_TITLE
  );
  if (alreadySeeded) {
    console.log(
      `Judge demo project already seeded (${alreadySeeded.id}). Skipping duplicate seed.`
    );
    return;
  }

  // 4. Construct realistic multi-message healthcare portal demo project
  const msg1Body =
    "Build a patient appointment portal for Meridian Health with role-based login, interactive appointment calendar, automated SMS reminders, and online card payments. Target launch is March 15, 2027 within a fixed budget of $18,000. Do not store raw credit card numbers on our servers. Patient portal pages must load within 3 seconds on broadband.";
  const msg2Body =
    "Follow-up after clinic leadership review: skip automated SMS reminders for Launch v1 to control messaging costs, and move target launch earlier to February 10, 2027 within the same $18,000 budget. Please confirm if clinic staff need a dedicated schedule export view.";

  const evRoleLogin = buildOffset(msg1Body, "role-based login");
  const evCalendar = buildOffset(msg1Body, "interactive appointment calendar");
  const evSmsMsg1 = buildOffset(msg1Body, "automated SMS reminders");
  const evPayments = buildOffset(msg1Body, "online card payments");
  const evDeadlineMsg1 = buildOffset(msg1Body, "March 15, 2027");
  const evBudget = buildOffset(msg1Body, "fixed budget of $18,000");
  const evCardExclusion = buildOffset(
    msg1Body,
    "Do not store raw credit card numbers on our servers"
  );
  const evPerf = buildOffset(msg1Body, "load within 3 seconds");

  const evSmsMsg2 = buildOffset(
    msg2Body,
    "skip automated SMS reminders for Launch v1"
  );
  const evDeadlineMsg2 = buildOffset(msg2Body, "February 10, 2027");
  const evStaffExport = buildOffset(
    msg2Body,
    "clinic staff need a dedicated schedule export view"
  );

  const messages = [
    {
      id: "msg-1",
      sequenceNumber: 1,
      label: "Initial Client Brief",
      sourceType: "original_request",
      body: msg1Body,
      analysisStatus: "analyzed",
    },
    {
      id: "msg-2",
      sequenceNumber: 2,
      label: "Leadership Follow-Up",
      sourceType: "follow_up_email",
      body: msg2Body,
      analysisStatus: "analyzed",
    },
  ];

  const requirements = [
    {
      id: "req-auth",
      category: "features",
      title: "Role-Based Patient & Staff Login",
      description:
        "Provide authenticated role-based login for Meridian Health patients and clinic staff.",
      status: "confirmed",
      evidenceQuote: evRoleLogin.quote,
      evidenceStart: evRoleLogin.start,
      evidenceEnd: evRoleLogin.end,
      verificationStatus: "verified",
      explanation: "Explicitly stated in Message 1.",
      sourceMessageId: "msg-1",
      provenanceType: "original_request",
      evidenceReferences: [
        {
          messageId: "msg-1",
          messageSequence: 1,
          messageLabel: "Initial Client Brief",
          evidenceQuote: evRoleLogin.quote,
          evidenceStart: evRoleLogin.start,
          evidenceEnd: evRoleLogin.end,
          verificationStatus: "verified",
        },
      ],
    },
    {
      id: "req-calendar",
      category: "features",
      title: "Interactive Appointment Calendar",
      description:
        "Include an interactive calendar for scheduling and managing patient appointments.",
      status: "confirmed",
      evidenceQuote: evCalendar.quote,
      evidenceStart: evCalendar.start,
      evidenceEnd: evCalendar.end,
      verificationStatus: "verified",
      explanation: "Explicitly requested in Message 1.",
      sourceMessageId: "msg-1",
      provenanceType: "original_request",
      evidenceReferences: [
        {
          messageId: "msg-1",
          messageSequence: 1,
          messageLabel: "Initial Client Brief",
          evidenceQuote: evCalendar.quote,
          evidenceStart: evCalendar.start,
          evidenceEnd: evCalendar.end,
          verificationStatus: "verified",
        },
      ],
    },
    {
      id: "req-payments",
      category: "features",
      title: "Online Card Payments",
      description:
        "Support online credit/debit card checkout without persisting raw cardholder numbers.",
      status: "confirmed",
      evidenceQuote: evPayments.quote,
      evidenceStart: evPayments.start,
      evidenceEnd: evPayments.end,
      verificationStatus: "verified",
      explanation: "Explicitly stated in Message 1.",
      sourceMessageId: "msg-1",
      provenanceType: "original_request",
      evidenceReferences: [
        {
          messageId: "msg-1",
          messageSequence: 1,
          messageLabel: "Initial Client Brief",
          evidenceQuote: evPayments.quote,
          evidenceStart: evPayments.start,
          evidenceEnd: evPayments.end,
          verificationStatus: "verified",
        },
      ],
    },
    {
      id: "req-card-exclusion",
      category: "exclusions",
      title: "Exclude Server-Side Raw Card Storage",
      description:
        "Raw credit card numbers must never be stored on application servers.",
      status: "confirmed",
      isExclusion: true,
      evidenceQuote: evCardExclusion.quote,
      evidenceStart: evCardExclusion.start,
      evidenceEnd: evCardExclusion.end,
      verificationStatus: "verified",
      explanation: "Explicit security boundary stated in Message 1.",
      sourceMessageId: "msg-1",
      provenanceType: "original_request",
      evidenceReferences: [
        {
          messageId: "msg-1",
          messageSequence: 1,
          messageLabel: "Initial Client Brief",
          evidenceQuote: evCardExclusion.quote,
          evidenceStart: evCardExclusion.start,
          evidenceEnd: evCardExclusion.end,
          verificationStatus: "verified",
        },
      ],
    },
    {
      id: "req-performance",
      category: "constraints",
      title: "Portal Page Load Speed (Within 3 Seconds)",
      description:
        "Patient portal views must load within 3 seconds on standard broadband connections.",
      status: "confirmed",
      evidenceQuote: evPerf.quote,
      evidenceStart: evPerf.start,
      evidenceEnd: evPerf.end,
      verificationStatus: "verified",
      explanation: "Exact inclusive threshold ('within 3 seconds') verified in Message 1.",
      sourceMessageId: "msg-1",
      provenanceType: "original_request",
      evidenceReferences: [
        {
          messageId: "msg-1",
          messageSequence: 1,
          messageLabel: "Initial Client Brief",
          evidenceQuote: evPerf.quote,
          evidenceStart: evPerf.start,
          evidenceEnd: evPerf.end,
          verificationStatus: "verified",
        },
      ],
    },
    {
      id: "req-budget",
      category: "budget",
      title: "Fixed Project Budget ($18,000)",
      description:
        "Deliver Launch v1 within the confirmed fixed ceiling of $18,000.",
      status: "confirmed",
      evidenceQuote: evBudget.quote,
      evidenceStart: evBudget.start,
      evidenceEnd: evBudget.end,
      verificationStatus: "verified",
      explanation: "Fixed $18,000 ceiling confirmed across both messages.",
      sourceMessageId: "msg-1",
      provenanceType: "original_request",
      evidenceReferences: [
        {
          messageId: "msg-1",
          messageSequence: 1,
          messageLabel: "Initial Client Brief",
          evidenceQuote: evBudget.quote,
          evidenceStart: evBudget.start,
          evidenceEnd: evBudget.end,
          verificationStatus: "verified",
        },
      ],
    },
    {
      id: "req-sms-conflict",
      category: "scope",
      title: "Automated SMS Reminders for Launch v1",
      description:
        "Disputed feature: Message 1 includes automated SMS reminders, whereas Message 2 skips them for Launch v1.",
      status: "unclear",
      evidenceQuote: evSmsMsg2.quote,
      evidenceStart: evSmsMsg2.start,
      evidenceEnd: evSmsMsg2.end,
      verificationStatus: "verified",
      explanation:
        "Client follow-up contradicts initial brief on automated SMS reminders.",
      sourceMessageId: "msg-2",
      provenanceType: "client_message",
      evidenceReferences: [
        {
          messageId: "msg-2",
          messageSequence: 2,
          messageLabel: "Leadership Follow-Up",
          evidenceQuote: evSmsMsg2.quote,
          evidenceStart: evSmsMsg2.start,
          evidenceEnd: evSmsMsg2.end,
          verificationStatus: "verified",
        },
        {
          messageId: "msg-1",
          messageSequence: 1,
          messageLabel: "Initial Client Brief",
          evidenceQuote: evSmsMsg1.quote,
          evidenceStart: evSmsMsg1.start,
          evidenceEnd: evSmsMsg1.end,
          verificationStatus: "verified",
        },
      ],
    },
    {
      id: "req-deadline-conflict",
      category: "timeline",
      title: "Launch Target Date Reconciliation",
      description:
        "Disputed deadline: Message 1 requests March 15, 2027, whereas Message 2 pulls launch forward to February 10, 2027.",
      status: "unclear",
      evidenceQuote: evDeadlineMsg2.quote,
      evidenceStart: evDeadlineMsg2.start,
      evidenceEnd: evDeadlineMsg2.end,
      verificationStatus: "verified",
      explanation: "Launch date changed between Message 1 and Message 2.",
      sourceMessageId: "msg-2",
      provenanceType: "client_message",
      evidenceReferences: [
        {
          messageId: "msg-2",
          messageSequence: 2,
          messageLabel: "Leadership Follow-Up",
          evidenceQuote: evDeadlineMsg2.quote,
          evidenceStart: evDeadlineMsg2.start,
          evidenceEnd: evDeadlineMsg2.end,
          verificationStatus: "verified",
        },
        {
          messageId: "msg-1",
          messageSequence: 1,
          messageLabel: "Initial Client Brief",
          evidenceQuote: evDeadlineMsg1.quote,
          evidenceStart: evDeadlineMsg1.start,
          evidenceEnd: evDeadlineMsg1.end,
          verificationStatus: "verified",
        },
      ],
    },
    {
      id: "req-staff-export",
      category: "features",
      title: "Staff Dedicated Schedule Export View",
      description:
        "Clarify whether clinic staff require CSV/PDF schedule export in Launch v1.",
      status: "unclear",
      evidenceQuote: evStaffExport.quote,
      evidenceStart: evStaffExport.start,
      evidenceEnd: evStaffExport.end,
      verificationStatus: "verified",
      explanation: "Raised as an open question in Message 2.",
      sourceMessageId: "msg-2",
      provenanceType: "client_message",
      evidenceReferences: [
        {
          messageId: "msg-2",
          messageSequence: 2,
          messageLabel: "Leadership Follow-Up",
          evidenceQuote: evStaffExport.quote,
          evidenceStart: evStaffExport.start,
          evidenceEnd: evStaffExport.end,
          verificationStatus: "verified",
        },
      ],
    },
    {
      id: "req-hosting-compliance",
      category: "constraints",
      title: "Cloud Hosting Region & Healthcare Compliance",
      description:
        "Confirm hosting provider, regional data residency, and HIPAA/compliance expectations.",
      status: "missing",
      evidenceQuote: null,
      evidenceStart: null,
      evidenceEnd: null,
      verificationStatus: "verified",
      explanation: "Not specified in either client message.",
      provenanceType: "original_request",
    },
    {
      id: "req-design-assets",
      category: "design",
      title: "UI Branding & Design Guidelines",
      description:
        "Confirm Meridian Health logo files, typography, and brand palette requirements.",
      status: "missing",
      evidenceQuote: null,
      evidenceStart: null,
      evidenceEnd: null,
      verificationStatus: "verified",
      explanation: "No brand assets or visual design references supplied yet.",
      provenanceType: "original_request",
    },
  ];

  const brief = {
    projectOverview:
      "Meridian Health seeks a patient appointment portal featuring role-based login, interactive scheduling, and tokenized online card payments within an $18,000 fixed budget and <= 3-second page load target.",
    objective:
      "Launch an evidence-verified patient booking portal for Meridian Health while reconciling v1 SMS reminders and final launch date.",
    confirmedScope: [
      "Role-based login for patients and clinic staff",
      "Interactive patient appointment calendar",
      "Tokenized online card payments ($18,000 fixed budget)",
    ],
    functionalRequirements: [
      "Role-based Patient & Staff Authentication",
      "Interactive Appointment Calendar",
      "Online Card Payment Integration (tokenized gateway only)",
    ],
    designRequirements: ["To be confirmed — awaiting Meridian Health branding assets."],
    constraintsAndExclusions: [
      "Do not store raw credit card numbers on application servers.",
      "Patient portal pages must load within 3 seconds on broadband.",
      "Fixed budget cap of $18,000.",
    ],
    timeline:
      "[CONFLICT PENDING] Message 1 states March 15, 2027 vs Message 2 states February 10, 2027.",
    responsibilities: "To be confirmed — awaiting hosting & content sign-off.",
    contentOwnership: "To be confirmed — awaiting client medical copy confirmation.",
    acceptanceCriteria:
      "All patient portal pages load within 3 seconds on broadband; role-based access, calendar booking, and tokenized checkout pass QA without storing raw card numbers.",
    openDecisions: [
      "[CONFLICT PENDING] Confirm launch deadline: March 15, 2027 or February 10, 2027.",
      "[CONFLICT PENDING] Confirm whether automated SMS reminders ship in Launch v1 or are deferred.",
      "Clarify whether clinic staff require a dedicated schedule export view.",
      "Specify cloud hosting region and healthcare compliance requirements.",
    ],
  };

  const originalAnalysis = {
    projectTitle: DEMO_PROJECT_TITLE,
    projectSummary:
      "6 confirmed, 3 unclear (2 conflicting across follow-up thread), and 2 missing decisions.",
    originalRequest: msg1Body,
    summaryCounts: { confirmed: 6, unclear: 3, missing: 2, total: 11 },
    analysisWarnings: [],
    requirements,
    brief,
    deliverables: [
      {
        id: "del-auth",
        requirementId: "req-auth",
        title: "Role-based Patient & Staff Authentication",
        isCompleted: false,
      },
      {
        id: "del-calendar",
        requirementId: "req-calendar",
        title: "Interactive Appointment Calendar View",
        isCompleted: false,
      },
      {
        id: "del-payments",
        requirementId: "req-payments",
        title: "Tokenized Card Checkout Integration",
        isCompleted: false,
      },
      {
        id: "del-perf",
        requirementId: "req-performance",
        title: "Performance Benchmark Validation (Within 3 Seconds)",
        isCompleted: false,
      },
    ],
    clarificationQuestions: [
      {
        id: "q-hosting",
        requirementId: "req-hosting-compliance",
        question:
          "Which cloud provider and data residency region should host the Meridian Health portal?",
        priority: "HIGH",
        reason: "Hosting region and compliance setup block architecture and deployment readiness.",
      },
      {
        id: "q-staff-export",
        requirementId: "req-staff-export",
        question:
          "Do clinic staff require a CSV or PDF schedule export view in Launch v1?",
        priority: "MEDIUM",
        reason: "Asked in Leadership Follow-Up Message #2 without a final decision.",
      },
      {
        id: "q-design",
        requirementId: "req-design-assets",
        question:
          "Can you share Meridian Health brand colors, logos, or existing UI style references?",
        priority: "LOW",
        reason: "No visual branding guidelines were included in Messages 1–2.",
      },
    ],
    messages,
  };

  const deliverables = originalAnalysis.deliverables.map((d) => ({
    ...d,
    source: "ai",
  }));

  const questions = originalAnalysis.clarificationQuestions.map((q, idx) => ({
    ...q,
    stableQuestionId: `judge-demo-q-${idx + 1}`,
    source: "ai",
  }));

  const { data: savedProjectId, error: saveErr } = await judgeClient.rpc(
    "save_project_analysis",
    {
      p_project_id: null,
      p_title: DEMO_PROJECT_TITLE,
      p_original_request: msg1Body,
      p_original_analysis: originalAnalysis,
      p_brief_json: brief,
      p_requirements: requirements,
      p_deliverables: deliverables,
      p_questions: questions,
      p_messages: messages,
    }
  );

  if (saveErr || !savedProjectId) {
    throw new Error(
      `save_project_analysis failed: ${saveErr?.message || "missing id"}`
    );
  }

  const { data: persistedMsgs, error: msgFetchErr } = await judgeClient
    .from("client_messages")
    .select("id, sequence_number, label")
    .eq("project_id", savedProjectId)
    .order("sequence_number", { ascending: true });

  if (msgFetchErr || !persistedMsgs || persistedMsgs.length < 2) {
    throw new Error("Failed to read persisted judge demo messages.");
  }

  const msg1Row = persistedMsgs.find((m) => Number(m.sequence_number) === 1);
  const msg2Row = persistedMsgs.find((m) => Number(m.sequence_number) === 2);

  // Stage two real open contradictions so judges can test conflict resolution immediately
  const stagePayload = [
    {
      dedupeKey: "judge-demo-deadline-conflict",
      affectedSourceRequirementId: "req-deadline-conflict",
      category: "timeline",
      title: "Launch Deadline Moved Earlier (March 15 vs February 10, 2027)",
      explanation:
        "Initial Client Brief specifies launch by March 15, 2027, while Leadership Follow-Up moves target launch forward to February 10, 2027.",
      severity: "high",
      detectionMethod: "hybrid",
      metadata: {
        subtype: "deadline",
        impactSummary:
          "Pulls delivery schedule 33 days earlier across authentication, calendar, and payment QA milestones.",
        severityReason:
          "Over 14 days delta on fixed milestone deadline requires explicit stakeholder confirmation.",
        suggestedQuestion:
          "Please confirm whether the binding target launch date is February 10, 2027 or March 15, 2027.",
      },
      evidence: [
        {
          role: "earlier",
          sourceType: "client_message",
          messageId: msg1Row.id,
          sourceSequence: 1,
          sourceLabel: msg1Row.label,
          evidenceQuote: evDeadlineMsg1.quote,
          evidenceStart: evDeadlineMsg1.start,
          evidenceEnd: evDeadlineMsg1.end,
        },
        {
          role: "later",
          sourceType: "client_message",
          messageId: msg2Row.id,
          sourceSequence: 2,
          sourceLabel: msg2Row.label,
          evidenceQuote: evDeadlineMsg2.quote,
          evidenceStart: evDeadlineMsg2.start,
          evidenceEnd: evDeadlineMsg2.end,
        },
      ],
    },
    {
      dedupeKey: "judge-demo-sms-inclusion-exclusion",
      affectedSourceRequirementId: "req-sms-conflict",
      category: "project_scope",
      title: "Automated SMS Reminders Requested Then Deferred for Launch v1",
      explanation:
        "Message 1 includes automated SMS reminders, whereas Message 2 skips them for Launch v1 to control messaging costs.",
      severity: "high",
      detectionMethod: "hybrid",
      metadata: {
        subtype: "inclusion_exclusion",
        impactSummary:
          "Changes notification provider scope, messaging budget allocation, and Launch v1 acceptance testing.",
        severityReason:
          "Direct inclusion-vs-exclusion reversal across client thread.",
        suggestedQuestion:
          "Confirm that automated SMS reminders should be excluded from Launch v1 and deferred to v2.",
      },
      evidence: [
        {
          role: "earlier",
          sourceType: "client_message",
          messageId: msg1Row.id,
          sourceSequence: 1,
          sourceLabel: msg1Row.label,
          evidenceQuote: evSmsMsg1.quote,
          evidenceStart: evSmsMsg1.start,
          evidenceEnd: evSmsMsg1.end,
        },
        {
          role: "later",
          sourceType: "client_message",
          messageId: msg2Row.id,
          sourceSequence: 2,
          sourceLabel: msg2Row.label,
          evidenceQuote: evSmsMsg2.quote,
          evidenceStart: evSmsMsg2.start,
          evidenceEnd: evSmsMsg2.end,
        },
      ],
    },
  ];

  const { error: stageErr } = await judgeClient.rpc(
    "stage_requirement_contradictions",
    {
      p_project_id: savedProjectId,
      p_expected_scope_revision: 1,
      p_contradictions: stagePayload,
    }
  );

  if (stageErr) {
    throw new Error(
      `stage_requirement_contradictions failed: ${stageErr.message}`
    );
  }

  console.log(
    `Provisioned demo project "${DEMO_PROJECT_TITLE}" (${savedProjectId}) for ${judgeEmail}`
  );
}

main().catch((err) => {
  console.error("Provisioning error:", err.message || err);
  process.exit(1);
});
