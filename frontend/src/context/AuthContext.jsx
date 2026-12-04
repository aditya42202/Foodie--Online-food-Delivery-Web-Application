import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, setAccessToken } from '../services/api';
import { clearSessionUser, setSessionUser } from '../utils/auth';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [serviceError, setServiceError] = useState('');

  const establishSession = useCallback((response) => {
    setAccessToken(response.access_token);
    const activeUser = setSessionUser(response.user);
    setUser(activeUser);
    setServiceError('');
    return activeUser;
  }, []);

  useEffect(() => {
    let active = true;
    api.auth.refresh()
      .then((response) => {
        if (active) establishSession(response);
      })
      .catch((error) => {
        setAccessToken(null);
        clearSessionUser();
        if (active && error.status !== 401) setServiceError(error.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [establishSession]);

  const login = useCallback(async (credentials) => {
    const response = await api.auth.login(credentials);
    return establishSession(response);
  }, [establishSession]);

  const register = useCallback(async (details) => {
    const response = await api.auth.register(details);
    return establishSession(response);
  }, [establishSession]);

  const logout = useCallback(async () => {
    try {
      await api.auth.logout();
    } finally {
      setAccessToken(null);
      setSessionUser(null);
      setUser(null);
    }
  }, []);

  const updateUser = useCallback((updated) => {
    const activeUser = setSessionUser(updated);
    setUser(activeUser);
  }, []);

  const saveProfile = useCallback(async (profile) => {
    const updated = await api.auth.update(profile);
    updateUser(updated);
    return updated;
  }, [updateUser]);

  const value = useMemo(() => ({
    user, loading, serviceError, login, register, logout, updateUser, saveProfile,
  }), [user, loading, serviceError, login, register, logout, updateUser, saveProfile]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider.');
  return context;
}

