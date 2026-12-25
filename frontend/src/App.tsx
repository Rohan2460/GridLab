import  Login  from './pages/Login.tsx'
import  Workspace  from './pages/Workspace.tsx'
import { Routes, Route } from "react-router";
import  Student  from './pages/Student.tsx'


function Index() {
    return (
        <div>
            <h1>Home page</h1>
            
            <ul>
                <li><a href="/workspace">workspace</a></li>
                <li><a href="/login">login</a></li>
                <li><a href="/student">student</a></li>
            </ul>
        </div>
        
    );
}

function App() {
    return (
        <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/login" element={<Login />} />
            <Route path="/workspace" element={<Workspace />} />
            <Route path="/student" element={<Student />} />
        </Routes>
    )
}

export default App
