import { useCallback, useState } from 'react';

/**
 * Tracks a user-triggered async action.
 * `run` clears the previous error, awaits the action, then calls `onSuccess`.
 */
export function useMutation() {
    const [error, setError] = useState<Error | null>(null);
    const [isPending, setIsPending] = useState(false);

    const run = useCallback(
        async (action: () => Promise<unknown>, onSuccess?: () => void) => {
            setError(null);
            setIsPending(true);
            try {
                await action();
                onSuccess?.();
            } catch (caught) {
                setError(caught instanceof Error ? caught : new Error(String(caught)));
            } finally {
                setIsPending(false);
            }
        },
        [],
    );

    return { run, error, isPending };
}
