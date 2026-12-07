import { useState } from "react";
import { useUser } from "../context/UserContext";
export function Login() {
    const [isRegistering, setIsRegistering] = useState(false);
    const [formData, setFormData] = useState({
        email: "",
        password: "",
        username: "",
        confirmPass: ""
    });
    const [error, setError] = useState();

    const { login, register } = useUser();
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
            <div className="flex justify-center items-center">
                <div className="w-1/2 bg-white border-sky-800 border-2 p-4 rounded-2xl flex flex-col justify-center items-center gap-2">
                    {isRegistering ? (
                        <>
                            <h1 className="text-4xl font-bold text-center">
                                Create a New User!
                            </h1>
                            <form
                                className=" flex flex-col gap-2  justify-center items-center w-full"
                                onSubmit={handleRegister}
                            >
                                <label className="text-2xl font-bold">
                                    Email:
                                </label>
                                <input
                                    className="bg-mist-200 border-2 border-mist-400 rounded-2xl p-2 w-1/2"
                                    value={formData.email}
                                    onChange={(e) =>
                                        setFormData((prev) => ({
                                            ...prev,
                                            email: e.target.value
                                        }))
                                    }
                                    type="email"
                                />
                                <label className="text-2xl font-bold">
                                    Username:
                                </label>
                                <input
                                    className="bg-mist-200 border-2 border-mist-400 rounded-2xl p-2 w-1/2"
                                    value={formData.username}
                                    onChange={(e) =>
                                        setFormData((prev) => ({
                                            ...prev,
                                            username: e.target.value
                                        }))
                                    }
                                />
                                <label className="text-2xl font-bold">
                                    Password:
                                </label>
                                <input
                                    value={formData.password}
                                    onChange={(e) =>
                                        setFormData((prev) => ({
                                            ...prev,
                                            password: e.target.value
                                        }))
                                    }
                                    className="bg-mist-200 border-2 border-mist-400 rounded-2xl p-2 w-1/2"
                                    type="password"
                                />
                                <label className="text-2xl font-bold">
                                    Confirm Password:
                                </label>
                                <input
                                    value={formData.confirmPass}
                                    onChange={(e) =>
                                        setFormData((prev) => ({
                                            ...prev,
                                            confirmPass: e.target.value
                                        }))
                                    }
                                    className="bg-mist-200 border-2 border-mist-400 rounded-2xl p-2 w-1/2"
                                    type="password"
                                />
                                <button className="text-2xl font-bold bg-sky-500 border-sky-800 border-2 rounded-2xl p-2 w-1/4 hover:bg-sky-700  cursor-pointer">
                                    Create User
                                </button>
                            </form>

                            {error && (
                                <p className="text-xl font-bold text-red-400">
                                    {error}
                                </p>
                            )}
                            <p
                                className="text-lg hover:underline cursor-pointer"
                                onClick={handleFormSwitch}
                            >
                                Existing User?
                            </p>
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
                                <label className="text-2xl font-bold">
                                    Email:
                                </label>
                                <input
                                    className="bg-mist-200 border-2 border-mist-400 rounded-2xl p-2 w-1/2"
                                    value={formData.email}
                                    onChange={(e) =>
                                        setFormData((prev) => ({
                                            ...prev,
                                            email: e.target.value
                                        }))
                                    }
                                    type="email"
                                />
                                <label className="text-2xl font-bold">
                                    Password:
                                </label>
                                <input
                                    value={formData.password}
                                    onChange={(e) =>
                                        setFormData((prev) => ({
                                            ...prev,
                                            password: e.target.value
                                        }))
                                    }
                                    className="bg-mist-200 border-2 border-mist-400 rounded-2xl p-2 w-1/2"
                                    type="password"
                                />
                                <button className="text-2xl font-bold bg-sky-500 border-sky-800 border-2 rounded-2xl p-2 w-1/4 hover:bg-sky-700  cursor-pointer">
                                    Login
                                </button>
                            </form>
                            <h2 className="text-lg font-bold">--- OR ----</h2>
                            <div className="bg-white border-sky-800 border-2  rounded-2xl p-2  hover:bg-stone-300 flex justify-center items-center gap-2  cursor-pointer">
                                <img
                                    src="src/assets/google.webp"
                                    alt="Google"
                                    className="w-5 h-5"
                                />
                                <button
                                    className="text-2xl font-bold "
                                    onClick={() => {
                                        window.location.href =
                                            "http://localhost:3000/api/user/google/login";
                                    }}
                                >
                                    Sign in w/ Google
                                </button>
                            </div>
                            {error && (
                                <p className="text-xl font-bold text-red-400">
                                    {error}
                                </p>
                            )}
                            <p
                                className="text-lg hover:underline cursor-pointer"
                                onClick={handleFormSwitch}
                            >
                                Create User?
                            </p>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}
