import { z } from "zod";

export const BriefFieldKeySchema = z.enum([
  "projectOverview",
  "objective",
  "confirmedScope",
  "functionalRequirements",
  "designRequirements",
  "constraintsAndExclusions",
  "timeline",
  "responsibilities",
  "contentOwnership",
  "acceptanceCriteria",
  "openDecisions",
]);

export type BriefFieldKey = z.infer<typeof BriefFieldKeySchema>;
