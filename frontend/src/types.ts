export type Role = "student" | "instructor" | "admin";

export interface User {
    id: number;
    username: string;
    name: string;
    email: string | null;
    role: Role;
}