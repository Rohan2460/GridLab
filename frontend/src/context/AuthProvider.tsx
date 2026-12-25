import { createContext, useState, type ReactNode } from "react";
import type { User } from "../types";


const baseUrl = "http://localhost:8000/api"

export interface LoginResult {
    ok: boolean;
    error?: string;
}

export interface AuthContextValue {
    user: User | undefined;
    token: string | undefined;
    login: (username: string, password: string) => Promise<LoginResult>;
    logout: () => void;
}


export const AuthContext = createContext<AuthContextValue | undefined >(undefined);


export function AuthProvider ({ children }: {children: ReactNode}) {

    const [token, setToken] = useState<string | undefined>();
    const [user, setUser] = useState<User | undefined>();


    const login = async (username: string, password: string): Promise<LoginResult> => {
        
        const response = await fetch(baseUrl + "/token", {
            method: "POST",
            body: JSON.stringify({username: username, password: password})
        });

        const data = await response.json();
        let loginData: LoginResult = {ok: response.ok};

        if (response.ok) {
            setToken(data.access_token);
        } else {
            loginData.error = data.detail;
        }

        // set user data

        fetch(baseUrl + "/users/me")
        .then(response => response.json())
        .then(data => setUser({
            username: data.username, 
            id: data.user_id, 
            name: data.name,
            role: data.role,
            email: data.email ?? null
        }))
        .catch(error => console.warn(error));

        return loginData;
    }

    const logout = async () => {
    }

    return (
        <AuthContext value={{user, token, login, logout}}>
            {children}
        </AuthContext>
    );
}