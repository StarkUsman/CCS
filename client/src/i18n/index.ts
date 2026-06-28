import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './en.json';
import ur from './ur.json';

export const LANG_KEY = 'cs_lang';

const saved = (localStorage.getItem(LANG_KEY) as 'en' | 'ur' | null) ?? 'en';

i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    ur: { translation: ur },
  },
  lng: saved,
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
});

export function applyDir(lang: string) {
  const dir = lang === 'ur' ? 'rtl' : 'ltr';
  document.documentElement.setAttribute('dir', dir);
  document.documentElement.setAttribute('lang', lang);
}

export function setLanguage(lang: 'en' | 'ur') {
  localStorage.setItem(LANG_KEY, lang);
  i18n.changeLanguage(lang);
  applyDir(lang);
}

applyDir(saved);

export default i18n;
