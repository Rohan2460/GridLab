import { useState } from "react";
import { Link } from "react-router";
import type { CourseMember } from "../api/courses";
import {
    SUBMISSION_STATUSES,
    submissionsApi,
    type Submission,
    type SubmissionStatus,
} from "../api/submissions";
import { useMutation } from "../hooks/useMutation";

function statusLabel(status: SubmissionStatus) {
    return status.charAt(0).toUpperCase() + status.slice(1);
}

interface SubmissionRowProps {
    submission: Submission;
    student?: CourseMember;
    courseId: number;
    activityTitle?: string;
    onUpdated?: () => void;
}

export default function SubmissionRow({
    submission,
    student,
    courseId,
    activityTitle,
    onUpdated,
}: SubmissionRowProps) {
    const [status, setStatus] = useState<SubmissionStatus>(submission.status);
    const { run, error, isPending } = useMutation();

    function handleStatusChange(nextStatus: SubmissionStatus) {
        run(
            () => submissionsApi.setStatus(submission.id, nextStatus),
            () => {
                setStatus(nextStatus);
                onUpdated?.();
            },
        );
    }

    return (
        <li className="submission-row">
            <div className="submission-row-main">
                <div>
                    <strong>
                        {student?.username ?? `Student #${submission.user_id}`}
                    </strong>
                    {student?.full_name && (
                        <span className="muted"> ({student.full_name})</span>
                    )}
                    <p className="submission-time">
                        {activityTitle && (
                            <>Activity: {activityTitle} · </>
                        )}
                        {submission.submitted_at
                            ? `Submitted: ${new Date(submission.submitted_at).toLocaleString()}`
                            : "Not submitted yet"}
                    </p>
                </div>

                <div className="submission-actions">
                    <label className="submission-status-field">
                        <span>Status</span>
                        <select
                            value={status}
                            onChange={(event) =>
                                handleStatusChange(
                                    event.target.value as SubmissionStatus,
                                )
                            }
                            disabled={isPending}
                        >
                            {SUBMISSION_STATUSES.map((option) => (
                                <option key={option} value={option}>
                                    {statusLabel(option)}
                                </option>
                            ))}
                        </select>
                    </label>

                    <Link
                        className="button button-primary"
                        to={`/courses/${courseId}/activities/${submission.activity_id}/submissions/${submission.user_id}?submission=${submission.id}`}
                    >
                        Review submission
                    </Link>
                </div>
            </div>

            {error && (
                <p className="submission-error" role="alert">
                    {error.message}
                </p>
            )}
        </li>
    );
}
