import { useQuery } from '@tanstack/react-query';
import { api } from './client';

export function useCourse() {
  return useQuery({ queryKey: ['course'], queryFn: api.course, staleTime: 5 * 60_000 });
}

export function useLesson(id: string | undefined) {
  return useQuery({
    queryKey: ['lesson', id],
    queryFn: () => api.lesson(id!),
    enabled: !!id,
    staleTime: 5 * 60_000,
  });
}

export function useNotes() {
  return useQuery({ queryKey: ['notes'], queryFn: api.notes, staleTime: 10 * 60_000 });
}
