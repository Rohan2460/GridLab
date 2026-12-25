import { useState, type SubmitEvent } from 'react';
import { useAuth } from '../auth';

export default function LoginForm() {
    const { login } = useAuth();
    const [message, setMessage] = useState('');
    
    async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        try {
            await login({
                username: String(form.get('username')),
                password: String(form.get('password')),
            });
        } catch (error) {
            setMessage((error as Error).message);
        }
    }
    
    return (
        <form onSubmit={handleSubmit}>
        <input name="username" placeholder="Username" required />
        <input name="password" type="password" placeholder="Password" required />
        <button>Log in</button>
        <p role="alert">{message}</p>
        </form>
    );
}