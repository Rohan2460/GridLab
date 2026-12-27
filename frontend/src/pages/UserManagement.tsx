import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import type { User } from "../api/auth";
import { coursesApi, type Course } from "../api/courses";
import { useAuth } from "../auth";
import UserListItem from "../components/UserListItem";
import { useApi } from "../hooks/useApi";
import { useMutation } from "../hooks/useMutation";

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
    const {
        run: mutate,
        error: mutationError,
        isPending: isMutating,
    } = useMutation();

    const [enrollment, setEnrollment] = useState<Record<number, Set<number>>>({});
    const [membersLoading, setMembersLoading] = useState(true);
    const [membersError, setMembersError] = useState<string | null>(null);
    const [openStudentId, setOpenStudentId] = useState<number | null>(null);

    useEffect(() => {
        if (!isInstructor || !courses) return;

        let ignore = false;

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
                const next: Record<number, Set<number>> = {};
                for (const [courseId, studentIds] of entries) {
                    next[courseId] = new Set(studentIds);
                }
                setEnrollment(next);
                setMembersError(null);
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
    }, [courses, isInstructor]);

    function updateEnrollment(courseId: number, studentId: number, enrolled: boolean) {
        setEnrollment((current) => {
            const studentIds = new Set(current[courseId] ?? []);
            if (enrolled) {
                studentIds.add(studentId);
            } else {
                studentIds.delete(studentId);
            }
            return { ...current, [courseId]: studentIds };
        });
    }

    function toggleEnrollment(course: Course, student: User, isEnrolled: boolean) {
        mutate(
            () =>
                isEnrolled
                    ? coursesApi.removeStudent(course.id, student.id)
                    : coursesApi.addStudent(course.id, student.id),
            () => updateEnrollment(course.id, student.id, !isEnrolled),
        );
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

            {mutationError && <p role="alert">{mutationError.message}</p>}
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
                                    <UserListItem
                                        user={student}
                                        isOpen={isOpen}
                                        onToggle={() =>
                                            setOpenStudentId(isOpen ? null : student.id)
                                        }
                                        label={
                                            student.full_name
                                                ? `(${student.full_name})`
                                                : null
                                        }
                                    >
                                        <h3>Courses</h3>
                                        {courses && courses.length > 0 ? (
                                            <ul>
                                                {courses.map((course) => {
                                                    const isEnrolled =
                                                        enrollment[course.id]?.has(
                                                            student.id,
                                                        ) ?? false;
                                                    return (
                                                        <li key={course.id}>
                                                            {course.title}{" "}
                                                            <button
                                                                type="button"
                                                                disabled={
                                                                    membersLoading ||
                                                                    isMutating
                                                                }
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
                                    </UserListItem>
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
