import { NavLink } from "react-router-dom";
import logoImg from "../assets/logo.png";
import { useUser } from "../context/UserContext";

export default function Sidebar({ isOpen, onToggle }) {
    const getNavClass = ({ isActive }) =>
        `nav-item ${isActive ? "active" : ""}`;
    const { user, logout } = useUser();
    return (
        <>
            <button
                className="sidebar-toggle-floating"
                onClick={onToggle}
                title="Toggle Sidebar"
                aria-label="Toggle Sidebar"
            >
                ☰
            </button>

            <aside className={`sidebar ${isOpen ? "open" : "closed"}`}>
                <div className="sidebar-brand">
                    <img
                        src={logoImg}
                        alt="StudyBuddy Logo"
                        className="brand-logo-img"
                    />
                </div>

                <nav className="sidebar-nav" aria-label="Primary navigation">
                    {user ? (
                        <>
                            <NavLink to="/" end className={getNavClass}>
                                Dashboard
                            </NavLink>
                            <NavLink to="/flashcards" className={getNavClass}>
                                Flashcards
                            </NavLink>
                            <NavLink to="/timer" className={getNavClass}>
                                Timer
                            </NavLink>
                            {/* changed wrapper to button for keyboard accessibility while keeping username trigger */}
                            <button
                                type="button"
                                className="nav-item profile-trigger"
                                onClick={() => {
                                    if (window.confirm("Are you sure you want to log out?")) {
                                        logout();
                                    }
                                }}
                                title="Click to sign out"
                            >
                                Logout ({user.username})
                                <span className="profile-arrow"></span>
                            </button>
                        </>
                    ) : (
                        <>
                            <NavLink to="/login" className={getNavClass}>
                                Login
                            </NavLink>
                            {/* kept Timer link available when logged out / user-service down */}
                            <NavLink to="/timer" className={getNavClass}>
                                Timer
                            </NavLink>
                        </>
                    )}
                </nav>

                <div className="sidebar-footer">
                    <p>Small steps everyday lead to big results</p>
                    <div className="footer-star">★</div>
                </div>
            </aside>
        </>
    );
}
