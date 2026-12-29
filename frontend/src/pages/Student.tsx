import { Link } from "react-router";
import { coursesApi } from "../api/courses";
import { useApi } from "../hooks/useApi";

export default function Student() {
    const { data: courses, error, isLoading } = useApi(coursesApi.list_mine);
    if (isLoading) return <p>Loading…</p>;
    if (error) return <p role="alert">{error.message}</p>;

    return (
        <>
            <h1>Student Page</h1>
            <div className="course-list">
                <h2>My Courses</h2>
                {courses && courses.length > 0 ? (
                    <ul>
                        {courses.map((course) => (
                            <li key={course.id}>
                                <Link to={`/courses/${course.id}`}>{course.title}</Link>
                            </li>
                        ))}
                    </ul>
                ) : (
                    <p>No courses yet.</p>
                )}
            </div>
        </>
    );
}
