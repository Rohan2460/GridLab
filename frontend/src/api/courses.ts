// Course endpoints and their request/response types.
import type { User, UserRole } from './auth';
import { api } from './client';

export type CourseStatus = 'upcoming' | 'live' | 'completed';

export type Course = {
    id: number;
    code: string;
    title: string;
    status: CourseStatus;
};

export type NewCourse = Omit<Course, 'id'>;

export type CourseUpdate = Partial<NewCourse>;

export type CourseMember = {
    id: number;
    username: string;
    full_name?: string | null;
    email?: string | null;
    role: UserRole;
    disabled?: boolean | null;
};

export const coursesApi = {
    list_all: () => api.get<Course[]>('/courses'),
    list_mine: () => api.get<Course[]>('/courses/mine'),
    get: (courseId: number) => api.get<Course>(`/courses/${courseId}`),
    create: (course: NewCourse) => api.post<Course>('/courses', course),
    update: (courseId: number, course: CourseUpdate) => api.patch<Course>(`/courses/${courseId}`, course),
    delete: (courseId: number) => api.delete<void>(`/courses/${courseId}`),
    members: (courseId: number) => api.get<CourseMember[]>(`/courses/${courseId}/members`),
    enroll: (courseId: number) => api.post<void>(`/courses/${courseId}/enroll`),
    list_students: () => api.get<User[]>('/students'),
    addStudent: (courseId: number, studentId: number) =>
        api.post<void>(`/courses/${courseId}/students/${studentId}`),
    removeStudent: (courseId: number, studentId: number) =>
        api.delete<void>(`/courses/${courseId}/students/${studentId}`),
};