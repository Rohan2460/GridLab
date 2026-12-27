import { Navigate, Route, Routes, useLocation } from "react-router";
import { homePathForRole, useAuth } from "./auth";
import Navbar from "./components/Navbar";
import Admin from "./pages/Admin";
import AdminUsers from "./pages/AdminUsers";
import Course from "./pages/Course";
import Instructor from "./pages/Instructor";
import Login from "./pages/Login";
import Profile from "./pages/Profile";
import Student from "./pages/Student";
import UserManagement from "./pages/UserManagement";
import Workspace from "./pages/Workspace";

function HomeRedirect() {
    const { status, user, refreshUser } = useAuth();

    if (status === "loading") return <p>Loading…</p>;
    if (status === "error") {
        return (
            <button
                type="button"
                className="button button-primary"
                onClick={() => refreshUser().catch(() => {})}
            >
                Retry
            </button>
        );
    }
    if (status === "unauthenticated" || !user) {
        return <Navigate to="/login" replace />;
    }
    return <Navigate to={homePathForRole(user.role)} replace />;
}

export default function App() {
    const { status } = useAuth();
    const location = useLocation();
    const isAuthenticated = status === "authenticated";
    const isWorkspace = location.pathname === "/workspace";
    const mainClassName = `site-main${isWorkspace ? " site-main--workspace" : ""}`;

    return (
        <div className="site-shell">
            {isAuthenticated && <Navbar />}
            <main className={mainClassName}>
                <Routes>
                    <Route path="/" element={<HomeRedirect />} />
                    <Route path="/login" element={<Login />} />
                    <Route path="/profile" element={<Profile />} />
                    <Route path="/workspace" element={<Workspace />} />
                    <Route path="/student" element={<Student />} />
                    <Route path="/instructor" element={<Instructor />} />
                    <Route path="/instructor/students" element={<UserManagement />} />
                    <Route path="/admin" element={<Admin />} />
                    <Route path="/admin/users" element={<AdminUsers />} />
                    <Route path="/courses/:courseId" element={<Course />} />
                </Routes>
            </main>
        </div>
    );
}
