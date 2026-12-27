import type { User } from "../api/auth";

export default function StudentDetails({ student }: { student: User }) {
    return (
        <dl className="student-details">
            <dt>ID</dt>
            <dd>{student.id}</dd>

            <dt>Username</dt>
            <dd>{student.username}</dd>

            <dt>Full name</dt>
            <dd>{student.full_name || "—"}</dd>

            <dt>Email</dt>
            <dd>{student.email || "—"}</dd>

            <dt>Role</dt>
            <dd>{student.role}</dd>

            <dt>Status</dt>
            <dd>{student.disabled ? "Disabled" : "Active"}</dd>
        </dl>
    );
}
