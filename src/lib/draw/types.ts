import { z } from "zod";

export const gateSchema = z.object({
  verdict: z.enum(["draw", "refuse"]),
  reason: z.string().describe("One or two sentences addressed to the requester, explaining the decision respectfully"),
  interpretation: z.string().describe("If drawing: how THIS artist would approach the request, as a concrete scene description in their idiom. Empty if refused."),
  conflicts: z.array(z.string()).describe("Specific boundaries or traits the request conflicts with"),
  confidence: z.number().min(0).max(1),
});
export type GateVerdict = z.infer<typeof gateSchema>;

export const ASPECTS = ["1:1", "4:5", "3:4", "2:3", "5:4", "4:3", "3:2", "16:9", "9:16"] as const;
export type Aspect = (typeof ASPECTS)[number];
