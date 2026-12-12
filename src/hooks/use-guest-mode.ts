'use client';

import { useState, useEffect, useCallback } from 'react';

const GUEST_KEY = 'guest_mode';

export function useGuestMode() {
  const [isGuest, setIsGuest] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    const guestMode = localStorage.getItem(GUEST_KEY);
    setIsGuest(guestMode === 'true');
    setIsLoaded(true);
  }, []);

  const enterGuestMode = useCallback(() => {
    localStorage.setItem(GUEST_KEY, 'true');
    setIsGuest(true);
  }, []);

  const exitGuestMode = useCallback(() => {
    localStorage.removeItem(GUEST_KEY);
    setIsGuest(false);
  }, []);

  return { isGuest, isLoaded, enterGuestMode, exitGuestMode };
}

/**
 * Check if the current user is either logged in or in guest mode.
 * Returns { isLoggedIn, isGuest, user, token }
 */
export function useAuthState() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [user, setUser] = useState<any>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const { isGuest, isLoaded: guestLoaded, enterGuestMode, exitGuestMode } = useGuestMode();

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    const savedToken = localStorage.getItem('token');
    if (userStr && savedToken) {
      try {
        setUser(JSON.parse(userStr));
        setToken(savedToken);
        setIsLoggedIn(true);
      } catch {
        localStorage.removeItem('user');
        localStorage.removeItem('token');
      }
    }
    setIsLoaded(true);
  }, []);

  const isReady = isLoaded && guestLoaded;

  return {
    isLoggedIn,
    isGuest: !isLoggedIn && isGuest,
    user,
    token,
    isReady,
    enterGuestMode,
    exitGuestMode,
  };
}
