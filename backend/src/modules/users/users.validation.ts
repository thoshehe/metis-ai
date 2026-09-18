import { z } from 'zod';
import { EnergyPattern, AutonomyLevel, ReplanSensitivity, PrimaryStruggle } from '@prisma/client';

export const updatePreferencesSchema = {
  body: z.object({
    workHoursStart: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Invalid time format (HH:mm)').optional(),
    workHoursEnd: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Invalid time format (HH:mm)').optional(),
    workDays: z.string().min(1, 'Work days must be specified (e.g., "1,2,3,4,5")').optional(),
    energyPattern: z.nativeEnum(EnergyPattern).optional(),
    autonomyLevel: z.nativeEnum(AutonomyLevel).optional(),
    replanSensitivity: z.nativeEnum(ReplanSensitivity).optional(),
    primaryStruggle: z.nativeEnum(PrimaryStruggle).optional(),
    notificationsEnabled: z.boolean().optional(),
    notificationSettings: z.record(z.unknown()).optional(),
  }),
};

export const onboardingCompleteSchema = {
  body: z.object({
    timezone: z.string().optional(),
    primaryStruggle: z.nativeEnum(PrimaryStruggle).optional(),
    selectedAnswers: z.record(z.string()).optional(),
    preferences: z.object({
      workHoursStart: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Invalid time format (HH:mm)').optional(),
      workHoursEnd: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Invalid time format (HH:mm)').optional(),
      workDays: z.string().optional(),
      energyPattern: z.nativeEnum(EnergyPattern).optional(),
      autonomyLevel: z.nativeEnum(AutonomyLevel).optional(),
      replanSensitivity: z.nativeEnum(ReplanSensitivity).optional(),
      primaryStruggle: z.nativeEnum(PrimaryStruggle).optional(),
      notificationsEnabled: z.boolean().optional(),
      notificationSettings: z.record(z.unknown()).optional(),
    }).optional(),
  }).optional(),
};

export type UpdatePreferencesInput = z.infer<typeof updatePreferencesSchema.body>;
export type OnboardingCompleteInput = z.infer<typeof onboardingCompleteSchema.body>;
