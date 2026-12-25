export class ApiError extends Error {
    readonly status: number;
    
    constructor(status: number, message: string) {
        super(message);
        this.name = 'ApiError';
        this.status = status;
    }
}

export const isUnauthorized = (error: unknown) =>
    error instanceof ApiError && (error.status === 401 || error.status === 403);

// ????? idk verify ????

type ValidationIssue = { loc: (string | number)[]; msg: string };

export function toErrorMessage(body: unknown): string | null {
    const detail = (body as { detail?: unknown } | null)?.detail;
    
    if (typeof detail === 'string') return detail;
    if (Array.isArray(detail)) {
        return (detail as ValidationIssue[])
        .map(({ loc, msg }) => `${loc[loc.length - 1]}: ${msg}`)
        .join(', ');
    }
    return null;
}