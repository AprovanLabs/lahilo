from translate import Translator as LanguageTranslator
from io import StringIO


class Translator:
    MAX_CHUNK_LEN = 499

    def __init__(self, to_lang: str, from_lang: str = "en"):
        self._translator = LanguageTranslator(
            service_urls=["translate.google.com"],
            to_lang=to_lang,
            from_lang=from_lang,
        )

    def translate(self, phrase: str):
        return self._translate(phrase)

    def _translate(self, section: str):
        section = section.split()
        translation = StringIO()

        chunk = StringIO()
        chunk_len = 0

        while len(section) > 0:
            for w in section:
                if chunk_len + len(w) < Translator.MAX_CHUNK_LEN:
                    chunk.write(f" {w}")
                    chunk_len += len(w) + 1
                    section.pop(0)
                    continue

                # Translate the chunk
                chunk = chunk.getvalue().lstrip(" ")
                translated_chunk = self._translator.translate(chunk)

                # Append the translated chunk to the translation
                translation.write(f" {translated_chunk}")

                chunk = StringIO()
                chunk_len = 0

        translated_chunk = self._translator.translate(
            chunk.getvalue().lstrip(" "),
        )
        translation.write(f" {translated_chunk}")

        return translation.getvalue().lstrip(" ")
