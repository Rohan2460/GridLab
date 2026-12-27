import { useCallback, useState, type SubmitEvent } from "react";
import { Link } from "react-router";
import { authApi, type UpdateUser, type User, type UserRole } from "../api/auth";
import { useAuth } from "../auth";
import StudentDetails from "../components/StudentDetails";
import { useApi } from "../hooks/useApi";

const ROLES: UserRole[] = ["student", "instructor", "admin"];

export default function AdminUsers() {
    const { user } = useAuth();
    const isAdmin = user?.role === "admin";

    const loadUsers = useCallback(
        () => (isAdmin ? authApi.list_users() : Promise.resolve([])),
        [isAdmin],
    );
    const { data: users, error, isLoading, reload } = useApi(loadUsers);

    const [editingUser, setEditingUser] = useState<User | null>(null);
    const [openUserId, setOpenUserId] = useState<number | null>(null);
    const [mutationError, setMutationError] = useState<string | null>(null);

    async function handleCreate(event: SubmitEvent<HTMLFormElement>) {
        event.preventDefault();
        const formElement = event.currentTarget;
        const form = new FormData(formElement);
        const email = String(form.get("email") ?? "").trim();
        setMutationError(null);
        try {
            await authApi.createUser({
                username: String(form.get("username") ?? "").trim(),
                password: String(form.get("password") ?? ""),
                full_name: String(form.get("full_name") ?? "").trim(),
                email: email || null,
                role: String(form.get("role")) as UserRole,
            });
            formElement.reset();
            reload();
        } catch (caught) {
            setMutationError((caught as Error).message);
        }
    }

    async function handleUpdate(event: SubmitEvent<HTMLFormElement>, userId: number) {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const password = String(form.get("password") ?? "");
        const email = String(form.get("email") ?? "").trim();
        const update: UpdateUser = {
            username: String(form.get("username") ?? "").trim(),
            full_name: String(form.get("full_name") ?? "").trim(),
            email: email || null,
            role: String(form.get("role")) as UserRole,
            disabled: form.get("disabled") === "on",
        };
        if (password) update.password = password;

        setMutationError(null);
        try {
            await authApi.updateUser(userId, update);
            setEditingUser(null);
            reload();
        } catch (caught) {
            setMutationError((caught as Error).message);
        }
    }

    async function handleDelete(target: User) {
        if (!window.confirm(`Delete user "${target.username}"?`)) return;
        setMutationError(null);
        try {
            await authApi.deleteUser(target.id);
            if (editingUser?.id === target.id) setEditingUser(null);
            reload();
        } catch (caught) {
            setMutationError((caught as Error).message);
        }
    }

    if (!isAdmin) {
        return <p role="alert">Only admins can manage users.</p>;
    }
    if (isLoading) return <p>Loading…</p>;
    if (error) return <p role="alert">{error.message}</p>;

    return (
        <>
            <p>
                <Link to="/admin">Back to admin page</Link>
            </p>
            <h1>Users Management</h1>

            {mutationError && <p role="alert">{mutationError}</p>}

            <section className="create-user">
                <h2>Create User</h2>
                <form onSubmit={handleCreate}>
                    <input name="username" placeholder="Username" required />
                    <input
                        name="password"
                        type="password"
                        placeholder="Password"
                        required
                    />
                    <input name="full_name" placeholder="Full name" required />
                    <input name="email" type="email" placeholder="Email" required />
                    <select name="role" defaultValue="student">
                        {ROLES.map((role) => (
                            <option key={role} value={role}>
                                {role}
                            </option>
                        ))}
                    </select>
                    <button type="submit">Create User</button>
                </form>
            </section>

            <section className="user-list">
                <h2>All Users</h2>
                {users && users.length > 0 ? (
                    <ul>
                        {users.map((listedUser) =>
                            editingUser?.id === listedUser.id ? (
                                <li key={listedUser.id}>
                                    <form
                                        key={`edit-${listedUser.id}`}
                                        onSubmit={(event) =>
                                            handleUpdate(event, listedUser.id)
                                        }
                                    >
                                        <input
                                            name="username"
                                            defaultValue={listedUser.username}
                                            required
                                        />
                                        <input
                                            name="full_name"
                                            defaultValue={listedUser.full_name ?? ""}
                                            required
                                        />
                                        <input
                                            name="email"
                                            type="email"
                                            defaultValue={listedUser.email ?? ""}
                                            required
                                        />
                                        <select
                                            name="role"
                                            defaultValue={listedUser.role}
                                        >
                                            {ROLES.map((role) => (
                                                <option key={role} value={role}>
                                                    {role}
                                                </option>
                                            ))}
                                        </select>
                                        <label>
                                            <input
                                                type="checkbox"
                                                name="disabled"
                                                defaultChecked={Boolean(
                                                    listedUser.disabled,
                                                )}
                                            />
                                            Disabled
                                        </label>
                                        <input
                                            name="password"
                                            type="password"
                                            placeholder="New password (optional)"
                                        />
                                        <button type="submit">Save</button>
                                        <button
                                            type="button"
                                            onClick={() => setEditingUser(null)}
                                        >
                                            Cancel
                                        </button>
                                    </form>
                                </li>
                            ) : (
                                <li key={listedUser.id}>
                                    <strong>{listedUser.username}</strong> (
                                    {listedUser.role})
                                    {listedUser.disabled ? " [disabled]" : ""}{" "}
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setOpenUserId(
                                                openUserId === listedUser.id
                                                    ? null
                                                    : listedUser.id,
                                            )
                                        }
                                    >
                                        {openUserId === listedUser.id
                                            ? "Hide details"
                                            : "View details"}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setEditingUser(listedUser)}
                                    >
                                        Edit
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => handleDelete(listedUser)}
                                        disabled={user?.id === listedUser.id}
                                    >
                                        Delete
                                    </button>
                                    {openUserId === listedUser.id && (
                                        <StudentDetails student={listedUser} />
                                    )}
                                </li>
                            ),
                        )}
                    </ul>
                ) : (
                    <p>No users found.</p>
                )}
            </section>
        </>
    );
}
