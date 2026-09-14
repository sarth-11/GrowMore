import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../api/client';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [startups, setStartups] = useState([]);
  const [loading, setLoading] = useState(true);

  // The startups this person owns, for the header switcher and dashboard.
  const refreshStartups = useCallback(async () => {
    try {
      const data = await api.myStartups();
      setStartups(data.startups);
    } catch {
      setStartups([]);
    }
  }, []);

  useEffect(() => {
    api
      .me()
      .then(async (data) => {
        setUser(data.user);
        await refreshStartups();
      })
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, [refreshStartups]);

  const login = async (credentials) => {
    const data = await api.login(credentials);
    setUser(data.user);
    await refreshStartups();
  };

  const register = async (details) => {
    const data = await api.register(details);
    setUser(data.user);
    setStartups([]);
  };

  const logout = async () => {
    await api.logout().catch(() => {});
    setUser(null);
    setStartups([]);
  };

  return (
    <AuthContext.Provider
      value={{ user, startups, loading, login, register, logout, refreshStartups }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
