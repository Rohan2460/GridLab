import { api } from './client';

export const SUBMISSION_STATUSES = [
    'draft',
    'pending',
    'approved',
    'rejected',
] as const;

export type SubmissionStatus = (typeof SUBMISSION_STATUSES)[number];

export const SUBMISSION_FILTER_OPTIONS = [
    { value: 'pending', label: 'Pending' },
    { value: 'draft', label: 'Draft' },
    { value: 'draft,pending', label: 'Draft & Pending' },
    { value: 'approved', label: 'Approved' },
    { value: 'rejected', label: 'Rejected' },
    { value: 'all', label: 'All' },
] as const;

export type SubmissionFilter = (typeof SUBMISSION_FILTER_OPTIONS)[number]['value'];

export function parseSubmissionFilter(value: string | null): SubmissionFilter {
    return SUBMISSION_FILTER_OPTIONS.some((option) => option.value === value)
        ? (value as SubmissionFilter)
        : 'pending';
}

export function matchesSubmissionFilter(
    status: SubmissionStatus,
    filter: SubmissionFilter,
): boolean {
    if (filter === 'all') return true;
    return filter.split(',').includes(status);
}

export type Submission = {
    id: number;
    activity_id: number;
    user_id: number;
    status: SubmissionStatus;
    submitted_at: string | null;
};

export const submissionsApi = {
    listByActivity: (activityId: number) =>
        api.get<Submission[]>(`/activity/${activityId}/submissions`),
    setStatus: (submissionId: number, status: SubmissionStatus) =>
        api.patch<void>(`/submissions/${submissionId}/set_status`, { status }),
};
