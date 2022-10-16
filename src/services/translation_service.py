from translate import Translator


class TranslationService:
    def __init__(self, to_lang: str = "en-us", from_lang: str = "es-ar"):
        self._translator = Translator(to_lang=to_lang, from_lang=from_lang)

    def translate(self, phrase: str, from_lang: str = "autodetect"):
        return self._translator.translate(phrase)
