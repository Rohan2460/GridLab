import { useCallback, useEffect, useRef, useState, type SubmitEvent } from "react";
import { useParams } from "react-router";

import { ApiError } from "../api/errors";
import { workspaceApi } from "../api/workspace";
import CodeEditor from "../components/Editor";
import type { WorkspaceNavActions } from "../components/Navbar";
import Terminal, { type TerminalHandle } from "../components/Terminal";
import { useMutation } from "../hooks/useMutation";

import "./Workspace.css";

type FileListState =
    | { status: "loading" }
    | { status: "ready"; files: string[] }
    | { status: "error"; error: Error };

type LoadedFile = {
    name: string;
    content: string;
    error: Error | null;
};

interface WorkspaceProps {
    registerNavActions?: (actions: WorkspaceNavActions | null) => void;
}

export default function Workspace({ registerNavActions }: WorkspaceProps) {
    const { activityId: activityIdParam } = useParams();
    const activityId = Number(activityIdParam);

    if (!Number.isInteger(activityId) || activityId <= 0) {
        return <p role="alert">Invalid activity.</p>;
    }

    return (
        <WorkspaceView
            key={activityId}
            activityId={activityId}
            registerNavActions={registerNavActions}
        />
    );
}

interface WorkspaceViewProps {
    activityId: number;
    registerNavActions?: (actions: WorkspaceNavActions | null) => void;
}

