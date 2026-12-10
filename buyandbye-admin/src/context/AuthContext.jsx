import { createContext, useContext, useState, useEffect } from 'react';
import { authService } from '../services/authService';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [admin, setAdmin] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Clear any legacy stored admin accounts from previous builds
    localStorage.removeItem('buyandbye_admin');

    const storedToken = localStorage.getItem('buyandbye_token');
    const storedAdmin = authService.getCurrentUser();

    if (storedToken && storedAdmin) {
      setToken(storedToken);
      setAdmin(storedAdmin);
    }
    setLoading(false);
  }, []);

  const sendAdminOtp = async (visitorName) => {
    return await authService.sendAdminOtp(visitorName);
  };

  const verifyAdminOtp = async (visitorName, otp) => {
    const result = await authService.verifyAdminOtp(visitorName, otp);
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
        sendAdminOtp,
        verifyAdminOtp,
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
