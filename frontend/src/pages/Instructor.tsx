import { useState, type SubmitEvent } from "react";
import { Link } from "react-router";
import { coursesApi, type Course, type CourseStatus } from "../api/courses";
import { useAuth } from "../auth";
import { useApi } from "../hooks/useApi";

const COURSE_STATUSES: CourseStatus[] = ["upcoming", "live", "completed"];

function readCourseForm(form: FormData) {
    return {
        code: String(form.get("code") ?? "").trim(),
        title: String(form.get("title") ?? "").trim(),
        status: String(form.get("status")) as CourseStatus,
    };
}

export default function Instructor() {
    const { user } = useAuth();
    const isAdmin = user?.role === "admin";
    const isInstructor = user?.role === "instructor";

    // Instructors see the courses they teach; admins can see every course.
    const request = isAdmin ? coursesApi.list_all : coursesApi.list_mine;
    const { data: courses, error, isLoading, reload } = useApi(request);

    const [editingCourse, setEditingCourse] = useState<Course | null>(null);
    const [mutationError, setMutationError] = useState<string | null>(null);

    async function handleCreate(event: SubmitEvent<HTMLFormElement>) {
        event.preventDefault();
        const formElement = event.currentTarget;
        setMutationError(null);
        try {
            await coursesApi.create(readCourseForm(new FormData(formElement)));
            formElement.reset();
            reload();
        } catch (caught) {
            setMutationError((caught as Error).message);
        }
    }

    async function handleUpdate(event: SubmitEvent<HTMLFormElement>, courseId: number) {
        event.preventDefault();
        setMutationError(null);
        try {
            await coursesApi.update(courseId, readCourseForm(new FormData(event.currentTarget)));
            setEditingCourse(null);
            reload();
        } catch (caught) {
            setMutationError((caught as Error).message);
        }
    }

    async function handleDelete(courseId: number) {
        if (!window.confirm("Delete this course and all its activities?")) return;
        setMutationError(null);
        try {
            await coursesApi.delete(courseId);
            reload();
        } catch (caught) {
            setMutationError((caught as Error).message);
        }
    }

    if (isLoading) return <p>Loading…</p>;
    if (error) return <p role="alert">{error.message}</p>;

    return (
        <>
            <h1>{isAdmin ? "Admin Page" : "Instructor Page"}</h1>

            {isInstructor && (
                <p>
                    <Link to="/instructor/students">Users Management</Link>
                </p>
            )}
            {isAdmin && (
                <p>
                    <Link to="/admin/users">Users Management</Link>
                </p>
            )}

            {mutationError && <p role="alert">{mutationError}</p>}

            {isInstructor && (
                <section className="create-course">
                    <h2>Create Course</h2>
                    <form onSubmit={handleCreate}>
                        <input name="code" placeholder="Course code" required />
                        <input name="title" placeholder="Course title" required />
                        <select name="status" defaultValue="upcoming">
                            {COURSE_STATUSES.map((status) => (
                                <option key={status} value={status}>
                                    {status}
                                </option>
                            ))}
                        </select>
                        <button type="submit">Create Course</button>
                    </form>
                </section>
            )}

            <div className="course-list">
                <p>{isAdmin ? "All Courses" : "My Courses"}</p>
                {courses && courses.length > 0 ? (
                    <ul>
                        {courses.map((course) =>
                            editingCourse?.id === course.id ? (
                                <li key={course.id}>
                                    <form
                                        key={`edit-${course.id}`}
                                        onSubmit={(event) => handleUpdate(event, course.id)}
                                    >
                                        <input
                                            name="code"
                                            defaultValue={course.code}
                                            required
                                        />
                                        <input
                                            name="title"
                                            defaultValue={course.title}
                                            required
                                        />
                                        <select name="status" defaultValue={course.status}>
                                            {COURSE_STATUSES.map((status) => (
                                                <option key={status} value={status}>
                                                    {status}
                                                </option>
                                            ))}
                                        </select>
                                        <button type="submit">Save</button>
                                        <button
                                            type="button"
                                            onClick={() => setEditingCourse(null)}
                                        >
                                            Cancel
                                        </button>
                                    </form>
                                </li>
                            ) : (
                                <li key={course.id}>
                                    <Link to={`/courses/${course.id}`}>{course.title}</Link>{" "}
                                    ({course.code}, {course.status})
                                    {isInstructor && (
                                        <>
                                            {" "}
                                            <button
                                                type="button"
                                                onClick={() => setEditingCourse(course)}
                                            >
                                                Edit
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleDelete(course.id)}
                                            >
                                                Delete
                                            </button>
                                        </>
                                    )}
                                </li>
                            ),
                        )}
                    </ul>
                ) : (
                    <p>No courses yet.</p>
                )}
            </div>
        </>
    );
}
