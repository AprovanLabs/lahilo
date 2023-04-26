from pathlib import Path

from services import DictionaryService, GlossaryComparator

RESOURCE_PATH = Path(__file__).parent.absolute() / "data"


class TestDictionaryService:
    def test__translate__en_to_es(self):
        ds = DictionaryService(
            from_lang="en-us",
            to_lang="es-ar",
            dict_path=RESOURCE_PATH,
        )

        # hi / hello
        assert ds.translate("hi")[0].definition == "hola"
        assert ds.translate("hello")[0].definition == "hola, buenos días, qué tal"

        # where / where phrases
        assert ds.translate("where")[0].definition == "dónde, adónde, de dónde"
        assert (
            ds.translate("where are you from")[0].definition
            == "¿De dónde eres?, ¿De dónde es Usted?"
        )

        # are
        translations = set()
        for d in ds.translate("are"):
            for w in d.words:
                translations.add(w)

        assert {"somos", "sois", "ere", "son"} == translations

        # you
        translation = ds.translate("you")
        assert translation is not None

        # from
        translation = ds.translate("from")
        assert translation is not None
        translation = ds.translate("from now on")
        assert translation is not None
        translation = ds.translate("Michael")
        assert translation is not None

    def test__translate_phrase__section_en_to_es(self):
        original_text = "Hello, where are you from Michael? Narnia"
        target_text = "hola de dónde eres miguel narnia"
        close_text = """
        día dígame aló alguien diga hola oigo bueno hay qué tal uste de es dónde eres máicol miguel erroneous narnia
        """
        unrelated_text = "adios chico ir a la escuela"

        ds = DictionaryService(
            from_lang="en-us",
            to_lang="es-ar",
            dict_path=RESOURCE_PATH,
        )
        glossary_comparator = GlossaryComparator(ds)

        assert (
            glossary_comparator.compare(
                original_text,
                target_text,
            )
            == 1.0
        )
        assert (
            glossary_comparator.compare(
                original_text,
                close_text,
            )
            == 5 / 7
        )
        assert (
            glossary_comparator.compare(
                original_text,
                unrelated_text,
            )
            == 1 / 7
        )
