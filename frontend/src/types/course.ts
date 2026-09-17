export interface Course {
  id: string;
  userId: string;
  name: string;
  code?: string | null;
  credits: number;
  examDate?: string | null;
  color?: string;
  createdAt?: string;
  updatedAt?: string;
  _count?: {
    goals?: number;
    tasks?: number;
  };
}

export interface CreateCoursePayload {
  name: string;
  code?: string;
  credits?: number;
  examDate?: string | null;
  color?: string;
}

export interface UpdateCoursePayload {
  name?: string;
  code?: string | null;
  credits?: number;
  examDate?: string | null;
  color?: string;
}
