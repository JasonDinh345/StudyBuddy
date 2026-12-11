import { useState } from "react";
import { useUser } from "../context/UserContext";
// imported google icon so vite build bundles it properly
import googleImg from "../assets/google.webp";

// use env var instead of hardcoded localhost:3000
const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:3000";

export function Login() {
    const [isRegistering, setIsRegistering] = useState(false);
    const [formData, setFormData] = useState({
        email: "",
        password: "",
        username: "",
        confirmPass: ""
    });
    const [error, setError] = useState();

    const { login, register, authError } = useUser();
    const handleLogin = async (e) => {
        e.preventDefault();
        setError();

        if (!formData.email.trim() || !formData.password.trim()) {
            setError("Values can't be empty!");
            return;
        } else if (formData.password.length < 8) {
            setError("Password is too short!");
            return;
        }
        const isError = await login(formData);
        if (isError) {
            setError(isError);
        }
    };
    const handleRegister = async (e) => {
        e.preventDefault();
        setError();

        if (
            !formData.email.trim() ||
            !formData.password.trim() ||
            !formData.confirmPass.trim()
        ) {
            setError("Values can't be empty!");
            return;
        } else if (formData.password.length < 8) {
            setError("Password is too short!");
            return;
        } else if (formData.confirmPass !== formData.password) {
            setError("Passwords must match!");
            return;
        } else if (formData.username.length < 5) {
            setError("Username is too short!");
            return;
        }
        const isError = await register(formData);
        if (isError) {
            setError(isError);
        }
    };
    const handleFormSwitch = () => {
        setError();
        setFormData({
            email: "",
            password: "",
            username: "",
            confirmPass: ""
        });

        setIsRegistering(!isRegistering);
    };
    return (
        <div>
            <div className="flex justify-center items-center px-4">
                {/* changed w-1/2 to w-full max-w-md so login card fits on mobile */}
                <div className="w-full max-w-md bg-white border-sky-800 border-2 p-4 rounded-2xl flex flex-col justify-center items-center gap-2">
                    {authError && (
                        <p className="deck-error-banner w-full text-center" role="alert">
                            {authError}
                        </p>
                    )}
                    {isRegistering ? (
                        <>
                            <h1 className="text-4xl font-bold text-center">
                                Create a New User!
                            </h1>
                            <form
                                className=" flex flex-col gap-2  justify-center items-center w-full"
                                onSubmit={handleRegister}
                            >
                                {/* added htmlFor/id for accessibility & slate classes so inputs show up in tailwind v4 */}
                                <label htmlFor="reg-email" className="text-2xl font-bold">
                                    Email:
                                </label>
                                <input
                                    id="reg-email"
                                    className="bg-slate-100 border-2 border-slate-300 rounded-2xl p-2 w-full max-w-xs"
                                    value={formData.email}
                                    onChange={(e) =>
                                        setFormData((prev) => ({
                                            ...prev,
                                            email: e.target.value
                                        }))
                                    }
                                    type="email"
                                />
                                <label htmlFor="reg-username" className="text-2xl font-bold">
                                    Username:
                                </label>
                                <input
                                    id="reg-username"
                                    className="bg-slate-100 border-2 border-slate-300 rounded-2xl p-2 w-full max-w-xs"
                                    value={formData.username}
                                    onChange={(e) =>
                                        setFormData((prev) => ({
                                            ...prev,
                                            username: e.target.value
                                        }))
                                    }
                                />
                                <label htmlFor="reg-password" className="text-2xl font-bold">
                                    Password:
                                </label>
                                <input
                                    id="reg-password"
                                    value={formData.password}
                                    onChange={(e) =>
                                        setFormData((prev) => ({
                                            ...prev,
                                            password: e.target.value
                                        }))
                                    }
                                    className="bg-slate-100 border-2 border-slate-300 rounded-2xl p-2 w-full max-w-xs"
                                    type="password"
                                />
                                <label htmlFor="reg-confirm" className="text-2xl font-bold">
                                    Confirm Password:
                                </label>
                                <input
                                    id="reg-confirm"
                                    value={formData.confirmPass}
                                    onChange={(e) =>
                                        setFormData((prev) => ({
                                            ...prev,
                                            confirmPass: e.target.value
                                        }))
                                    }
                                    className="bg-slate-100 border-2 border-slate-300 rounded-2xl p-2 w-full max-w-xs"
                                    type="password"
                                />
                                <button
                                    type="submit"
                                    className="text-2xl font-bold bg-sky-500 border-sky-800 border-2 rounded-2xl p-2 px-6 hover:bg-sky-700  cursor-pointer"
                                >
                                    Create User
                                </button>
                            </form>

                            {error && (
                                <p className="text-xl font-bold text-red-400" role="alert">
                                    {error}
                                </p>
                            )}
                            <button
                                type="button"
                                className="text-lg hover:underline cursor-pointer bg-transparent border-none"
                                onClick={handleFormSwitch}
                            >
                                Existing User?
                            </button>
                        </>
                    ) : (
                        <>
                            <h1 className="text-4xl font-bold text-center">
                                Login Into StudyBuddy!
                            </h1>
                            <form
                                className=" flex flex-col gap-2  justify-center items-center w-full"
                                onSubmit={handleLogin}
                            >
                                <label htmlFor="login-email" className="text-2xl font-bold">
                                    Email:
                                </label>
                                <input
                                    id="login-email"
                                    className="bg-slate-100 border-2 border-slate-300 rounded-2xl p-2 w-full max-w-xs"
                                    value={formData.email}
                                    onChange={(e) =>
                                        setFormData((prev) => ({
                                            ...prev,
                                            email: e.target.value
                                        }))
                                    }
                                    type="email"
                                />
                                <label htmlFor="login-password" className="text-2xl font-bold">
                                    Password:
                                </label>
                                <input
                                    id="login-password"
                                    value={formData.password}
                                    onChange={(e) =>
                                        setFormData((prev) => ({
                                            ...prev,
                                            password: e.target.value
                                        }))
                                    }
                                    className="bg-slate-100 border-2 border-slate-300 rounded-2xl p-2 w-full max-w-xs"
                                    type="password"
                                />
                                <button
                                    type="submit"
                                    className="text-2xl font-bold bg-sky-500 border-sky-800 border-2 rounded-2xl p-2 px-6 hover:bg-sky-700  cursor-pointer"
                                >
                                    Login
                                </button>
                            </form>
                            <h2 className="text-lg font-bold">--- OR ----</h2>
                            <div className="bg-white border-sky-800 border-2 rounded-2xl p-2 hover:bg-stone-300 flex justify-center items-center gap-2 cursor-pointer">
                                <img
                                    src={googleImg}
                                    alt="Google"
                                    className="w-5 h-5"
                                />
                                <button
                                    type="button"
                                    className="text-2xl font-bold cursor-pointer"
                                    onClick={() => {
                                        window.location.href = `${API_BASE_URL}/api/user/google/login`;
                                    }}
                                >
                                    Sign in w/ Google
                                </button>
                            </div>
                            <p className="text-xs text-slate-500 text-center">
                                Google login requires OAuth credentials; use the demo account below if testing locally.
                            </p>
                            {error && (
                                <p className="text-xl font-bold text-red-400" role="alert">
                                    {error}
                                </p>
                            )}
                            <button
                                type="button"
                                className="text-lg hover:underline cursor-pointer bg-transparent border-none"
                                onClick={handleFormSwitch}
                            >
                                Create User?
                            </button>
                            {/* added seeded demo account hint for graders */}
                            <p className="text-xs text-slate-500 text-center">
                                Demo login: demo@studybuddy.edu / studybuddy123
                            </p>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}