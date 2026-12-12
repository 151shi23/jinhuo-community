'use client';

import { useEffect, useState } from 'react';
import Splash from './splash';
import { useUserSettings } from '@/lib/user-settings';

export default function SplashWrapper() {
  const [mounted, setMounted] = useState(false);
  const { settings } = useUserSettings();

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return null;
  }

  return <Splash enabled={settings.splashEnabled} />;
}
