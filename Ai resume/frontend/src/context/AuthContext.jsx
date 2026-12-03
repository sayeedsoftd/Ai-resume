import React, { createContext, useState, useEffect, useContext, useRef } from 'react';
import { authService } from '../services/authService';

export const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('token') || null);
  const [loading, setLoading] = useState(true);
  const skipNextFetchRef = useRef(false);
  
  // View mode switcher: 'user' | 'admin' | 'recruiter'
  const [viewMode, setViewMode] = useState(() => {
    return localStorage.getItem('viewMode') || 'user';
  });

  const applyInitialViewMode = (userData) => {
    const roleVal = userData?.role;
    if (roleVal === 'SUPER_ADMIN' || roleVal === 'ADMIN') {
      setViewMode('admin');
      localStorage.setItem('viewMode', 'admin');
    } else if (roleVal === 'RECRUITER' || roleVal === 'SUBSCRIBER') {
      setViewMode('recruiter');
      localStorage.setItem('viewMode', 'recruiter');
    } else {
      setViewMode('user');
      localStorage.setItem('viewMode', 'user');
    }
  };

  const fetchUser = async () => {
    if (skipNextFetchRef.current) {
      skipNextFetchRef.current = false;
      setLoading(false);
      return;
    }
    try {
      if (localStorage.getItem('token')) {
        const userData = await authService.getCurrentUser();
        setUser(userData);
        const savedView = localStorage.getItem('viewMode');
        if (!savedView || (userData.role === 'RECRUITER' && savedView === 'user')) {
          applyInitialViewMode(userData);
        }
      } else {
        setUser(null);
      }
    } catch (err) {
      console.error('Failed to load current user:', err);
      logout();
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUser();
  }, [token]);

  const login = async (email, password) => {
    const data = await authService.login(email, password);
    localStorage.setItem('token', data.access_token);

    let currentUser;
    try {
      currentUser = await authService.getCurrentUser();
    } catch (err) {
      // Fallback to verified claims returned directly by /auth/login if /auth/me times out
      currentUser = {
        id: data.user_id,
        email: data.email || email,
        full_name: data.full_name,
        role: data.role,
        is_verified_badge: Boolean(data.is_verified_badge),
      };
    }

    skipNextFetchRef.current = true;
    setToken(data.access_token);
    setUser(currentUser);
    applyInitialViewMode(currentUser);

    return currentUser;
  };

  const googleLogin = async (credentialOrToken) => {
    const data = await authService.googleLogin(credentialOrToken);
    localStorage.setItem('token', data.access_token);
    let currentUser;
    try {
      currentUser = await authService.getCurrentUser();
    } catch (err) {
      currentUser = {
        id: data.user_id,
        email: data.email || '',
        full_name: data.full_name,
        role: data.role,
        is_verified_badge: Boolean(data.is_verified_badge),
      };
    }
    skipNextFetchRef.current = true;
    setToken(data.access_token);
    setUser(currentUser);
    applyInitialViewMode(currentUser);
    return currentUser;
  };

  const register = async (userData) => {
    await authService.register(userData);
    return await login(userData.email, userData.password);
  };

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('viewMode');
    setToken(null);
    setUser(null);
    setViewMode('user');
  };

  const switchViewMode = (mode) => {
    setViewMode(mode);
    localStorage.setItem('viewMode', mode);
  };

  const refreshUser = async () => {
    await fetchUser();
  };

  const role = user?.role || 'GUEST';
  const isSuperAdmin = role === 'SUPER_ADMIN' || role === 'ADMIN';
  const isSubscriber = role === 'SUBSCRIBER';
  const isRecruiter = role === 'RECRUITER' || role === 'SUBSCRIBER';
  const isNormalUser = role === 'NORMAL_USER' || role === 'USER';
  const isVerified = Boolean(user?.is_verified_badge);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        login,
        googleLogin,
        register,
        logout,
        refreshUser,
        isAuthenticated: !!user,
        role,
        isSuperAdmin,
        isSubscriber,
        isRecruiter,
        isNormalUser,
        isVerified,
        viewMode,
        switchViewMode,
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
