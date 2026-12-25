import type { SubmitEvent } from 'react';
import { useState } from 'react';
import "./Login.css"



export default function Login() {

    const [message, setMessage] = useState("");

    async function handleSubmit(event: SubmitEvent< HTMLFormElement>) {
        event.preventDefault();
        setMessage("");
        
        const formData = new FormData(event.currentTarget);
        const username = formData.get("username");
        const password = formData.get("password");

        const response = await fetch("/api/token", {
            method: "POST",
            body: JSON.stringify({username: username, password: password}),
            headers: {"Content-Type": "application/json"}
        });

        console.log(response);
        const data = await response.json();

        if (response.ok) {
            const token = data.access_token;
            localStorage.setItem("token", token)
        }
        else {
            setMessage(data.detail);
        }
    }

    return (
        <div className="container">
            <div className="form-container">
                <h1>Login</h1>
                
                <form onSubmit={handleSubmit}>
                    <div className="form-item">
                        <label htmlFor="username">Username</label>
                        <input type="text" id="username" name="username"/>
                    </div>

                    <div className="form-item">
                        <label htmlFor="password">Password</label>
                        <input type="password" id="password" name="password"/>    
                    </div>

                    <button type="submit">Login</button>
                </form>
            </div>

            { message && <div className="msg-box"> {message} </div> }
        </div>
    );
}