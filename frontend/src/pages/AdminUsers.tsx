import { useCallback, useState, type SubmitEvent } from "react";
import { Link } from "react-router";
import { authApi, type UpdateUser, type User, type UserRole } from "../api/auth";
import { useAuth } from "../auth";
import UserListItem from "../components/UserListItem";
import { useApi } from "../hooks/useApi";
import { useMutation } from "../hooks/useMutation";

const ROLES: UserRole[] = ["student", "instructor", "admin"];

export default function AdminUsers() {
    const { user } = useAuth();
    const isAdmin = user?.role === "admin";

    const loadUsers = useCallback(
        () => (isAdmin ? authApi.list_users() : Promise.resolve([])),
        [isAdmin],
    );
    const { data: users, error, isLoading, reload } = useApi(loadUsers);
    const {
        run: mutate,
        error: mutationError,
        isPending: isSaving,
    } = useMutation();

    const [editingUserId, setEditingUserId] = useState<number | null>(null);
    const [openUserId, setOpenUserId] = useState<number | null>(null);

    function handleCreate(event: SubmitEvent<HTMLFormElement>) {
        event.preventDefault();
        const formElement = event.currentTarget;
        const form = new FormData(formElement);
        const newUser = {
            ...readProfile(form),
            password: String(form.get("password") ?? ""),
        };

        mutate(
            () => authApi.createUser(newUser),
            () => {
                formElement.reset();
                reload();
            },
        );
    }

    function handleUpdate(event: SubmitEvent<HTMLFormElement>, target: User) {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const password = String(form.get("password") ?? "");
        const update: UpdateUser = {
            ...readProfile(form),
            disabled: form.get("disabled") === "on",
        };
        if (password) update.password = password;
        // Locked inputs aren't submitted, so keep your own access as it is.
        if (target.id === user?.id) {
            update.role = target.role;
            update.disabled = false;
        }

        mutate(
            () => authApi.updateUser(target.id, update),
            () => {
                setEditingUserId(null);
                reload();
            },
        );
    }

    function handleDelete(target: User) {
        if (!window.confirm(`Delete user "${target.username}"?`)) return;
        mutate(() => authApi.deleteUser(target.id), reload);
    }

    if (!isAdmin) return <p role="alert">Only admins can manage users.</p>;
    if (isLoading) return <p>Loading…</p>;
    if (error) return <p role="alert">{error.message}</p>;

    return (
        <>
            <p>
                <Link to="/admin">Back to admin page</Link>
            </p>
            <h1>Users Management</h1>

            {mutationError && <p role="alert">{mutationError.message}</p>}

            <section className="create-user">
                <h2>Create User</h2>
                <form onSubmit={handleCreate}>
                    <ProfileFields />
                    <input
                        name="password"
                        type="password"
                        placeholder="Password"
                        required
                    />
                    <button type="submit" disabled={isSaving}>
                        Create User
                    </button>
                </form>
            </section>

            <section className="user-list">
                <h2>All Users</h2>
                {users && users.length > 0 ? (
                    <ul>
                        {users.map((listedUser) => {
                            const isSelf = user?.id === listedUser.id;
                            const isOpen = openUserId === listedUser.id;

                            return (
                                <li key={listedUser.id}>
                                    {editingUserId === listedUser.id ? (
                                        <EditUserForm
                                            user={listedUser}
                                            isSelf={isSelf}
                                            isSaving={isSaving}
                                            onSubmit={(event) =>
                                                handleUpdate(event, listedUser)
                                            }
                                            onCancel={() => setEditingUserId(null)}
                                        />
                                    ) : (
                                        <UserListItem
                                            user={listedUser}
                                            isOpen={isOpen}
                                            onToggle={() =>
                                                setOpenUserId(
                                                    isOpen ? null : listedUser.id,
                                                )
                                            }
                                            label={
                                                <>
                                                    ({listedUser.role})
                                                    {listedUser.disabled
                                                        ? " [disabled]"
                                                        : ""}
                                                </>
                                            }
                                            actions={
                                                <>
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setEditingUserId(listedUser.id)
                                                        }
                                                    >
                                                        Edit
                                                    </button>{" "}
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            handleDelete(listedUser)
                                                        }
                                                        disabled={isSelf || isSaving}
                                                    >
                                                        Delete
                                                    </button>
                                                </>
                                            }
                                        />
                                    )}
                                </li>
                            );
                        })}
                    </ul>
                ) : (
                    <p>No users found.</p>
                )}
            </section>
        </>
    );
}

/** Reads the fields shared by the create and edit forms. */
function readProfile(form: FormData) {
    const text = (name: string) => String(form.get(name) ?? "").trim();
    return {
        username: text("username"),
        full_name: text("full_name"),
        email: text("email"),
        role: text("role") as UserRole,
    };
}

/** Inputs shared by the create and edit forms. Pass `user` to prefill them. */
function ProfileFields({ user, lockRole }: { user?: User; lockRole?: boolean }) {
    return (
        <>
            <input
                name="username"
                placeholder="Username"
                defaultValue={user?.username}
                required
            />
            <input
                name="full_name"
                placeholder="Full name"
                defaultValue={user?.full_name ?? ""}
                required
            />
            <input
                name="email"
                type="email"
                placeholder="Email"
                defaultValue={user?.email ?? ""}
            />
            <select
                name="role"
                defaultValue={user?.role ?? "student"}
                disabled={lockRole}
            >
                {ROLES.map((role) => (
                    <option key={role} value={role}>
                        {role}
                    </option>
                ))}
            </select>
        </>
    );
}

interface EditUserFormProps {
    user: User;
    isSelf: boolean;
    isSaving: boolean;
    onSubmit: (event: SubmitEvent<HTMLFormElement>) => void;
    onCancel: () => void;
}

function EditUserForm({
    user,
    isSelf,
    isSaving,
    onSubmit,
    onCancel,
}: EditUserFormProps) {
    return (
        <form onSubmit={onSubmit}>
            <ProfileFields user={user} lockRole={isSelf} />
            <label>
                <input
                    type="checkbox"
                    name="disabled"
                    defaultChecked={Boolean(user.disabled)}
                    disabled={isSelf}
                />
                Disabled
            </label>
            <input
                name="password"
                type="password"
                placeholder="New password (optional)"
            />
            <button type="submit" disabled={isSaving}>
                Save
            </button>
            <button type="button" onClick={onCancel}>
                Cancel
            </button>
        </form>
    );
}
