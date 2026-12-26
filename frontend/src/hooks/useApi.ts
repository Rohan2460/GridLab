import { useEffect, useState } from 'react';

type ApiState<T> = { data: T | null; error: Error | null; isLoading: boolean };

/**
* Runs a request when the component appears.
* `request` must stay the same between renders: pass a function such as
* `coursesApi.list`, or wrap one that takes arguments in useCallback.
*/
export function useApi<T>(request: () => Promise<T>) {
    const [state, setState] = useState<ApiState<T>>({ data: null, error: null, isLoading: true });
    const [version, setVersion] = useState(0); // changing it re-runs the request
    
    useEffect(() => {
        let ignore = false; // true once this request is out of date
        
        request()
        .then((data) => {
            if (!ignore) setState({ data, error: null, isLoading: false });
        })
        .catch((error: Error) => {
            if (!ignore) setState({ data: null, error, isLoading: false });
        });
        
        return () => {
            ignore = true;
        };
    }, [request, version]);
    
    const reload = () => setVersion((current) => current + 1);
    
    return { ...state, reload };
}