function WorkspaceView({ activityId, registerNavActions }: WorkspaceViewProps) {
    const [fileList, setFileList] = useState<FileListState>({ status: "loading" });
    const [filesVersion, setFilesVersion] = useState(0);
    const [activeFile, setActiveFile] = useState<string | null>(null);
    const [loadedFile, setLoadedFile] = useState<LoadedFile | null>(null);
    const [code, setCode] = useState("");
    const [newFilename, setNewFilename] = useState("");
    const [submitOutput, setSubmitOutput] = useState<string | null>(null);

    const terminalRef = useRef<TerminalHandle>(null);
    const createMutation = useMutation();
    const saveMutation = useMutation();

    const openSubmitDialog = useCallback(() => {
        setSubmitOutput(terminalRef.current?.getLastOutput() ?? "");
    }, []);

    useEffect(() => {
        if (!registerNavActions) return;
        registerNavActions({ onSubmit: openSubmitDialog });
        return () => registerNavActions(null);
    }, [registerNavActions, openSubmitDialog]);

    useEffect(() => {
        let ignore = false;

        workspaceApi
            .listFiles(activityId)
            .then((files) => {
                if (ignore) return;
                setFileList({ status: "ready", files });
                setActiveFile(
                    files.includes("main.c") ? "main.c" : (files[0] ?? null),
                );
            })
            .catch((error: Error) => {
                if (ignore) return;
                if (error instanceof ApiError && error.status === 404) {
                    setFileList({ status: "ready", files: [] });
                } else {
                    setFileList({ status: "error", error });
                }
            });

        return () => {
            ignore = true;
        };
    }, [activityId, filesVersion]);

    useEffect(() => {
        if (!activeFile) return;

        let ignore = false;

        workspaceApi
            .getFile(activityId, activeFile)
            .then((content) => {
                if (ignore) return;
                setLoadedFile({ name: activeFile, content, error: null });
                setCode(content);
            })
            .catch((error: Error) => {
                if (ignore) return;
                setLoadedFile({ name: activeFile, content: "", error });
                setCode("");
            });

        return () => {
            ignore = true;
        };
    }, [activityId, activeFile]);

    function handleCreateFile(event: SubmitEvent<HTMLFormElement>) {
        event.preventDefault();
        const filename = newFilename.trim();
        if (!filename) return;

        createMutation.run(async () => {
            await workspaceApi.createFile(activityId, filename);
            const files = await workspaceApi.listFiles(activityId);
            setFileList({ status: "ready", files });
            setActiveFile(filename);
            setNewFilename("");
        });
    }

    function handleSave() {
        if (!activeFile) return;
        saveMutation.run(() =>
            workspaceApi.updateFile(activityId, activeFile, code),
        );
    }

    function handleRetryFiles() {
        setFileList({ status: "loading" });
        setFilesVersion((version) => version + 1);
    }

    const files = fileList.status === "ready" ? fileList.files : [];
    const isFileLoading =
        activeFile !== null && loadedFile?.name !== activeFile;
    const hasLoadedActiveFile =
        activeFile !== null && loadedFile?.name === activeFile && !loadedFile.error;

    return (
        <div className="app">
            <header className="header">GridLab</header>
            <main className="workspace">
                <aside className="file-sidebar">
                    <div className="panel-header">Files</div>

                    <div className="file-sidebar-body">
                        {fileList.status === "loading" && (
                            <p className="file-tree-message">Loading files…</p>
                        )}

                        {fileList.status === "error" && (
                            <div className="file-tree-message" role="alert">
                                <p>{fileList.error.message}</p>
                                <button
                                    type="button"
                                    className="workspace-button"
                                    onClick={handleRetryFiles}
                                >
                                    Retry
                                </button>
                            </div>
                        )}

                        {fileList.status === "ready" && files.length === 0 && (
                            <p className="file-tree-message">
                                No files yet. Create one below to get started.
                            </p>
                        )}

                        {fileList.status === "ready" && files.length > 0 && (
                            <ul className="file-tree">
                                {files.map((filename) => (
                                    <li key={filename}>
                                        <button
                                            type="button"
                                            className={`file-tree-button${
                                                filename === activeFile ? " active" : ""
                                            }`}
                                            onClick={() => setActiveFile(filename)}
                                            aria-current={
                                                filename === activeFile ? "true" : undefined
                                            }
                                        >
                                            {filename}
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>

                    <form className="create-file-form" onSubmit={handleCreateFile}>
                        <label className="sr-only" htmlFor="new-file-name">
                            New file name
                        </label>
                        <input
                            id="new-file-name"
                            value={newFilename}
                            onChange={(event) => setNewFilename(event.target.value)}
                            placeholder="main.c"
                            disabled={createMutation.isPending}
                        />
                        <button
                            type="submit"
                            className="workspace-button workspace-button-primary"
                            disabled={
                                createMutation.isPending || !newFilename.trim()
                            }
                        >
                            {createMutation.isPending ? "Creating…" : "Create file"}
                        </button>
                        {createMutation.error && (
                            <p className="workspace-error" role="alert">
                                {createMutation.error.message}
                            </p>
                        )}
                    </form>
                </aside>

                <div className="workspace-main">
                    <section className="editor-panel">
                        <div className="panel-header editor-header">
                            <span>{activeFile ?? "No file selected"}</span>
                            {activeFile && (
                                <button
                                    type="button"
                                    className="workspace-button"
                                    onClick={handleSave}
                                    disabled={saveMutation.isPending}
                                >
                                    {saveMutation.isPending ? "Saving…" : "Save"}
                                </button>
                            )}
                        </div>

                        <div className="editor-body">
                            {saveMutation.error && (
                                <p
                                    className="workspace-error workspace-error--editor"
                                    role="alert"
                                >
                                    {saveMutation.error.message}
                                </p>
                            )}

                            {!activeFile && (
                                <div className="editor-empty">
                                    Create or select a file to start editing.
                                </div>
                            )}

                            {activeFile && isFileLoading && (
                                <div className="editor-empty">Loading file…</div>
                            )}

                            {activeFile &&
                                loadedFile?.name === activeFile &&
                                loadedFile.error && (
                                    <div className="editor-empty" role="alert">
                                        {loadedFile.error.message}
                                    </div>
                                )}

                            {hasLoadedActiveFile && (
                                <CodeEditor
                                    key={activeFile}
                                    initialCode={loadedFile.content}
                                    onChange={setCode}
                                />
                            )}
                        </div>
                    </section>

                    <section className="terminal-panel">
                        <div className="panel-header">Terminal</div>

                        <Terminal ref={terminalRef} activityId={activityId} />
                    </section>
                </div>
            </main>

            <footer className="footer">
                {activeFile ?? "No file"} | {code.length} characters
            </footer>

            {submitOutput !== null && (
                <SubmitDialog
                    activityId={activityId}
                    output={submitOutput}
                    onClose={() => setSubmitOutput(null)}
                />
            )}
        </div>
    );
}

interface SubmitDialogProps {
    activityId: number;
    output: string;
    onClose: () => void;
}

function SubmitDialog({ activityId, output, onClose }: SubmitDialogProps) {
    const { run, error, isPending } = useMutation();

    function handleSubmit() {
        run(() => workspaceApi.submit(activityId, output), onClose);
    }

    return (
        <div
            className="dialog-backdrop"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget && !isPending) {
                    onClose();
                }
            }}
        >
            <div
                className="dialog"
                role="dialog"
                aria-modal="true"
                aria-labelledby="submit-dialog-title"
            >
                <h2 id="submit-dialog-title">Submit activity?</h2>
                <p className="dialog-description">
                    Output from your last command:
                </p>
                <pre className="dialog-output">
                    {output || "(No output)"}
                </pre>
                {error && (
                    <p className="workspace-error" role="alert">
                        {error.message}
                    </p>
                )}
                <div className="dialog-actions">
                    <button
                        type="button"
                        className="workspace-button"
                        onClick={onClose}
                        disabled={isPending}
                    >
                        Cancel
                    </button>
                    <button
                        type="button"
                        className="workspace-button workspace-button-primary"
                        onClick={handleSubmit}
                        disabled={isPending}
                    >
                        {isPending ? "Submitting…" : "Submit"}
                    </button>
                </div>
            </div>
        </div>
    );
}
