import type { ReactNode } from "react";
import type { User } from "../api/auth";
import UserDetails from "./UserDetails";

interface UserListItemProps {
    user: User;
    isOpen: boolean;
    onToggle: () => void;
    label?: ReactNode;
    actions?: ReactNode;
    children?: ReactNode;
}

/** A user summary that expands to show profile details and optional extra content. */
export default function UserListItem({
    user,
    isOpen,
    onToggle,
    label,
    actions,
    children,
}: UserListItemProps) {
    return (
        <>
            <strong>{user.username}</strong>
            {label && <> {label}</>}{" "}
            <button type="button" onClick={onToggle}>
                {isOpen ? "Hide details" : "View details"}
            </button>
            {actions && <> {actions}</>}
            {isOpen && (
                <>
                    <UserDetails user={user} />
                    {children}
                </>
            )}
        </>
    );
}
