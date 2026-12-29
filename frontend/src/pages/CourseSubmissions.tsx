import { useCallback } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { activityApi } from "../api/activity";
import { coursesApi } from "../api/courses";
import {
    matchesSubmissionFilter,
    parseSubmissionFilter,
    submissionsApi,
    type Submission,
    type SubmissionFilter,
} from "../api/submissions";
import { useAuth } from "../auth";
import SubmissionRow from "../components/SubmissionRow";
import SubmissionStatusFilter from "../components/SubmissionStatusFilter";
import { useApi } from "../hooks/useApi";
import "./Submissions.css";

type SubmissionWithActivity = Submission & { activityTitle: string };

export default function CourseSubmissions() {
    const params = useParams();
    const { user } = useAuth();
    const courseId = Number(params.courseId);
    const isInstructor = user?.role === "instructor";
    const [searchParams, setSearchParams] = useSearchParams();
    const statusFilter = parseSubmissionFilter(searchParams.get("status"));
    const studentParam = Number(searchParams.get("student"));
    const studentFilterId =
        Number.isInteger(studentParam) && studentParam > 0
            ? studentParam
            : null;

    const loadCourse = useCallback(() => coursesApi.get(courseId), [courseId]);
    const loadMembers = useCallback(
        () => coursesApi.members(courseId),
        [courseId],
    );
    const loadSubmissions = useCallback(async () => {
        const activities = await activityApi.list_by_course(courseId);
        const groups = await Promise.all(
            activities.map(async (activity) => {
                const activitySubmissions =
                    await submissionsApi.listByActivity(activity.id);
                return activitySubmissions.map(
                    (submission): SubmissionWithActivity => ({
                        ...submission,
                        activityTitle: activity.title,
                    }),
                );
            }),
        );
        return groups.flat();
    }, [courseId]);

    const {
        data: course,
        error: courseError,
        isLoading: courseLoading,
    } = useApi(loadCourse);
    const {
        data: members,
        error: membersError,
        isLoading: membersLoading,
    } = useApi(loadMembers);
    const {
        data: submissions,
        error: submissionsError,
        isLoading: submissionsLoading,
        reload: reloadSubmissions,
    } = useApi(loadSubmissions);

    function updateFilter(key: "status" | "student", value: string) {
        const nextParams = new URLSearchParams(searchParams);
        if (value) {
            nextParams.set(key, value);
        } else {
            nextParams.delete(key);
        }
        setSearchParams(nextParams, { replace: true });
    }

    function handleStatusFilterChange(value: SubmissionFilter) {
        updateFilter("status", value);
    }

    if (!isInstructor) {
        return <p role="alert">Only instructors can view submissions.</p>;
    }
    if (courseLoading || membersLoading || submissionsLoading) {
        return <p>Loading…</p>;
    }
    if (courseError) return <p role="alert">{courseError.message}</p>;
    if (membersError) return <p role="alert">{membersError.message}</p>;
    if (submissionsError) return <p role="alert">{submissionsError.message}</p>;

    const memberById = new Map(
        (members ?? []).map((member) => [member.id, member]),
    );
    const students = (members ?? []).filter(
        (member) => member.role === "student",
    );
    const filteredSubmissions = (submissions ?? []).filter(
        (submission) =>
            matchesSubmissionFilter(submission.status, statusFilter) &&
            (studentFilterId === null ||
                submission.user_id === studentFilterId),
    );

    return (
        <>
            <p>
                <Link to={`/courses/${courseId}`}>Back to course</Link>
            </p>
            <h1>Submissions</h1>
            <p className="submissions-subtitle">
                <strong>{course?.title ?? `Course ${courseId}`}</strong>
            </p>

            <div className="submission-toolbar">
                <SubmissionStatusFilter
                    value={statusFilter}
                    onChange={handleStatusFilterChange}
                />
                <label className="submission-status-field">
                    <span>Student</span>
                    <select
                        value={studentFilterId ?? ""}
                        onChange={(event) =>
                            updateFilter("student", event.target.value)
                        }
                    >
                        <option value="">All students</option>
                        {students.map((student) => (
                            <option key={student.id} value={student.id}>
                                {student.username}
                            </option>
                        ))}
                    </select>
                </label>
            </div>

            <section className="card submission-list">
                {filteredSubmissions.length > 0 ? (
                    <ul>
                        {filteredSubmissions.map((submission) => (
                            <SubmissionRow
                                key={submission.id}
                                submission={submission}
                                student={memberById.get(submission.user_id)}
                                courseId={courseId}
                                activityTitle={submission.activityTitle}
                                onUpdated={reloadSubmissions}
                            />
                        ))}
                    </ul>
                ) : (
                    <p>No submissions match this filter.</p>
                )}
            </section>
        </>
    );
}
