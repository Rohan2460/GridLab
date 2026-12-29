import { api } from './client';

const activityWorkspacePath = (activityId: number) =>
    `/activity/${activityId}/workspace`;

export const workspaceApi = {
    listFiles: (activityId: number) =>
        api.get<string[]>(`${activityWorkspacePath(activityId)}/list`),

    getFile: (activityId: number, filename: string) =>
        api.get<string>(
            `${activityWorkspacePath(activityId)}/get_file/${encodeURIComponent(filename)}`,
        ),

    listUserFiles: (activityId: number, userId: number) =>
        api.get<string[]>(
            `${activityWorkspacePath(activityId)}/list/user/${userId}`,
        ),

    getUserFile: (activityId: number, userId: number, filename: string) =>
        api.get<string>(
            `${activityWorkspacePath(activityId)}/get_file/user/${userId}/${encodeURIComponent(filename)}`,
        ),

    createFile: (activityId: number, filename: string) =>
        api.post<void>(
            `${activityWorkspacePath(activityId)}/create_file?filename=${encodeURIComponent(filename)}`,
        ),

    updateFile: (activityId: number, filename: string, content: string) => {
        const query = new URLSearchParams({ filename, content }).toString();
        return api.put<void>(
            `${activityWorkspacePath(activityId)}/update_file/${encodeURIComponent(filename)}?${query}`,
        );
    },

    submit: (activityId: number, programOutput: string) =>
        api.post<void>(`/activity/${activityId}/submit`, {
            program_output: programOutput,
        }),
};
