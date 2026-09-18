export type EnergyPattern = 'MORNING_BIRD' | 'NIGHT_OWL' | 'AFTERNOON_PEAK' | 'BALANCED';
export type AutonomyLevel = 'MANUAL' | 'SUGGEST_ONLY' | 'AUTO_SCHEDULE';
export type ReplanSensitivity = 'LOW' | 'MEDIUM' | 'HIGH';

export type PrimaryStruggle = 'PROCRASTINATION' | 'INCONSISTENT_ENERGY' | 'DEADLINE_ANXIETY' | 'EXECUTIVE_DYSFUNCTION' | 'OTHER';

export interface UserPreferences {
  id: string;
  userId: string;
  workHoursStart: string; // "09:00"
  workHoursEnd: string; // "17:00"
  workDays: string; // "1,2,3,4,5"
  energyPattern: EnergyPattern;
  autonomyLevel: AutonomyLevel;
  replanSensitivity: ReplanSensitivity;
  primaryStruggle?: PrimaryStruggle;
  notificationsEnabled: boolean;
  notificationSettings?: Record<string, unknown>;
  createdAt?: string;
  updatedAt?: string;
}

export interface User {
  id: string;
  email: string;
  name: string;
  timezone: string;
  isOnboardingCompleted: boolean;
  preferences?: UserPreferences;
  createdAt?: string;
  updatedAt?: string;
}

export interface OnboardingPayload {
  name?: string;
  timezone?: string;
  workHoursStart: string;
  workHoursEnd: string;
  workDays?: string;
  energyPattern: EnergyPattern;
  autonomyLevel: AutonomyLevel;
  primaryGoalTitle?: string;
}
