import {
    SUBMISSION_FILTER_OPTIONS,
    type SubmissionFilter,
} from "../api/submissions";

interface SubmissionStatusFilterProps {
    value: SubmissionFilter;
    onChange: (value: SubmissionFilter) => void;
}

export default function SubmissionStatusFilter({
    value,
    onChange,
}: SubmissionStatusFilterProps) {
    return (
        <label className="submission-status-field submission-status-filter">
            <span>Filter by status</span>
            <select
                value={value}
                onChange={(event) =>
                    onChange(event.target.value as SubmissionFilter)
                }
            >
                {SUBMISSION_FILTER_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                        {option.label}
                    </option>
                ))}
            </select>
        </label>
    );
}
