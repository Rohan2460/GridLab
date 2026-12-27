import type { Activity, ActivityType } from "../api/activity";

const ACTIVITY_TYPES: ActivityType[] = ["programming", "exam", "quiz"];

function toDateTimeLocal(iso: string | null): string {
    if (!iso) return "";
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return "";
    const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
    return local.toISOString().slice(0, 16);
}

interface ActivityFormFieldsProps {
    activity?: Activity;
}

/** Inputs shared by the create and edit activity forms. Pass `activity` to prefill them. */
export default function ActivityFormFields({ activity }: ActivityFormFieldsProps) {
    return (
        <>
            <select name="type" defaultValue={activity?.type ?? "programming"}>
                {ACTIVITY_TYPES.map((type) => (
                    <option key={type} value={type}>
                        {type}
                    </option>
                ))}
            </select>
            <input
                name="title"
                placeholder="Activity title"
                defaultValue={activity?.title}
                required
            />
            <textarea
                name="description"
                placeholder="Description"
                defaultValue={activity?.description ?? ""}
            />
            <input
                type="datetime-local"
                name="due_on"
                defaultValue={toDateTimeLocal(activity?.due_on ?? null)}
            />
        </>
    );
}
