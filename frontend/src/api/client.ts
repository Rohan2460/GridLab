import { ApiError, toErrorMessage } from './errors';

const BASE_URL = "/api";

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const response = await fetch(`${BASE_URL}${path}`, {
        method,
        credentials: 'include', // send the session cookie
        headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
    });
    
    if (!response.ok) {
        const errorBody: unknown = await response.json().catch(() => null);
        const message = toErrorMessage(errorBody) ?? `Request failed (${response.status})`;
        throw new ApiError(response.status, message);
    }
    
    if (response.status === 204) return undefined as T; // no content
    return response.json() as Promise<T>;
}

export const api = {
    get: <T>(path: string) => request<T>('GET', path),
    post: <T>(path: string, body?: unknown) => request<T>('POST', path, body),
    put: <T>(path: string, body?: unknown) => request<T>('PUT', path, body),
    patch: <T>(path: string, body?: unknown) => request<T>('PATCH', path, body),
    delete: <T>(path: string) => request<T>('DELETE', path),
};