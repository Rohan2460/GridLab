import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { isUnauthorized } from '../api/errors';
import type { NewUser, LoginCredentials, UserRole } from '../api/auth';
import { authApi } from '../api/auth';
import { AuthContext } from './AuthContext';
import type { AuthContextValue, AuthState } from './AuthContext';


const LOADING: AuthState = { status: 'loading', user: null, error: null };
const SIGNED_OUT: AuthState = { status: 'unauthenticated', user: null, error: null };


export function AuthProvider({ children }: { children: ReactNode }) {
    const [state, setState] = useState<AuthState>(LOADING);
    // Lets the newest action win over a slower, older profile request.
    const latestRequest = useRef(0);
    
    const refreshUser = useCallback(async () => {
        const requestId = ++latestRequest.current;
        const isStale = () => requestId !== latestRequest.current;
        
        try {
            const user = await authApi.getProfile();
            if (!isStale()) setState({ status: 'authenticated', user, error: null });
            return user;
        } catch (caught) {
            if (isUnauthorized(caught)) {
                if (!isStale()) setState(SIGNED_OUT);
                return null;
            }
            
            // A network or server error shouldn't sign out a known user.
            const error = caught as Error;
            if (!isStale()) {
                setState((previous) =>
                    previous.user
                ? { status: 'authenticated', user: previous.user, error }
                : { status: 'error', user: null, error },
            );
        }
        throw error;
    }
}, []);

// Restore an existing session on first load.
useEffect(() => {
    refreshUser().catch(() => {}); // the error is already stored in state
}, [refreshUser]);

const login = useCallback(
    async (credentials: LoginCredentials) => {
        await authApi.login(credentials);
        
        const user = await refreshUser();
        if (!user) {
            throw new Error('No session after login. Check the cookie and CORS settings.');
        }
    },
    [refreshUser],
);

const logout = useCallback(async () => {
    try {
        await authApi.logout();
    } catch (error) {
        // If logout failed, the session is still live, so keep the user signed in.
        if (!isUnauthorized(error)) throw error;
    }
    latestRequest.current++;
    setState(SIGNED_OUT);
}, []);

const createUser = useCallback(async (data: NewUser) => {
    await authApi.createUser(data);
}, []);

const hasRole = useCallback(
    (...roles: UserRole[]) => state.user !== null && roles.includes(state.user.role),
    [state.user],
);

const value = useMemo<AuthContextValue>(
    () => ({ ...state, login, logout, createUser, refreshUser, hasRole }),
    [state, login, logout, createUser, refreshUser, hasRole],
);

return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}