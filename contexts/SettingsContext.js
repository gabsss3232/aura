import React, { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react';
import { lightTheme, darkTheme } from '../colors';
import { getSetting, setSetting } from '../services/database';

// Preferências do usuário: tema (claro/escuro) e fundo da mesa.
const SettingsContext = createContext(null);

export function SettingsProvider({ children }) {
  const [themeMode, setThemeMode] = useState('claro');
  const [background, setBackground] = useState('pontos'); // pontos | grade | liso
  const [ready, setReady] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        setThemeMode(await getSetting('themeMode', 'claro'));
        setBackground(await getSetting('background', 'pontos'));
      } finally {
        setReady(true);
      }
    })();
  }, []);

  const changeTheme = useCallback((mode) => {
    setThemeMode(mode);
    setSetting('themeMode', mode);
  }, []);

  const changeBackground = useCallback((bg) => {
    setBackground(bg);
    setSetting('background', bg);
  }, []);

  const value = useMemo(
    () => ({
      ready,
      theme: themeMode === 'escuro' ? darkTheme : lightTheme,
      themeMode,
      background,
      changeTheme,
      changeBackground,
    }),
    [ready, themeMode, background, changeTheme, changeBackground]
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export const useSettings = () => useContext(SettingsContext);
export const useTheme = () => useContext(SettingsContext).theme;
