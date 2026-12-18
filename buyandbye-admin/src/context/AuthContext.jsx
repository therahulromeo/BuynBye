import { createContext, useContext, useState, useEffect } from 'react';
import { authService } from '../services/authService';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [admin, setAdmin] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const storedToken = localStorage.getItem('buyandbye_token');
    const storedAdmin = authService.getCurrentUser();

    if (storedToken && storedAdmin) {
      setToken(storedToken);
      setAdmin(storedAdmin);
    }
    setLoading(false);
  }, []);

  const login = async (email, password) => {
    const result = await authService.login(email, password);
    setAdmin(result.admin);
    setToken(result.token);
    return result;
  };

  const register = async (payload) => {
    const result = await authService.register(payload);
    setAdmin(result.admin);
    setToken(result.token);
    return result;
  };

  const logout = async () => {
    await authService.logout();
    setAdmin(null);
    setToken(null);
  };

  const updateProfile = async (updates) => {
    const updated = await authService.updateProfile(updates);
    setAdmin(updated);
    return updated;
  };

  return (
    <AuthContext.Provider
      value={{
        admin,
        token,
        isAuthenticated: !!token,
        loading,
        login,
        register,
        logout,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
