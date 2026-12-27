import { useAuth } from "../auth";
import UserDetails from "../components/UserDetails";

export default function Profile() {
    const { user } = useAuth();

    if (!user) {
        return <p role="alert">Please log in to view your profile.</p>;
    }

    return (
        <section>
            <h1>My Profile</h1>
            <div className="card card--narrow">
                <UserDetails user={user} />
            </div>
        </section>
    );
}
