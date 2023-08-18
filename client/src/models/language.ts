export enum LanguageCode {
    EnglishUs = 'en-us',
    SpanishArgentina = 'es-ar',
    SpanishSpain = 'es-es',
    FrenchFrance = 'fr-fr',
}

export const LANGUAGE_CODES = Object.values(LanguageCode)
export const SUPPORTED_LANGUAGE_PAIRS = {
    [LanguageCode.EnglishUs]: [LanguageCode.SpanishArgentina, LanguageCode.SpanishSpain],
    [LanguageCode.SpanishArgentina]: [LanguageCode.EnglishUs],
    [LanguageCode.SpanishSpain]: [LanguageCode.EnglishUs],
    [LanguageCode.FrenchFrance]: [LanguageCode.EnglishUs],
}