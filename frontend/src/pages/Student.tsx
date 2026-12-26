// import { useAuth } from "../auth"
import { coursesApi } from "../api/courses"
import { useApi } from "../hooks/useApi"


export default function Student() {
    const { data: courses, error, isLoading } = useApi(coursesApi.list);
    if (isLoading) return <p>Loading…</p>;
    if (error) return <p role="alert">{error.message}</p>;
    
    
    return (
        <>
            <h1>Student Page</h1>
            <div className="course-list">
                <p>My Courses</p>
                <ul>
                    {courses?.map((course) => (<li key={course.id}>  {course.title}</li>))}
                </ul>
            </div>
            <div className="activites">
               <p>Activites in each course</p>
                {/* <ul>{listActivites}</ul> */}
            </div>
        </>
    ); 
}