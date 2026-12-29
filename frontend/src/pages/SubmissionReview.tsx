import { useCallback } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { activityApi } from "../api/activity";
import { coursesApi } from "../api/courses";
import { ApiError } from "../api/errors";
import { submissionsApi } from "../api/submissions";
import { workspaceApi } from "../api/workspace";
import { useAuth } from "../auth";
import CodeEditor from "../components/Editor";
import { useApi } from "../hooks/useApi";
import "./Submissions.css";

type StudentFile = {
    filename: string;
    content: string;
    error: Error | null;
};

export default function SubmissionReview() {
    const params = useParams();
    const { user } = useAuth();
    const courseId = Number(params.courseId);
    const activityId = Number(params.activityId);
    const userId = Number(params.userId);
    const [searchParams] = useSearchParams();
    const submissionId = Number(searchParams.get("submission"));
    const isInstructor = user?.role === "instructor";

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
    const loadFiles = useCallback(async () => {
        try {
            const filenames = await workspaceApi.listUserFiles(
                activityId,
                userId,
            );
            return await Promise.all(
                filenames.map(async (filename): Promise<StudentFile> => {
                    try {
                        const content = await workspaceApi.getUserFile(
                            activityId,
                            userId,
                            filename,
                        );
                        return { filename, content, error: null };
                    } catch (caught) {
                        return {
                            filename,
                            content: "",
                            error:
                                caught instanceof Error
                                    ? caught
                                    : new Error(String(caught)),
                        };
                    }
                }),
            );
        } catch (caught) {
            if (caught instanceof ApiError && caught.status === 404) {
                return [];
            }
            throw caught;
        }
    }, [activityId, userId]);

    const {
        data: activity,
        error: activityError,
        isLoading: activityLoading,
    } = useApi(loadActivity);
    const {
        data: submissions,
        error: submissionsError,
        isLoading: submissionsLoading,
    } = useApi(loadSubmissions);
    const {
        data: members,
        error: membersError,
        isLoading: membersLoading,
    } = useApi(loadMembers);
    const {
        data: files,
        error: filesError,
        isLoading: filesLoading,
    } = useApi(loadFiles);

    if (!isInstructor) {
        return <p role="alert">Only instructors can review submissions.</p>;
    }
    if (
        activityLoading ||
        submissionsLoading ||
        membersLoading ||
        filesLoading
    ) {
        return <p>Loading…</p>;
    }
    if (activityError) return <p role="alert">{activityError.message}</p>;
    if (submissionsError) return <p role="alert">{submissionsError.message}</p>;
    if (membersError) return <p role="alert">{membersError.message}</p>;
    if (filesError) return <p role="alert">{filesError.message}</p>;

    const studentSubmissions = (submissions ?? [])
        .filter((item) => item.user_id === userId)
        .sort((a, b) => b.id - a.id);
    const submission =
        studentSubmissions.find((item) => item.id === submissionId) ??
        studentSubmissions[0];
    const student = (members ?? []).find((member) => member.id === userId);
    const studentFiles = files ?? [];
    const programFiles = studentFiles.filter(
        (file) => file.filename !== "output",
    );
    const outputFile = studentFiles.find((file) => file.filename === "output");
    const submissionsPath = `/courses/${courseId}/activities/${activityId}/submissions`;

    return (
        <>
            <p>
                <Link to={submissionsPath}>Back to submissions</Link>
            </p>
            <h1>Review Submission</h1>
            <p className="submissions-subtitle">
                <strong>{activity?.title ?? `Activity ${activityId}`}</strong>
            </p>
            <p className="review-student">
                Student:{" "}
                <strong>
                    {student?.username ?? `Student #${userId}`}
                    {student?.full_name ? ` (${student.full_name})` : ""}
                </strong>
                {submission && (
                    <>
                        {" "}
                        ·{" "}
                        {submission.submitted_at
                            ? `Submitted: ${new Date(submission.submitted_at).toLocaleString()}`
                            : "Not submitted yet"}{" "}
                        · Status: {submission.status}
                    </>
                )}
            </p>

            <section className="card review-section">
                <h2>Program Files</h2>
                {programFiles.length > 0 ? (
                    programFiles.map((file) => (
                        <article key={file.filename} className="review-file">
                            <h3>{file.filename}</h3>
                            {file.error ? (
                                <p role="alert">{file.error.message}</p>
                            ) : (
                                <div className="review-code-editor">
                                    <CodeEditor
                                        initialCode={file.content}
                                        readOnly
                                    />
                                </div>
                            )}
                        </article>
                    ))
                ) : (
                    <p>No program files found.</p>
                )}
            </section>

            <section className="card review-section review-output-section">
                <h2>Output</h2>
                {outputFile ? (
                    outputFile.error ? (
                        <p role="alert">{outputFile.error.message}</p>
                    ) : (
                        <pre className="review-output">{outputFile.content}</pre>
                    )
                ) : (
                    <p>No output file found.</p>
                )}
            </section>
        </>
    );
}
