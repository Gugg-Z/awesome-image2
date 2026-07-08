import { z } from "zod";

export const rechargePackageSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional().nullable(),
  credits: z.number().int().min(1),
  bonusCredits: z.number().int().min(0).optional(),
  amountCents: z.number().int().min(1),
  originalAmountCents: z.number().int().min(1).optional().nullable(),
  badge: z.string().optional().nullable(),
  sortOrder: z.number().int().optional(),
  isActive: z.boolean().optional(),
  activityEnabled: z.boolean().optional(),
  activityLabel: z.string().optional().nullable(),
  activityStartsAt: z.string().optional().nullable(),
  activityEndsAt: z.string().optional().nullable()
});
