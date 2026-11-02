import { useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';

// 15 minutes in milliseconds
const INACTIVITY_TIMEOUT = 15 * 60 * 1000;

export const useAutoLogout = () => {
  const navigate = useNavigate();
  const timerRef = useRef(null);

  const performLogout = useCallback(() => {
    // Preserve persistent E-Tender user registrations & master config across auto-logout
    const preservedEntries = [];
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (
          k &&
          (k.startsWith('ghvdm_etender_') ||
            k.startsWith('ghvdm_16col_') ||
            k.startsWith('ghvdm_approved_rate_'))
        ) {
          preservedEntries.push([k, localStorage.getItem(k)]);
        }
      }
    } catch {}

    // Clear all session/auth storage to ensure complete logout across all dashboard types
    sessionStorage.clear();
    localStorage.clear();

    try {
      preservedEntries.forEach(([k, v]) => {
        if (v !== null) localStorage.setItem(k, v);
      });
    } catch {}

    // Redirect to home/landing page
    navigate('/');
  }, [navigate]);

  const resetTimer = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }
    timerRef.current = setTimeout(performLogout, INACTIVITY_TIMEOUT);
  }, [performLogout]);

  useEffect(() => {
    // Events to track for user activity
    const events = ['mousemove', 'mousedown', 'keypress', 'scroll', 'touchstart', 'click'];

    const handleActivity = () => {
      resetTimer();
    };

    // Initialize timer on mount
    resetTimer();

    // Attach event listeners
    events.forEach(event => document.addEventListener(event, handleActivity));

    // Cleanup listeners and timer on unmount
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
      events.forEach(event => document.removeEventListener(event, handleActivity));
    };
  }, [resetTimer]);
};
