import { useCallback } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { activityApi } from "../api/activity";
import { coursesApi } from "../api/courses";
import {
    matchesSubmissionFilter,
    parseSubmissionFilter,
    submissionsApi,
    type SubmissionFilter,
} from "../api/submissions";
import { useAuth } from "../auth";
import SubmissionRow from "../components/SubmissionRow";
import SubmissionStatusFilter from "../components/SubmissionStatusFilter";
import { useApi } from "../hooks/useApi";
import "./Submissions.css";

export default function Submissions() {
    const params = useParams();
    const { user } = useAuth();
    const courseId = Number(params.courseId);
    const activityId = Number(params.activityId);
    const isInstructor = user?.role === "instructor";
    const [searchParams, setSearchParams] = useSearchParams();
    const statusFilter = parseSubmissionFilter(searchParams.get("status"));

    const loadActivity = useCallback(
        () => activityApi.get(activityId),
        [activityId],
    );
    const loadSubmissions = useCallback(
        () => submissionsApi.listByActivity(activityId),
        [activityId],
    );
    const loadMembers = useCallback(
        () => coursesApi.members(courseId),
        [courseId],
    );

    const {
        data: activity,
        error: activityError,
        isLoading: activityLoading,
    } = useApi(loadActivity);
    const {
        data: submissions,
        error: submissionsError,
        isLoading: submissionsLoading,
        reload: reloadSubmissions,
    } = useApi(loadSubmissions);
    const {
        data: members,
        error: membersError,
        isLoading: membersLoading,
    } = useApi(loadMembers);

    function handleStatusFilterChange(value: SubmissionFilter) {
        const nextParams = new URLSearchParams(searchParams);
        nextParams.set("status", value);
        setSearchParams(nextParams, { replace: true });
    }

    if (!isInstructor) {
        return <p role="alert">Only instructors can view submissions.</p>;
    }
    if (activityLoading || submissionsLoading || membersLoading) {
        return <p>Loading…</p>;
    }
    if (activityError) return <p role="alert">{activityError.message}</p>;
    if (submissionsError) return <p role="alert">{submissionsError.message}</p>;
    if (membersError) return <p role="alert">{membersError.message}</p>;

    const memberById = new Map(
        (members ?? []).map((member) => [member.id, member]),
    );
    const filteredSubmissions = (submissions ?? []).filter((submission) =>
        matchesSubmissionFilter(submission.status, statusFilter),
    );

    return (
        <>
            <p>
                <Link to={`/courses/${courseId}`}>Back to course</Link>
            </p>
            <h1>Submissions</h1>
            {activity && (
                <p className="submissions-subtitle">
                    <strong>{activity.title}</strong> ({activity.type})
                </p>
            )}

            <div className="submission-toolbar">
                <SubmissionStatusFilter
                    value={statusFilter}
                    onChange={handleStatusFilterChange}
                />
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
