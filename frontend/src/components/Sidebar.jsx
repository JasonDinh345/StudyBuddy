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
                            <div className="profile-menu" onClick={logout}>
                                <div className="nav-item profile-trigger">
                                    {user.username}
                                    <span className="profile-arrow"></span>
                                </div>
                            </div>
                        </>
                    ) : (
                        <NavLink to="/login" className={getNavClass}>
                            Login
                        </NavLink>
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
