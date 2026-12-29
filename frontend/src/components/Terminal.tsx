import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import { Terminal as XTerm } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";

import "@xterm/xterm/css/xterm.css";

export interface TerminalHandle {
    getLastOutput: () => string;
}

interface TerminalProps {
    activityId: number;
}

const PROMPT_MARKER = "\x1b]1337;GridLabPrompt\x07";
const PROMPT_INIT_COMMAND =
    `export PS1="$(printf '\\033]1337;GridLabPrompt\\007')$ "; printf '\\033[2J\\033[H'`;

function stripTerminalSequences(value: string): string {
    return value
        // eslint-disable-next-line no-control-regex
        .replace(/\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)/g, "")
        // eslint-disable-next-line no-control-regex
        .replace(/\x1b\[[0-?]*[ -/]*[@-~]/g, "")
        // eslint-disable-next-line no-control-regex
        .replace(/\x1b[@-_]/g, "");
}

function cleanCommandOutput(raw: string): string {
    return stripTerminalSequences(raw)
        .replace(/\r\n/g, "\n")
        .split("\n")
        .map((line) => line.split("\r").pop() ?? "")
        .join("\n")
        .replace(/^\n/, "")
        .replace(/\n+$/, "");
}

const Terminal = forwardRef<TerminalHandle, TerminalProps>(function Terminal(
    { activityId },
    ref,
) {
    const terminalRef = useRef<HTMLDivElement>(null);
    const lastOutputRef = useRef("");
    const pendingOutputRef = useRef("");
    const isCapturingRef = useRef(false);

    useImperativeHandle(
        ref,
        () => ({
            getLastOutput: () =>
                isCapturingRef.current
                    ? cleanCommandOutput(pendingOutputRef.current)
                    : lastOutputRef.current,
        }),
        [],
    );

    useEffect(() => {
        if (!terminalRef.current) return;

        lastOutputRef.current = "";
        pendingOutputRef.current = "";
        isCapturingRef.current = false;

        // Initialize terminal
        const terminal = new XTerm({
            cursorBlink: true,
            fontSize: 14,
            theme: {
                background: "#111827",
                foreground: "#E5E7EB",
            },
        });

        const fitAddon = new FitAddon();
        terminal.loadAddon(fitAddon);
        terminal.open(terminalRef.current);

        // Establish WebSocket connection
        const protocol = location.protocol === "https:" ? "wss:" : "ws:";
        const ws = new WebSocket(
            `${protocol}//${location.host}/ws/terminal?activity_id=${activityId}`,
        );

        ws.binaryType = "arraybuffer";

        // Send terminal dimensions to backend
        const resizeTerminal = () => {
            fitAddon.fit();

            if (ws.readyState !== WebSocket.OPEN) return;

            ws.send(JSON.stringify({
                type: "resize",
                rows: terminal.rows,
                cols: terminal.cols,
            }));
        };

        let isInitialized = false;
        let markerCarry = "";

        const processOutput = (text: string) => {
            let buffer = markerCarry + text;
            let markerIndex = buffer.indexOf(PROMPT_MARKER);

            while (markerIndex !== -1) {
                const beforeMarker = buffer.slice(0, markerIndex);

                if (isCapturingRef.current) {
                    pendingOutputRef.current += beforeMarker;
                    lastOutputRef.current = cleanCommandOutput(
                        pendingOutputRef.current,
                    );
                    pendingOutputRef.current = "";
                    isCapturingRef.current = false;
                }

                isInitialized = true;
                buffer = buffer.slice(markerIndex + PROMPT_MARKER.length);
                markerIndex = buffer.indexOf(PROMPT_MARKER);
            }

            let carryLength = 0;
            const maxCarry = Math.min(PROMPT_MARKER.length - 1, buffer.length);
            for (let len = maxCarry; len > 0; len--) {
                if (PROMPT_MARKER.startsWith(buffer.slice(buffer.length - len))) {
                    carryLength = len;
                    break;
                }
            }

            const content = buffer.slice(0, buffer.length - carryLength);
            if (isCapturingRef.current) {
                pendingOutputRef.current += content;
            }

            markerCarry = buffer.slice(buffer.length - carryLength);
        };

        const decoder = new TextDecoder();

        // Backend -> Terminal
        ws.onmessage = (event: MessageEvent) => {
            if (event.data instanceof ArrayBuffer) {
                const bytes = new Uint8Array(event.data);
                processOutput(decoder.decode(bytes, { stream: true }));
                terminal.write(bytes);
            }
        };

        // Terminal -> Backend
        const input = terminal.onData((data) => {
            const isEnter = data.includes("\r") || data.includes("\n");

            if (
                isInitialized &&
                isEnter &&
                !isCapturingRef.current
            ) {
                pendingOutputRef.current = "";
                lastOutputRef.current = "";
                isCapturingRef.current = true;
            }

            if (ws.readyState === WebSocket.OPEN) {
                ws.send(new TextEncoder().encode(data));
            }
        });

        // Initial terminal dimensions and shell prompt marker
        ws.onopen = () => {
            resizeTerminal();
            ws.send(new TextEncoder().encode(`${PROMPT_INIT_COMMAND}\r`));
        };

        // Observe terminal container resizing
        const observer = new ResizeObserver(resizeTerminal);
        observer.observe(terminalRef.current);

        // Cleanup
        return () => {
            input.dispose();
            observer.disconnect();
            ws.close();
            terminal.dispose();
            lastOutputRef.current = "";
            pendingOutputRef.current = "";
            isCapturingRef.current = false;
        };
    }, [activityId]);

    return <div ref={terminalRef} className="terminal-container" />;
});

export default Terminal;
