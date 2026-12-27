import { useCallback, useState, type SubmitEvent } from "react";
import { Link, useParams } from "react-router";
import { activityApi, type Activity, type ActivityType } from "../api/activity";
import { coursesApi, type CourseMember } from "../api/courses";
import { useAuth } from "../auth";
import StudentDetails from "../components/StudentDetails";
import { useApi } from "../hooks/useApi";

const ACTIVITY_TYPES: ActivityType[] = ["programming", "exam", "quiz"];

function toDateTimeLocal(iso: string | null): string {
    if (!iso) return "";
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return "";
    const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
    return local.toISOString().slice(0, 16);
}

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
    const backPath =
        user?.role === "admin"
            ? "/admin"
            : user?.role === "instructor"
              ? "/instructor"
              : "/student";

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

    const [editingActivity, setEditingActivity] = useState<Activity | null>(null);
    const [mutationError, setMutationError] = useState<string | null>(null);
    const [openStudentId, setOpenStudentId] = useState<number | null>(null);
    const [studentToAdd, setStudentToAdd] = useState("");

    async function handleCreateActivity(event: SubmitEvent<HTMLFormElement>) {
        event.preventDefault();
        const formElement = event.currentTarget;
        setMutationError(null);
        try {
            await activityApi.create(courseId, readActivityForm(new FormData(formElement)));
            formElement.reset();
            reloadActivities();
        } catch (caught) {
            setMutationError((caught as Error).message);
        }
    }

    async function handleUpdateActivity(
        event: SubmitEvent<HTMLFormElement>,
        activityId: number,
    ) {
        event.preventDefault();
        setMutationError(null);
        try {
            await activityApi.update(
                activityId,
                readActivityForm(new FormData(event.currentTarget)),
            );
            setEditingActivity(null);
            reloadActivities();
        } catch (caught) {
            setMutationError((caught as Error).message);
        }
    }

    async function handleDeleteActivity(activity: Activity) {
        if (!window.confirm(`Delete activity "${activity.title}"?`)) return;
        setMutationError(null);
        try {
            await activityApi.delete(activity.id);
            reloadActivities();
        } catch (caught) {
            setMutationError((caught as Error).message);
        }
    }

    async function handleAddStudent() {
        const studentId = Number(studentToAdd);
        if (!studentId) return;
        setMutationError(null);
        try {
            await coursesApi.addStudent(courseId, studentId);
            setStudentToAdd("");
            reloadMembers();
        } catch (caught) {
            setMutationError((caught as Error).message);
        }
    }

    async function handleRemoveStudent(student: CourseMember) {
        if (!window.confirm(`Remove ${student.username} from this course?`)) return;
        setMutationError(null);
        try {
            await coursesApi.removeStudent(courseId, student.id);
            reloadMembers();
        } catch (caught) {
            setMutationError((caught as Error).message);
        }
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
    const availableStudents = (allStudents ?? []).filter(
        (student) =>
            !enrolledStudents.some((enrolled) => enrolled.id === student.id),
    );

    return (
        <>
            <p>
                <Link to={backPath}>Back to courses</Link>
            </p>
            <h1>{course?.title ?? `Course ${courseId}`}</h1>

            {mutationError && <p role="alert">{mutationError}</p>}

            {isInstructor && (
                <section className="create-activity">
                    <h2>Create Activity</h2>
                    <form onSubmit={handleCreateActivity}>
                        <select name="type" defaultValue="programming">
                            {ACTIVITY_TYPES.map((type) => (
                                <option key={type} value={type}>
                                    {type}
                                </option>
                            ))}
                        </select>
                        <input name="title" placeholder="Activity title" required />
                        <textarea name="description" placeholder="Description" />
                        <input type="datetime-local" name="due_on" />
                        <button type="submit">Create Activity</button>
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
                                        <select name="type" defaultValue={activity.type}>
                                            {ACTIVITY_TYPES.map((type) => (
                                                <option key={type} value={type}>
                                                    {type}
                                                </option>
                                            ))}
                                        </select>
                                        <input
                                            name="title"
                                            defaultValue={activity.title}
                                            required
                                        />
                                        <textarea
                                            name="description"
                                            defaultValue={activity.description ?? ""}
                                        />
                                        <input
                                            type="datetime-local"
                                            name="due_on"
                                            defaultValue={toDateTimeLocal(activity.due_on)}
                                        />
                                        <button type="submit">Save</button>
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
                                    {isInstructor && (
                                        <>
                                            <button
                                                type="button"
                                                onClick={() => setEditingActivity(activity)}
                                            >
                                                Edit
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleDeleteActivity(activity)}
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
                                        <strong>{student.username}</strong>
                                        {student.full_name
                                            ? ` (${student.full_name})`
                                            : ""}{" "}
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setOpenStudentId(isOpen ? null : student.id)
                                            }
                                        >
                                            {isOpen ? "Hide details" : "View details"}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleRemoveStudent(student)}
                                        >
                                            Remove
                                        </button>
                                        {isOpen && <StudentDetails student={student} />}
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
                            >
                                <option value="">Select student</option>
                                {availableStudents.map((student) => (
                                    <option key={student.id} value={student.id}>
                                        {student.username}
                                        {student.full_name ? ` (${student.full_name})` : ""}
                                    </option>
                                ))}
                            </select>{" "}
                            <button
                                type="button"
                                onClick={handleAddStudent}
                                disabled={!studentToAdd}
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
