import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import en from './locales/en/translation.json'
import hi from './locales/hi/translation.json'
import mr from './locales/mr/translation.json'

const savedLanguage = localStorage.getItem('krishisetu-language')
const initialLanguage = ['en', 'hi', 'mr'].includes(savedLanguage) ? savedLanguage : 'en'

i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, hi: { translation: hi }, mr: { translation: mr } },
  lng: initialLanguage,
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
})
document.documentElement.lang = initialLanguage

export function changeLanguage(language) {
  localStorage.setItem('krishisetu-language', language)
  document.documentElement.lang = language
  i18n.changeLanguage(language)
}

export default i18n
