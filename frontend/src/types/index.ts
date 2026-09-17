export * from './task';
export * from './goal';
export * from './course';
export * from './schedule';
export * from './reflection';
export * from './assistant';
export * from './user';
export * from './theme';
export * from './auth';
export * from './replan';
export * from './risk';

export interface ApiResponse<T = any> {
  success: boolean;
  data: T;
  message?: string;
  error?: string;
}
