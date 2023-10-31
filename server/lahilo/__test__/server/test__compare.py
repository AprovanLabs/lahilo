from pathlib import Path
from typing import Dict
import json

from lahilo.language import Dictionary, DictionaryFactory, GlossaryComparator


def read_section(lang: str, section_id: str):
    with open(
        Path(__file__).parent.absolute()
        / "data"
        / f"samples/{lang}/section_type=chapter/section_id={section_id}/excerpt.txt"
    ) as f:
        return f.read()


def read_fixture(fixture_id: str) -> Dict[str, str]:
    with open(
        Path(__file__).parent.absolute() /
        "data" / f"fixtures/{fixture_id}.json"
    ) as f:
        return json.loads(f.read())


RESOURCE_PATH = (Path(__file__).parent.absolute() /
                 "../../resources").resolve()


def test__compare__section_en_to_es():
    # Expect 11 -> 11, 12 -> 12...
    from_lang, to_lang = "en-us", "es-es"
    ds = Dictionary(
        from_lang=from_lang,
        to_lang=to_lang,
        dict_path=RESOURCE_PATH,
    )
    glossary_comparator = GlossaryComparator(ds)

    scores = []
    for section1_id in [1, 9, 10]:
        score_set = []
        for section2_id in [1, 9, 10]:
            original_text = read_section(
                from_lang,
                str(section1_id),
            )
            target_text = read_section(
                to_lang,
                str(section2_id),
            )

            score = glossary_comparator.compare(original_text, target_text)
            score_set.append((section1_id, section2_id, score))
        scores.append(score_set)

    assert scores == []


def test__compare__multi():
    dictionary_factory = DictionaryFactory()

    for fixture_id, from_lang, to_lang, section1_id, section2_id, score in [
        ("pg58221", "en-us", "es-es", "9", "1", 0.067),  # The Odyssey
        ("pg58221", "en-us", "es-es", "9", "7", 0.0),  # The Odyssey
        ("pg58221", "en-us", "es-es", "9", "8", 0.0),  # The Odyssey
        ("pg58221", "en-us", "es-es", "10", "7", 0.0),  # The Odyssey
        ("pg58221", "en-us", "es-es", "10", "8", 0.0),  # The Odyssey
        ("pg58221", "en-us", "es-es", "10", "1", 0.012),  # The Odyssey
        ("pg58221", "en-us", "es-es", "12", "7", 0.0),  # The Odyssey
        ("pg58221", "en-us", "es-es", "12", "10", 0.0),  # The Odyssey
        ("pg58221", "en-us", "es-es", "12", "9", 0.0),  # The Odyssey
        ("pg67092", "en-us", "es-es", "1", "1", 1),  # Pardise lost
    ]:
        dictionary = dictionary_factory.get(from_lang, to_lang)
        glossary_comparator = GlossaryComparator(dictionary)

        fixture = read_fixture(fixture_id)

        result = glossary_comparator.compare(
            fixture.get(from_lang).get(section1_id),
            fixture.get(to_lang).get(section2_id),
        )

        assert result is not None
