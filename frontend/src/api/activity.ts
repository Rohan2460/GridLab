import { api } from './client';

export type ActivityType = 'programming' | 'exam' | 'quiz';

export type Activity = {
    id: number;
    course_id: number;
    created_by: number;
    type: ActivityType;
    title: string;
    description: string | null;
    due_on: string | null;
};

export type NewActivity = {
    type: ActivityType;
    title: string;
    description?: string | null;
    due_on?: string | null;
};

export type ActivityUpdate = {
    type?: ActivityType;
    title?: string;
    description?: string | null;
    due_on?: string | null;
};


export const activityApi = {
    list_mine: () => api.get<Activity[]>('/activities/mine'),
    list_by_course: (courseId: number) => api.get<Activity[]>(`/courses/${courseId}/activities`),
    create: (courseId: number, activity: NewActivity) => api.post<Activity>(`/courses/${courseId}/activities`, activity),
    get: (activityId: number) => api.get<Activity>(`/activities/${activityId}`),
    update: (activityId: number, activity: ActivityUpdate) => api.patch<Activity>(`/activities/${activityId}`, activity),
    delete: (activityId: number) => api.delete<void>(`/activities/${activityId}`),
};
