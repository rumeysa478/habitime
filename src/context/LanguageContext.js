import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import translations from '../i18n/translations';

const LANGUAGE_STORAGE_KEY = '@habitime_language';

let currentLanguage = 'tr';

export function getCurrentLanguage() {
  return currentLanguage;
}

export function translate(key, params, langOverride) {
  const lang = langOverride || currentLanguage;
  const dict = translations[lang] || translations.tr;
  let text = dict[key] ?? translations.tr[key] ?? key;
  if (params && typeof text === 'string') {
    Object.keys(params).forEach((paramKey) => {
      text = text.replace(new RegExp(`\\{\\{${paramKey}\\}\\}`, 'g'), String(params[paramKey]));
    });
  }
  return text;
}

const LanguageContext = createContext({
  language: 'tr',
  setLanguage: async () => {},
  toggleLanguage: async () => {},
  t: (key) => key,
  isLoaded: false,
});

export function LanguageProvider({ children }) {
  const [language, setLanguageState] = useState('tr');
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    let mounted = true;
    AsyncStorage.getItem(LANGUAGE_STORAGE_KEY)
      .then((saved) => {
        if (mounted && (saved === 'tr' || saved === 'en')) {
          currentLanguage = saved;
          setLanguageState(saved);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (mounted) setIsLoaded(true);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const setLanguage = useCallback(async (lang) => {
    if (lang !== 'tr' && lang !== 'en') return;
    currentLanguage = lang;
    setLanguageState(lang);
    try {
      await AsyncStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
    } catch {
      // Ignore storage write errors
    }
  }, []);

  const toggleLanguage = useCallback(async () => {
    const next = language === 'tr' ? 'en' : 'tr';
    await setLanguage(next);
  }, [language, setLanguage]);

  const t = useCallback(
    (key, params) => {
      const dict = translations[language] || translations.tr;
      let text = dict[key] ?? translations.tr[key] ?? key;
      if (params && typeof text === 'string') {
        Object.keys(params).forEach((paramKey) => {
          text = text.replace(new RegExp(`\\{\\{${paramKey}\\}\\}`, 'g'), String(params[paramKey]));
        });
      }
      return text;
    },
    [language]
  );

  return (
    <LanguageContext.Provider value={{ language, setLanguage, toggleLanguage, t, isLoaded }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
