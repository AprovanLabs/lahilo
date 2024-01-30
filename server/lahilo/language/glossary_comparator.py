import re
from functools import lru_cache

from lahilo.util.string import clean

from .similarity import context_diff_similarity, multilingual_encoder_cosine_similarity
from .dictionary import Dictionary


def substitute(string, regex):
    def _sub(match):
        matches.append(match)
        return "".join([" "] * len(match.group(0)))

    matches = []
    new_string = re.sub(regex, _sub, string)

    return new_string, matches


class GlossaryComparator:
    def __init__(self, dictionary: Dictionary, use_translator=False,):
        self._dictionary = dictionary
        self._use_translator = use_translator

    @lru_cache(maxsize=None)
    def translate_possibilities(self, s: str) -> str:
        s = clean(s)

        definitions = {}

        # Convert literal phrases
        for (
            lemma_definition,
            definition,
        ) in self._dictionary.lang_dict.entries.items():
            s, m = substitute(s, r"\b(" + lemma_definition + r")\b")

            for match in m:
                definitions[match.start()] = definition

        # Convert words or used cleaned version
        for match in re.finditer(r"[^\s]*", s):
            cleaned_word = clean(match.group(0))
            if cleaned_word == "":
                continue

            translation = self._dictionary.translate(cleaned_word)
            definitions[match.start()] = translation or cleaned_word

        # Combine all possible translations into a single output
        translated = ""
        for k in sorted(definitions.keys()):
            if isinstance(definitions[k], str):
                translated += definitions[k]
                translated += "\n"
                continue

            combined_definitions = []
            for definition in definitions[k]:
                try:
                    combined_definitions.append(clean(definition.definition))
                except Exception:
                    combined_definitions.append(
                        clean(
                            definition.get("definition"),
                        )
                    )

            translated += " ".join(combined_definitions)
            translated += "\n"

        return translated.rstrip("\n")

    def compare(self, original: str, translated: str):
        if self._use_translator:
            return multilingual_encoder_cosine_similarity(
                original,
                translated
            )

        translated_possibilities = self.translate_possibilities(original)
        cleaned_translation = "\n".join([" ".join(
            [*set([clean(t), self._dictionary.lemmatize(t)])]) for t in translated.split(" ")])

        return context_diff_similarity(
            translated_possibilities,
            cleaned_translation,
        )
