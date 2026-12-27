import { type SubmitEvent } from "react";
import { Navigate } from "react-router";
import { homePathForRole, useAuth } from "../auth";
import { useMutation } from "../hooks/useMutation";
import "./Login.css";

export default function Login() {
    const { status, user, login } = useAuth();
    const { run, error, isPending } = useMutation();

    if (status === "loading") return <p>Loading…</p>;
    if (status === "authenticated" && user) {
        return <Navigate to={homePathForRole(user.role)} replace />;
    }

    function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
        event.preventDefault();
        const form = new FormData(event.currentTarget);

        run(() =>
            login({
                username: String(form.get("username") ?? "").trim(),
                password: String(form.get("password") ?? ""),
            }),
        );
    }

    return (
        <section className="login-page">
            <div className="login-card">
                <div className="login-brand">
                    <span className="login-brand-mark" aria-hidden="true">
                        G
                    </span>
                    <span>GridLab</span>
                </div>

                <h1>Login</h1>

                <form className="login-form" onSubmit={handleSubmit}>
                    {error && (
                        <p className="login-error" role="alert">
                            {error.message}
                        </p>
                    )}

                    <label className="login-field">
                        <span>Username</span>
                        <input
                            name="username"
                            autoComplete="username"
                            placeholder="Enter your username"
                            autoFocus
                            required
                        />
                    </label>

                    <label className="login-field">
                        <span>Password</span>
                        <input
                            name="password"
                            type="password"
                            autoComplete="current-password"
                            placeholder="Enter your password"
                            required
                        />
                    </label>

                    <button
                        type="submit"
                        className="button button-primary login-submit"
                        disabled={isPending}
                    >
                        {isPending ? "Signing in…" : "Sign in"}
                    </button>
                </form>
            </div>
        </section>
    );
}
