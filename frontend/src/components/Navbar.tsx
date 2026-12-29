import { Link, NavLink, useLocation, useNavigate } from "react-router";
import { homePathForRole, useAuth } from "../auth";
import { useMutation } from "../hooks/useMutation";
import "./Navbar.css";

export type WorkspaceNavActions = {
    onSubmit: () => void;
};

interface NavbarProps {
    workspaceActions?: WorkspaceNavActions | null;
}

export default function Navbar({ workspaceActions }: NavbarProps) {
    const { user, logout } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const { run: logoutRequest, error, isPending } = useMutation();

    if (!user) return null;

    const homePath = homePathForRole(user.role);
    const isWorkspace = location.pathname.startsWith("/workspace");
    const workspaceBackPath =
        (location.state as { backTo?: string } | null)?.backTo ?? homePath;

    return (
        <header className="navbar">
            <div className="navbar-inner">
                <Link to={homePath} className="navbar-brand">
                    <span className="navbar-brand-mark" aria-hidden="true">
                        G
                    </span>
                    <span>GridLab</span>
                </Link>

                {isWorkspace ? (
                    <Link to={workspaceBackPath} className="navbar-back">
                        <span aria-hidden="true">←</span>
                        Back to activities
                    </Link>
                ) : (
                    <nav className="navbar-nav" aria-label="Main navigation">
                        <NavLink to={homePath} end className="navbar-link">
                            Home
                        </NavLink>
                        <NavLink to="/profile" className="navbar-link">
                            Profile
                        </NavLink>
                    </nav>
                )}

                <div className="navbar-account">
                    {error && (
                        <span className="navbar-error" role="alert">
                            {error.message}
                        </span>
                    )}
                    {isWorkspace && (
                        <button
                            type="button"
                            className="navbar-submit"
                            onClick={() => workspaceActions?.onSubmit()}
                            disabled={!workspaceActions}
                        >
                            Submit
                        </button>
                    )}
                    <div className="navbar-user">
                        <span className="navbar-user-name">
                            {user.full_name || user.username}
                        </span>
                        <span className="navbar-user-role">{user.role}</span>
                    </div>
                    <button
                        type="button"
                        className="navbar-logout"
                        onClick={() =>
                            logoutRequest(logout, () =>
                                navigate("/login", { replace: true }),
                            )
                        }
                        disabled={isPending}
                    >
                        {isPending ? "Logging out…" : "Log out"}
                    </button>
                </div>
            </div>
        </header>
    );
}
