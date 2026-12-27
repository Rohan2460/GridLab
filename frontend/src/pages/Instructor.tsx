import { useState, type SubmitEvent } from "react";
import { Link } from "react-router";
import { coursesApi, type Course, type CourseStatus } from "../api/courses";
import { useAuth } from "../auth";
import CourseFormFields from "../components/CourseFormFields";
import { useApi } from "../hooks/useApi";
import { useMutation } from "../hooks/useMutation";

function readCourseForm(form: FormData) {
    return {
        code: String(form.get("code") ?? "").trim(),
        title: String(form.get("title") ?? "").trim(),
        status: String(form.get("status")) as CourseStatus,
    };
}

export default function CourseManagement() {
    const { user } = useAuth();
    const isAdmin = user?.role === "admin";
    const isInstructor = user?.role === "instructor";

    // Instructors see the courses they teach; admins can see every course.
    const request = isAdmin ? coursesApi.list_all : coursesApi.list_mine;
    const { data: courses, error, isLoading, reload } = useApi(request);
    const {
        run: mutate,
        error: mutationError,
        isPending: isSaving,
    } = useMutation();

    const [editingCourse, setEditingCourse] = useState<Course | null>(null);

    function handleCreate(event: SubmitEvent<HTMLFormElement>) {
        event.preventDefault();
        const formElement = event.currentTarget;
        const course = readCourseForm(new FormData(formElement));

        mutate(
            () => coursesApi.create(course),
            () => {
                formElement.reset();
                reload();
            },
        );
    }

    function handleUpdate(event: SubmitEvent<HTMLFormElement>, courseId: number) {
        event.preventDefault();
        const update = readCourseForm(new FormData(event.currentTarget));

        mutate(
            () => coursesApi.update(courseId, update),
            () => {
                setEditingCourse(null);
                reload();
            },
        );
    }

    function handleDelete(courseId: number) {
        if (!window.confirm("Delete this course and all its activities?")) return;
        mutate(() => coursesApi.delete(courseId), reload);
    }

    if (isLoading) return <p>Loading…</p>;
    if (error) return <p role="alert">{error.message}</p>;

    return (
        <>
            <h1>{isAdmin ? "Admin Page" : "Instructor Page"}</h1>

            {(isAdmin || isInstructor) && (
                <p>
                    <Link to={isAdmin ? "/admin/users" : "/instructor/students"}>
                        Users Management
                    </Link>
                </p>
            )}

            {mutationError && <p role="alert">{mutationError.message}</p>}

            {isInstructor && (
                <section className="create-course">
                    <h2>Create Course</h2>
                    <form onSubmit={handleCreate}>
                        <CourseFormFields />
                        <button type="submit" disabled={isSaving}>
                            Create Course
                        </button>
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
                                        <CourseFormFields course={course} />
                                        <button type="submit" disabled={isSaving}>
                                            Save
                                        </button>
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
                                            </button>{" "}
                                            <button
                                                type="button"
                                                onClick={() => handleDelete(course.id)}
                                                disabled={isSaving}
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
