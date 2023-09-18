from pathlib import Path

from lahilo.language import Dictionary, GlossaryComparator


def read_section(lang: str, section_id: str):
    with open(
        Path(__file__).parent.absolute()
        / "data"
        / f"samples/{lang}/section_type=chapter/section_id={section_id}/excerpt.txt"
    ) as f:
        return f.read()


RESOURCE_PATH = (Path(__file__).parent.absolute() / "../../resources").resolve()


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
