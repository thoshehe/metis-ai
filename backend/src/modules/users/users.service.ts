import { Prisma } from '@prisma/client';
import { prisma } from '../../core/database/prisma.js';
import { NotFoundError } from '../../core/errors/appError.js';
import { UpdatePreferencesInput, OnboardingCompleteInput } from './users.validation.js';

export class UsersService {
  public static async getUserById(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        name: true,
        timezone: true,
        isOnboardingCompleted: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!user) {
      throw new NotFoundError('User not found');
    }

    return user;
  }

  public static async getPreferences(userId: string) {
    let preferences = await prisma.userPreferences.findUnique({
      where: { userId },
    });

    if (!preferences) {
      const user = await prisma.user.findUnique({ where: { id: userId } });
      if (!user) {
        throw new NotFoundError('User not found');
      }
      // Create default preferences if not existing yet
      preferences = await prisma.userPreferences.create({
        data: {
          userId,
          workHoursStart: '09:00',
          workHoursEnd: '17:00',
          workDays: '1,2,3,4,5',
          energyPattern: 'MORNING_BIRD',
          autonomyLevel: 'SUGGEST_ONLY',
          replanSensitivity: 'MEDIUM',
          notificationsEnabled: true,
        },
      });
    }

    return preferences;
  }

  public static async updatePreferences(userId: string, input: UpdatePreferencesInput) {
    const jsonSettings = input.notificationSettings
      ? (JSON.parse(JSON.stringify(input.notificationSettings)) as Prisma.InputJsonValue)
      : undefined;

    const preferences = await prisma.userPreferences.upsert({
      where: { userId },
      update: {
        ...(input.workHoursStart !== undefined && { workHoursStart: input.workHoursStart }),
        ...(input.workHoursEnd !== undefined && { workHoursEnd: input.workHoursEnd }),
        ...(input.workDays !== undefined && { workDays: input.workDays }),
        ...(input.energyPattern !== undefined && { energyPattern: input.energyPattern }),
        ...(input.autonomyLevel !== undefined && { autonomyLevel: input.autonomyLevel }),
        ...(input.replanSensitivity !== undefined && { replanSensitivity: input.replanSensitivity }),
        ...(input.primaryStruggle !== undefined && { primaryStruggle: input.primaryStruggle }),
        ...(input.notificationsEnabled !== undefined && { notificationsEnabled: input.notificationsEnabled }),
        ...(jsonSettings !== undefined && { notificationSettings: jsonSettings }),
      },
      create: {
        userId,
        workHoursStart: input.workHoursStart || '09:00',
        workHoursEnd: input.workHoursEnd || '17:00',
        workDays: input.workDays || '1,2,3,4,5',
        energyPattern: input.energyPattern || 'MORNING_BIRD',
        autonomyLevel: input.autonomyLevel || 'SUGGEST_ONLY',
        replanSensitivity: input.replanSensitivity || 'MEDIUM',
        primaryStruggle: input.primaryStruggle,
        notificationsEnabled: input.notificationsEnabled ?? true,
        ...(jsonSettings !== undefined && { notificationSettings: jsonSettings }),
      },
    });

    return preferences;
  }

  public static async completeOnboarding(userId: string, input?: OnboardingCompleteInput) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundError('User not found');
    }

    const primaryStruggle = input?.primaryStruggle ?? input?.preferences?.primaryStruggle;

    const jsonSettings = input?.preferences?.notificationSettings
      ? (JSON.parse(JSON.stringify(input.preferences.notificationSettings)) as Prisma.InputJsonValue)
      : undefined;

    return await prisma.$transaction(async (tx) => {
      const updatedUser = await tx.user.update({
        where: { id: userId },
        data: {
          isOnboardingCompleted: true,
          ...(input?.timezone && { timezone: input.timezone }),
        },
        select: {
          id: true,
          email: true,
          name: true,
          timezone: true,
          isOnboardingCompleted: true,
          updatedAt: true,
        },
      });

      const preferences = await tx.userPreferences.upsert({
        where: { userId },
        update: {
          ...(input?.preferences?.workHoursStart !== undefined && {
            workHoursStart: input.preferences.workHoursStart,
          }),
          ...(input?.preferences?.workHoursEnd !== undefined && {
            workHoursEnd: input.preferences.workHoursEnd,
          }),
          ...(input?.preferences?.workDays !== undefined && {
            workDays: input.preferences.workDays,
          }),
          ...(input?.preferences?.energyPattern !== undefined && {
            energyPattern: input.preferences.energyPattern,
          }),
          ...(input?.preferences?.autonomyLevel !== undefined && {
            autonomyLevel: input.preferences.autonomyLevel,
          }),
          ...(input?.preferences?.replanSensitivity !== undefined && {
            replanSensitivity: input.preferences.replanSensitivity,
          }),
          ...(primaryStruggle !== undefined && {
            primaryStruggle,
          }),
          ...(input?.preferences?.notificationsEnabled !== undefined && {
            notificationsEnabled: input.preferences.notificationsEnabled,
          }),
          ...(jsonSettings !== undefined && {
            notificationSettings: jsonSettings,
          }),
        },
        create: {
          userId,
          workHoursStart: input?.preferences?.workHoursStart || '09:00',
          workHoursEnd: input?.preferences?.workHoursEnd || '17:00',
          workDays: input?.preferences?.workDays || '1,2,3,4,5',
          energyPattern: input?.preferences?.energyPattern || 'MORNING_BIRD',
          autonomyLevel: input?.preferences?.autonomyLevel || 'SUGGEST_ONLY',
          replanSensitivity: input?.preferences?.replanSensitivity || 'MEDIUM',
          primaryStruggle: primaryStruggle,
          notificationsEnabled: input?.preferences?.notificationsEnabled ?? true,
          ...(jsonSettings !== undefined && {
            notificationSettings: jsonSettings,
          }),
        },
      });

      return {
        ...updatedUser,
        preferences,
      };
    });
  }
}
