import { api } from './client';

export type UserRole = 'admin' | 'instructor' | 'student';

export type User = {
    id: number;
    username: string;
    role: UserRole;
    full_name?: string | null;
    email?: string | null;
    disabled?: boolean | null;
};

export type LoginCredentials = {
    username: string;
    password: string;
};

export type NewUser = {
    username: string;
    password: string;
    full_name: string;
    role: UserRole;
    email?: string | null;
};

type LoginResponse = { status: string; error?: string | null };

export const authApi = {
    login: async (credentials: LoginCredentials): Promise<void> => {
        const { error } = await api.post<LoginResponse>('/login', credentials);
        if (error) throw new Error(error);
    },
    logout: () => api.post<void>('/logout'),
    getProfile: () => api.get<User>('/profile'),
    createUser: (newUser: NewUser) => api.post<void>('/create_user', newUser),
};