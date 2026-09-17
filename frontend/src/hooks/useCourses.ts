import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import { Course, CreateCoursePayload, UpdateCoursePayload } from '../types';

export function useCourses() {
  const queryClient = useQueryClient();

  const {
    data: courses = [],
    isLoading,
    isError,
    refetch,
  } = useQuery<Course[]>({
    queryKey: ['courses'],
    queryFn: () => api.get<Course[]>('/courses'),
  });

  const createCourseMutation = useMutation({
    mutationFn: async (payload: CreateCoursePayload) => {
      return api.post<Course>('/courses', payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['courses'] });
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['goals'] });
    },
  });

  const updateCourseMutation = useMutation({
    mutationFn: async ({ courseId, payload }: { courseId: string; payload: UpdateCoursePayload }) => {
      return api.put<Course>(`/courses/${courseId}`, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['courses'] });
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['goals'] });
    },
  });

  const deleteCourseMutation = useMutation({
    mutationFn: async (courseId: string) => {
      return api.delete<{ message: string; deletedCourseId: string }>(`/courses/${courseId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['courses'] });
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['goals'] });
    },
  });

  return {
    courses,
    isLoading,
    isError,
    refetch,
    createCourse: createCourseMutation.mutateAsync,
    isCreating: createCourseMutation.isPending,
    updateCourse: updateCourseMutation.mutateAsync,
    isUpdating: updateCourseMutation.isPending,
    deleteCourse: deleteCourseMutation.mutateAsync,
    isDeleting: deleteCourseMutation.isPending,
  };
}
