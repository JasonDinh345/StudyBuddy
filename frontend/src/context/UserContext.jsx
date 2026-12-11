import { useState, useEffect, createContext, useContext } from "react";
import { getUser, logoutUser, loginUser, registerUser } from "../services/api";

const UserContext = createContext(undefined);
export const UserProvider = ({ children }) => {
    const [user, setUser] = useState();
    const [isReady, setIsReady] = useState(false);
    // added so Login page can show a message if user-service/gateway is down
    const [authError, setAuthError] = useState("");
    useEffect(() => {
        setIsReady(false);
        async function authUser() {
            try {
                const res = await getUser();
                setUser(res.user);
            } catch (error) {
                console.error(error);
                setUser(undefined);
                const msg = error?.message || "";
                if (msg.includes("Network error") || msg.includes("could not reach") || msg.includes("502")) {
                    setAuthError(`${msg} (Timer at /timer still works.)`);
                }
            } finally {
                setIsReady(true);
            }
        }

        authUser();

        // Re-verify session if browser restores page from Back/Forward cache (bfcache)
        function handlePageShow(event) {
            if (event.persisted) {
                authUser();
            }
        }
        window.addEventListener("pageshow", handlePageShow);
        return () => window.removeEventListener("pageshow", handlePageShow);
    }, []);

    const register = async (data) => {
        try {
            await registerUser(data);
            const res = await getUser();

            setUser(res.user);
            window.location.href = "/";
        } catch (err) {
            console.error(err);
            return err.message;
        }
    };
    const login = async (data) => {
        try {
            await loginUser(data);
            const res = await getUser();

            setUser(res.user);
            window.location.href = "/";
        } catch (err) {
            console.error(err);
            return err.message;
        }
    };

    const logout = async () => {
        await logoutUser();
        setUser(undefined);
        window.location.href = "/login";
    };

    return (
        <UserContext.Provider
            value={{ login, logout, user, register, isReady, authError}}
        >
            {children}
        </UserContext.Provider>
    );
};
export const useUser = () => {
    const context = useContext(UserContext);
    if (!context) throw new Error("useUser must be used within UserProvider");
    return context;
};