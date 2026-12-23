import { changeLanguage, language } from '../language.js';

const other = language === 'en' ? 'pt-BR' : 'en';

/** Named in the language it changes to, so that people who cannot read this one find it. */
export function LanguageButton() {
  return (
    <button
      type="button"
      lang={other}
      className="text-flow hover:underline"
      onClick={() => {
        changeLanguage(other);
      }}
    >
      {other === 'en' ? 'English' : 'Português'}
    </button>
  );
}
