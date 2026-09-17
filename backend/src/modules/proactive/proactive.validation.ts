import { z } from 'zod';
import { RiskSeverity } from '@prisma/client';

export const getPlanningRisksSchema = {
  query: z
    .object({
      startDate: z.string().datetime().optional(),
      endDate: z.string().datetime().optional(),
      horizonDays: z.coerce.number().int().min(1).max(30).optional().default(7),
      severity: z.nativeEnum(RiskSeverity).optional(),
    })
    .refine(
      (data) => {
        if (data.startDate && data.endDate) {
          return new Date(data.endDate).getTime() >= new Date(data.startDate).getTime();
        }
        return true;
      },
      {
        message: 'endDate must be on or after startDate',
        path: ['endDate'],
      }
    ),
};

export type GetPlanningRisksQuery = z.infer<typeof getPlanningRisksSchema.query>;
