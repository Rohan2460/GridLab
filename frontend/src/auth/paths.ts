import type { UserRole } from '../api/auth';

/** Route each role lands on after navigating back from a detail page. */
export function homePathForRole(role: UserRole | undefined): string {
    if (role === 'admin') return '/admin';
    if (role === 'instructor') return '/instructor';
    return '/student';
}
