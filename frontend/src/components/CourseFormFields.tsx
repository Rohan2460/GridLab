import type { Course, CourseStatus } from "../api/courses";

const COURSE_STATUSES: CourseStatus[] = ["upcoming", "live", "completed"];

interface CourseFormFieldsProps {
    course?: Course;
}

/** Inputs shared by the create and edit course forms. Pass `course` to prefill them. */
export default function CourseFormFields({ course }: CourseFormFieldsProps) {
    return (
        <>
            <input
                name="code"
                placeholder="Course code"
                defaultValue={course?.code}
                required
            />
            <input
                name="title"
                placeholder="Course title"
                defaultValue={course?.title}
                required
            />
            <select name="status" defaultValue={course?.status ?? "upcoming"}>
                {COURSE_STATUSES.map((status) => (
                    <option key={status} value={status}>
                        {status}
                    </option>
                ))}
            </select>
        </>
    );
}
