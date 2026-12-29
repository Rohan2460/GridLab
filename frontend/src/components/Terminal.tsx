
import { useEffect, useRef } from "react";
import { Terminal as XTerm } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";

import "@xterm/xterm/css/xterm.css";

export default function Terminal() {
    const terminalRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!terminalRef.current) return;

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
        const ws = new WebSocket(`${protocol}//${location.host}/ws/terminal?activity_id=1`);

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

        // Backend -> Terminal
        ws.onmessage = (event: MessageEvent) => {
            if (event.data instanceof ArrayBuffer) {
                terminal.write(new Uint8Array(event.data));
            }
        };

        // Terminal -> Backend
        const input = terminal.onData((data) => {
            if (ws.readyState === WebSocket.OPEN) {
                ws.send(new TextEncoder().encode(data));
            }
        });

        // Initial terminal dimensions
        ws.onopen = resizeTerminal;

        // Observe terminal container resizing
        const observer = new ResizeObserver(resizeTerminal);
        observer.observe(terminalRef.current);

        // Cleanup
        return () => {
            input.dispose();
            observer.disconnect();
            ws.close();
            terminal.dispose();
        };
    }, []);

    return <div ref={terminalRef} className="terminal-container" />;
}


// TODO: Cant copy on terminal using ctlr+shift+c used by browser, maybe remap this ?