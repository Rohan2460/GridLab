import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import type { User } from "../api/auth";
import { coursesApi, type Course } from "../api/courses";
import { useAuth } from "../auth";
import StudentDetails from "../components/StudentDetails";
import { useApi } from "../hooks/useApi";

export default function UserManagement() {
    const { user } = useAuth();
    const isInstructor = user?.role === "instructor";

    const loadCourses = useCallback(
        () => (isInstructor ? coursesApi.list_mine() : Promise.resolve([])),
        [isInstructor],
    );
    const loadStudents = useCallback(
        () => (isInstructor ? coursesApi.list_students() : Promise.resolve([])),
        [isInstructor],
    );

    const {
        data: courses,
        error: coursesError,
        isLoading: coursesLoading,
    } = useApi(loadCourses);
    const {
        data: students,
        error: studentsError,
        isLoading: studentsLoading,
    } = useApi(loadStudents);

    const [enrollment, setEnrollment] = useState<Record<number, number[]>>({});
    const [membersLoading, setMembersLoading] = useState(false);
    const [membersError, setMembersError] = useState<string | null>(null);
    const [membersVersion, setMembersVersion] = useState(0);
    const [openStudentId, setOpenStudentId] = useState<number | null>(null);
    const [mutationError, setMutationError] = useState<string | null>(null);

    useEffect(() => {
        if (!isInstructor || !courses) return;

        let ignore = false;
        setMembersLoading(true);
        setMembersError(null);

        Promise.all(
            courses.map(async (course) => {
                const members = await coursesApi.members(course.id);
                const studentIds = members
                    .filter((member) => member.role === "student")
                    .map((member) => member.id);
                return [course.id, studentIds] as const;
            }),
        )
            .then((entries) => {
                if (ignore) return;
                const next: Record<number, number[]> = {};
                for (const [courseId, studentIds] of entries) {
                    next[courseId] = [...studentIds];
                }
                setEnrollment(next);
            })
            .catch((caught: Error) => {
                if (!ignore) setMembersError(caught.message);
            })
            .finally(() => {
                if (!ignore) setMembersLoading(false);
            });

        return () => {
            ignore = true;
        };
    }, [courses, isInstructor, membersVersion]);

    async function toggleEnrollment(
        course: Course,
        student: User,
        isEnrolled: boolean,
    ) {
        setMutationError(null);
        try {
            if (isEnrolled) {
                await coursesApi.removeStudent(course.id, student.id);
            } else {
                await coursesApi.addStudent(course.id, student.id);
            }
            setMembersVersion((version) => version + 1);
        } catch (caught) {
            setMutationError((caught as Error).message);
        }
    }

    if (!isInstructor) {
        return <p role="alert">Only instructors can manage students.</p>;
    }
    if (coursesLoading || studentsLoading) return <p>Loading…</p>;
    if (coursesError) return <p role="alert">{coursesError.message}</p>;
    if (studentsError) return <p role="alert">{studentsError.message}</p>;

    return (
        <>
            <p>
                <Link to="/instructor">Back to instructor page</Link>
            </p>
            <h1>Users Management</h1>

            {mutationError && <p role="alert">{mutationError}</p>}
            {membersError && <p role="alert">{membersError}</p>}
            {membersLoading && <p>Loading enrollments…</p>}

            <section className="student-list">
                <h2>Students</h2>
                {students && students.length > 0 ? (
                    <ul>
                        {students.map((student) => {
                            const isOpen = openStudentId === student.id;
                            return (
                                <li key={student.id}>
                                    <strong>{student.username}</strong>
                                    {student.full_name ? ` (${student.full_name})` : ""}{" "}
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setOpenStudentId(isOpen ? null : student.id)
                                        }
                                    >
                                        {isOpen ? "Hide details" : "View details"}
                                    </button>
                                    {isOpen && (
                                        <>
                                            <StudentDetails student={student} />
                                            <h3>Courses</h3>
                                            {courses && courses.length > 0 ? (
                                                <ul>
                                                    {courses.map((course) => {
                                                        const isEnrolled =
                                                            enrollment[course.id]?.includes(
                                                                student.id,
                                                            ) ?? false;
                                                        return (
                                                            <li key={course.id}>
                                                                {course.title}{" "}
                                                                <button
                                                                    type="button"
                                                                    disabled={membersLoading}
                                                                    onClick={() =>
                                                                        toggleEnrollment(
                                                                            course,
                                                                            student,
                                                                            isEnrolled,
                                                                        )
                                                                    }
                                                                >
                                                                    {isEnrolled
                                                                        ? "Remove from course"
                                                                        : "Add to course"}
                                                                </button>
                                                            </li>
                                                        );
                                                    })}
                                                </ul>
                                            ) : (
                                                <p>No courses available.</p>
                                            )}
                                        </>
                                    )}
                                </li>
                            );
                        })}
                    </ul>
                ) : (
                    <p>No students found.</p>
                )}
            </section>
        </>
    );
}
