import axios from "axios";
import React, { createContext, useContext, useEffect, useState } from "react";
import API_BASE_URL from "../config/api";

const userContext = createContext();

const AuthContext = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Check user login
  useEffect(() => {
    const verifyUser = async () => {
      try {
        const token = localStorage.getItem("token");

        if (!token) {
          setUser(null);
          return;
        }

        const response = await axios.get(
          `${API_BASE_URL}/api/auth/verify`,
          { headers: { Authorization: `Bearer ${token}` } }
        );

        if (response.data.user) setUser(response.data.user);
        else setUser(null);
      } catch (error) {
        console.error(error);
        setUser(null);
        localStorage.removeItem("token");
      } finally {
        setLoading(false);
      }
    };

    verifyUser();
  }, []);

  // Save user after login
  const login = (userData) => setUser(userData);

  // Remove user and token
  const logout = () => {
    setUser(null);
    localStorage.removeItem("token");
  };

  return (
    <userContext.Provider value={{ user, login, logout, loading }}>
      {children}
    </userContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(userContext);
export default AuthContext;