import { useCallback, useState, type SubmitEvent } from "react";
import { Link, useParams } from "react-router";
import { activityApi, type Activity, type ActivityType } from "../api/activity";
import { coursesApi, type CourseMember } from "../api/courses";
import { homePathForRole, useAuth } from "../auth";
import ActivityFormFields from "../components/ActivityFormFields";
import UserListItem from "../components/UserListItem";
import { useApi } from "../hooks/useApi";
import { useMutation } from "../hooks/useMutation";

function readActivityForm(form: FormData) {
    const description = String(form.get("description") ?? "").trim();
    const dueOn = String(form.get("due_on") ?? "");
    return {
        type: String(form.get("type")) as ActivityType,
        title: String(form.get("title") ?? "").trim(),
        description: description || null,
        due_on: dueOn ? new Date(dueOn).toISOString() : null,
    };
}

export default function Course() {
    const params = useParams();
    const { user } = useAuth();
    const courseId = Number(params.courseId);
    const isInstructor = user?.role === "instructor";
    const isStudent = user?.role === "student";
    const backPath = homePathForRole(user?.role);

    const loadCourse = useCallback(() => coursesApi.get(courseId), [courseId]);
    const loadActivities = useCallback(
        () => activityApi.list_by_course(courseId),
        [courseId],
    );
    const loadMembers = useCallback(
        () => (isInstructor ? coursesApi.members(courseId) : Promise.resolve([])),
        [courseId, isInstructor],
    );
    const loadStudents = useCallback(
        () => (isInstructor ? coursesApi.list_students() : Promise.resolve([])),
        [isInstructor],
    );

    const { data: course, error: courseError, isLoading: courseLoading } = useApi(loadCourse);
    const {
        data: activities,
        error: activitiesError,
        isLoading: activitiesLoading,
        reload: reloadActivities,
    } = useApi(loadActivities);
    const {
        data: members,
        error: membersError,
        isLoading: membersLoading,
        reload: reloadMembers,
    } = useApi(loadMembers);
    const {
        data: allStudents,
        error: studentsError,
        isLoading: studentsLoading,
    } = useApi(loadStudents);
    const {
        run: mutate,
        error: mutationError,
        isPending,
    } = useMutation();

    const [editingActivity, setEditingActivity] = useState<Activity | null>(null);
    const [openStudentId, setOpenStudentId] = useState<number | null>(null);
    const [studentToAdd, setStudentToAdd] = useState("");

    function handleCreateActivity(event: SubmitEvent<HTMLFormElement>) {
        event.preventDefault();
        const formElement = event.currentTarget;
        const activity = readActivityForm(new FormData(formElement));

        mutate(
            () => activityApi.create(courseId, activity),
            () => {
                formElement.reset();
                reloadActivities();
            },
        );
    }

    function handleUpdateActivity(
        event: SubmitEvent<HTMLFormElement>,
        activityId: number,
    ) {
        event.preventDefault();
        const update = readActivityForm(new FormData(event.currentTarget));

        mutate(
            () => activityApi.update(activityId, update),
            () => {
                setEditingActivity(null);
                reloadActivities();
            },
        );
    }

    function handleDeleteActivity(activity: Activity) {
        if (!window.confirm(`Delete activity "${activity.title}"?`)) return;
        mutate(() => activityApi.delete(activity.id), reloadActivities);
    }

    function handleAddStudent() {
        const studentId = Number(studentToAdd);
        if (!studentId) return;

        mutate(
            () => coursesApi.addStudent(courseId, studentId),
            () => {
                setStudentToAdd("");
                reloadMembers();
            },
        );
    }

    function handleRemoveStudent(student: CourseMember) {
        if (!window.confirm(`Remove ${student.username} from this course?`)) return;
        mutate(
            () => coursesApi.removeStudent(courseId, student.id),
            reloadMembers,
        );
    }

    if (
        courseLoading ||
        activitiesLoading ||
        (isInstructor && (membersLoading || studentsLoading))
    ) {
        return <p>Loading…</p>;
    }
    if (courseError) return <p role="alert">{courseError.message}</p>;
    if (activitiesError) return <p role="alert">{activitiesError.message}</p>;
    if (isInstructor && membersError) return <p role="alert">{membersError.message}</p>;
    if (isInstructor && studentsError) return <p role="alert">{studentsError.message}</p>;

    const enrolledStudents = (members ?? []).filter((member) => member.role === "student");
    const enrolledIds = new Set(enrolledStudents.map((student) => student.id));
    const availableStudents = (allStudents ?? []).filter(
        (student) => !enrolledIds.has(student.id),
    );

    return (
        <>
            <p>
                <Link to={backPath}>Back to courses</Link>
            </p>
            <h1>{course?.title ?? `Course ${courseId}`}</h1>

            {mutationError && <p role="alert">{mutationError.message}</p>}

            {isInstructor && (
                <section className="create-activity">
                    <h2>Create Activity</h2>
                    <form onSubmit={handleCreateActivity}>
                        <ActivityFormFields />
                        <button type="submit" disabled={isPending}>
                            Create Activity
                        </button>
                    </form>
                </section>
            )}

            <div className="activity-list">
                <h2>Activities</h2>
                {activities && activities.length > 0 ? (
                    <ul>
                        {activities.map((activity) =>
                            editingActivity?.id === activity.id ? (
                                <li key={activity.id}>
                                    <form
                                        key={`edit-${activity.id}`}
                                        onSubmit={(event) =>
                                            handleUpdateActivity(event, activity.id)
                                        }
                                    >
                                        <ActivityFormFields activity={activity} />
                                        <button type="submit" disabled={isPending}>
                                            Save
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setEditingActivity(null)}
                                        >
                                            Cancel
                                        </button>
                                    </form>
                                </li>
                            ) : (
                                <li key={activity.id}>
                                    <strong>{activity.title}</strong> ({activity.type})
                                    {activity.description && <p>{activity.description}</p>}
                                    <p>
                                        {activity.due_on
                                            ? `Due: ${new Date(activity.due_on).toLocaleString()}`
                                            : "No due date"}
                                    </p>
                                    {isStudent && (
                                        <Link
                                            className="button button-primary"
                                            to={`/workspace/${activity.id}`}
                                            state={{ backTo: `/courses/${courseId}` }}
                                        >
                                            Open Workspace
                                        </Link>
                                    )}
                                    {isInstructor && (
                                        <>
                                            <Link
                                                className="button"
                                                to={`/courses/${courseId}/activities/${activity.id}/submissions`}
                                            >
                                                View Submissions
                                            </Link>{" "}
                                            <button
                                                type="button"
                                                onClick={() => setEditingActivity(activity)}
                                            >
                                                Edit
                                            </button>{" "}
                                            <button
                                                type="button"
                                                onClick={() => handleDeleteActivity(activity)}
                                                disabled={isPending}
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
                    <p>No activities yet.</p>
                )}
            </div>

            {isInstructor && (
                <section className="course-students">
                    <h2>Enrolled Students</h2>
                    {enrolledStudents.length > 0 ? (
                        <ul>
                            {enrolledStudents.map((student) => {
                                const isOpen = openStudentId === student.id;
                                return (
                                    <li key={student.id}>
                                        <UserListItem
                                            user={student}
                                            isOpen={isOpen}
                                            onToggle={() =>
                                                setOpenStudentId(
                                                    isOpen ? null : student.id,
                                                )
                                            }
                                            label={
                                                student.full_name
                                                    ? `(${student.full_name})`
                                                    : null
                                            }
                                            actions={
                                                <>
                                                    <Link
                                                        className="button"
                                                        to={`/courses/${courseId}/submissions?status=draft,pending&student=${student.id}`}
                                                    >
                                                        View Submissions
                                                    </Link>{" "}
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            handleRemoveStudent(student)
                                                        }
                                                        disabled={isPending}
                                                    >
                                                        Remove
                                                    </button>
                                                </>
                                            }
                                        />
                                    </li>
                                );
                            })}
                        </ul>
                    ) : (
                        <p>No students enrolled.</p>
                    )}

                    <h3>Add Student</h3>
                    {availableStudents.length > 0 ? (
                        <div>
                            <select
                                value={studentToAdd}
                                onChange={(event) => setStudentToAdd(event.target.value)}
                                disabled={isPending}
                            >
                                <option value="">Select student</option>
                                {availableStudents.map((student) => (
                                    <option key={student.id} value={student.id}>
                                        {student.username}
                                        {student.full_name
                                            ? ` (${student.full_name})`
                                            : ""}
                                    </option>
                                ))}
                            </select>{" "}
                            <button
                                type="button"
                                onClick={handleAddStudent}
                                disabled={!studentToAdd || isPending}
                            >
                                Add Student
                            </button>
                        </div>
                    ) : (
                        <p>All students are already enrolled.</p>
                    )}
                </section>
            )}
        </>
    );
}
