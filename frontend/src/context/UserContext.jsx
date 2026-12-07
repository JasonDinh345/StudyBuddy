import { useState, useEffect, createContext, useContext } from "react";
import { getUser, logoutUser, loginUser, registerUser } from "../services/api";

const UserContext = createContext(undefined);
export const UserProvider = ({ children }) => {
    const [user, setUser] = useState();

    useEffect(() => {
        async function authUser() {
            try {
                const res = await getUser();
                setUser(res.user);
            } catch (error) {
                console.error(error);
                setUser(undefined);
            }
        }

        authUser();
    }, []);

    const register = async (data) => {
        try {
            await registerUser(data);
            const res = await getUser();

            setUser(res.user);
            window.location.href = "http://localhost:5173";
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
            window.location.href = "http://localhost:5173";
        } catch (err) {
            console.error(err);
            return err.message;
        }
    };

    const logout = async () => {
        await logoutUser();
        setUser(undefined);
        window.location.href = "http://localhost:5173/login";
    };

    return (
        <UserContext.Provider value={{ login, logout, user, register }}>
            {children}
        </UserContext.Provider>
    );
};
export const useUser = () => {
    const context = useContext(UserContext);
    if (!context) throw new Error("useUser must be used within UserProvider");
    return context;
};
