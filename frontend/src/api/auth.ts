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

export type UpdateUser = {
    username?: string;
    password?: string;
    full_name?: string;
    role?: UserRole;
    email?: string | null;
    disabled?: boolean;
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
    list_users: () => api.get<User[]>('/users'),
    updateUser: (userId: number, data: UpdateUser) =>
        api.patch<User>(`/users/${userId}`, data),
    deleteUser: (userId: number) => api.delete<void>(`/users/${userId}`),
};