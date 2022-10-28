from translate import Translator


class TranslationService:
    def __init__(self, to_lang: str, from_lang: str = "en"):
        self._translator = Translator(to_lang=to_lang, from_lang=from_lang)

    def translate(self, phrase: str):
        return self._translator.translate(phrase)
