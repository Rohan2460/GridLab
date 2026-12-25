import { createContext, useContext } from 'react';
import type { NewUser, LoginCredentials, User, UserRole } from '../api/auth';

export type AuthState =
    | { status: 'loading'; user: null; error: null }
    | { status: 'authenticated'; user: User; error: Error | null }
    | { status: 'unauthenticated'; user: null; error: null }
    | { status: 'error'; user: null; error: Error };


export type AuthActions = {
    login: (credentials: LoginCredentials) => Promise<void>;
    logout: () => Promise<void>;
    createUser: (data: NewUser) => Promise<void>;
    refreshUser: () => Promise<User | null>;
    hasRole: (...roles: UserRole[]) => boolean;
};

export type AuthContextValue = AuthState & AuthActions;

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth() {
    const context = useContext(AuthContext);
    if (!context) throw new Error('useAuth must be used inside <AuthProvider>');
    return context;
}