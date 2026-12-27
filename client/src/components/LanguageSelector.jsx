import { useTranslation } from 'react-i18next'
import { changeLanguage } from '../i18n'

const languages = [
  { value: 'en', label: 'EN' },
  { value: 'hi', label: 'हिं' },
  { value: 'mr', label: 'मरा' },
]

export function LanguageSelector() {
  const { i18n } = useTranslation()
  return (
    <label>
      <select
        aria-label="Choose language"
        value={i18n.language}
        onChange={(event) => changeLanguage(event.target.value)}
        className="h-10 rounded-xl border border-[#e2e8df] bg-white px-2 text-xs font-bold text-[#405a49] focus:outline-none focus:ring-2 focus:ring-[#a3c8a4]"
      >
        {languages.map((language) => (
          <option key={language.value} value={language.value}>
            {language.label}
          </option>
        ))}
      </select>
    </label>
  )
}
