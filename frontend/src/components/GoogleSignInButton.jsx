import React, { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import api from '../api/axios';

// The backend tells us whether Google sign-in is configured (and its client id), so the
// frontend needs no extra .env file. The answer is cached for the whole session.
let configPromise = null;
function loadAuthConfig() {
  if (!configPromise) {
    configPromise = api
      .get('/auth/config')
      .then(({ data }) => data)
      .catch(() => {
        configPromise = null; // allow a retry on the next mount
        return { googleEnabled: false, googleClientId: null, googleSignupRequired: false };
      });
  }
  return configPromise;
}

export function useAuthConfig() {
  const [config, setConfig] = useState(null);
  useEffect(() => {
    let alive = true;
    loadAuthConfig().then((c) => alive && setConfig(c));
    return () => {
      alive = false;
    };
  }, []);
  return config;
}

// Loads Google's "Sign in with Google" script once.
let scriptPromise = null;
function loadGoogleScript() {
  if (window.google?.accounts?.id) return Promise.resolve();
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client';
      s.async = true;
      s.defer = true;
      s.onload = resolve;
      s.onerror = () => {
        scriptPromise = null;
        reject(new Error('Could not load Google sign-in'));
      };
      document.head.appendChild(s);
    });
  }
  return scriptPromise;
}

/**
 * "Continue with Google" button. Google verifies the person and their email; the backend verifies
 * Google's signed token again before logging anyone in.
 * onSuccess(user) is called after a successful login.
 */
export default function GoogleSignInButton({ onSuccess, text = 'continue_with' }) {
  const { loginWithGoogle } = useAuth();
  const config = useAuthConfig();
  const holderRef = useRef(null);
  const onSuccessRef = useRef(onSuccess);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    onSuccessRef.current = onSuccess;
  }, [onSuccess]);

  useEffect(() => {
    if (!config?.googleEnabled || !config.googleClientId) return undefined;
    let cancelled = false;

    loadGoogleScript()
      .then(() => {
        if (cancelled || !holderRef.current) return;
        window.google.accounts.id.initialize({
          client_id: config.googleClientId,
          callback: async (response) => {
            try {
              const user = await loginWithGoogle(response.credential);
              toast.success(`Welcome, ${user.name.split(' ')[0]}! 🌸`);
              onSuccessRef.current?.(user);
            } catch (err) {
              toast.error(err.response?.data?.message || 'Google sign-in failed. Please try again.');
            }
          },
        });
        holderRef.current.innerHTML = '';
        window.google.accounts.id.renderButton(holderRef.current, {
          type: 'standard',
          theme: 'outline',
          size: 'large',
          shape: 'pill',
          text,
          logo_alignment: 'left',
          width: Math.min(340, holderRef.current.clientWidth || 320),
        });
      })
      .catch(() => !cancelled && setFailed(true));

    return () => {
      cancelled = true;
    };
  }, [config, text, loginWithGoogle]);

  if (!config) return null;

  if (!config.googleEnabled) {
    // Only developers see this hint — students never see an unconfigured button.
    return import.meta.env.DEV ? (
      <p className="text-center text-[11px] text-slate-400">
        Google sign-in is off: add <code>GOOGLE_CLIENT_ID</code> to backend/.env and restart the backend.
      </p>
    ) : null;
  }

  if (failed) {
    return (
      <p className="text-center text-xs text-slate-400">
        Google sign-in couldn't load. Check your internet connection or ad-blocker and refresh.
      </p>
    );
  }

  return <div ref={holderRef} className="flex justify-center min-h-[44px]" />;
}
