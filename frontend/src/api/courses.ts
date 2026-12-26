// Course endpoints and their request/response types.
import type { UserRole } from './auth';
import { api } from './client';

export type CourseStatus = 'upcoming' | 'live' | 'completed';

export type Course = {
    id: number;
    code: string;
    title: string;
    status: CourseStatus;
};

export type NewCourse = Omit<Course, 'id'>;

export type CourseMember = {
    id: number;
    username: string;
    full_name: string;
    role: UserRole;
};

export const coursesApi = {
    list: () => api.get<Course[]>('/courses'),
    get: (courseId: number) => api.get<Course>(`/courses/${courseId}`),
    create: (course: NewCourse) => api.post<Course>('/courses', course),
    members: (courseId: number) => api.get<CourseMember[]>(`/courses/${courseId}/members`),
};