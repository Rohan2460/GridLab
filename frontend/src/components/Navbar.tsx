import { Link, NavLink, useNavigate } from "react-router";
import { homePathForRole, useAuth } from "../auth";
import { useMutation } from "../hooks/useMutation";
import "./Navbar.css";

export default function Navbar() {
    const { user, logout } = useAuth();
    const navigate = useNavigate();
    const { run: logoutRequest, error, isPending } = useMutation();

    if (!user) return null;

    const homePath = homePathForRole(user.role);

    return (
        <header className="navbar">
            <div className="navbar-inner">
                <Link to={homePath} className="navbar-brand">
                    <span className="navbar-brand-mark" aria-hidden="true">
                        G
                    </span>
                    <span>GridLab</span>
                </Link>

                <nav className="navbar-nav" aria-label="Main navigation">
                    <NavLink to={homePath} end className="navbar-link">
                        Home
                    </NavLink>
                    <NavLink to="/workspace" className="navbar-link">
                        Workspace
                    </NavLink>
                    <NavLink to="/profile" className="navbar-link">
                        Profile
                    </NavLink>
                </nav>

                <div className="navbar-account">
                    {error && (
                        <span className="navbar-error" role="alert">
                            {error.message}
                        </span>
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
