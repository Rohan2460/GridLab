import { useAuth } from './auth';
import { Routes, Route } from "react-router";
import  Login  from './pages/Login.tsx'
import Workspace from './pages/Workspace.tsx'
import Student from './pages/Student.tsx'
import Course from './pages/Course.tsx'
import Instructor from './pages/Instructor.tsx'
import Admin from './pages/Admin.tsx'
import UserManagement from './pages/UserManagement.tsx'
import AdminUsers from './pages/AdminUsers.tsx'
import LoginForm from './pages/Login.tsx';

function Index() {
    const { status, user, logout, refreshUser } = useAuth();
    
    if (status === 'loading') return <p>Loading…</p>;
    if (status === 'error') {
        return <button onClick={() => refreshUser().catch(() => {})}>Retry</button>;
    }
    if (status === 'unauthenticated') return <LoginForm />;
    
    return (
        <div>
            <h1>Home page</h1>
            <p> Status: {status} | User: {user.username} ({user.full_name})</p>
            
            <ul>
                <li><a href="/workspace">workspace</a></li>
                <li><a href="/login">login</a></li>
                {user.role === 'student' && <li><a href="/student">student</a></li>}
                {user.role === 'instructor' && <li><a href="/instructor">instructor</a></li>}
                {user.role === 'admin' && <li><a href="/admin">admin</a></li>}
            </ul>
            <button onClick={() => logout().catch((e) => alert(e.message))}>Log out</button>
        </div>
    );
}

export default function App() {
    return (
        <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/login" element={<Login />} />
            <Route path="/workspace" element={<Workspace />} />
            <Route path="/student" element={<Student />} />
            <Route path="/instructor" element={<Instructor />} />
            <Route path="/instructor/students" element={<UserManagement />} />
            <Route path="/admin" element={<Admin />} />
            <Route path="/admin/users" element={<AdminUsers />} />
            <Route path="/courses/:courseId" element={<Course />} />
        </Routes>
    )
}

