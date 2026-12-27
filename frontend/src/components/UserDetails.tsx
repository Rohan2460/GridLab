import type { User } from "../api/auth";

export default function UserDetails({ user }: { user: User }) {
    return (
        <dl className="user-details">
            <dt>ID</dt>
            <dd>{user.id}</dd>

            <dt>Username</dt>
            <dd>{user.username}</dd>

            <dt>Full name</dt>
            <dd>{user.full_name || "—"}</dd>

            <dt>Email</dt>
            <dd>{user.email || "—"}</dd>

            <dt>Role</dt>
            <dd>{user.role}</dd>

            <dt>Status</dt>
            <dd>{user.disabled ? "Disabled" : "Active"}</dd>
        </dl>
    );
}
