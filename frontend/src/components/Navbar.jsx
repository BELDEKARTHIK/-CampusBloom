import React from 'react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useNavigate } from 'react-router-dom';

export default function Navbar({ title, subtitle }) {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  return (
    <header className="flex items-center justify-between px-6 py-4 md:px-8">
      <div>
        <h1 className="page-title">{title}</h1>
        {subtitle && <p className="page-subtitle">{subtitle}</p>}
      </div>

      <div className="flex items-center gap-3">
        <button
          onClick={toggleTheme}
          className="w-10 h-10 rounded-full glass-card flex items-center justify-center text-lg hover:scale-105 transition-transform"
          aria-label="Toggle theme"
        >
          {theme === 'light' ? '🌙' : '☀️'}
        </button>

        <div className="flex items-center gap-2 glass-card pl-2 pr-4 py-1.5 rounded-full">
          <div className="w-8 h-8 rounded-full bg-bloom-gradient flex items-center justify-center text-white font-semibold text-sm">
            {user?.name?.[0]?.toUpperCase() || '🌱'}
          </div>
          <span className="text-sm font-medium hidden sm:inline">{user?.name}</span>
        </div>

        <button
          onClick={() => {
            logout();
            navigate('/login');
          }}
          className="btn-secondary text-sm py-2 px-4"
        >
          Log out
        </button>
      </div>
    </header>
  );
}
