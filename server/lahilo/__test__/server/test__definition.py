from lahilo.language.definition import Definition, WiktionaryDefinition
from lahilo.language.lemmatizer import Lemmatizer


def test__from_line__es_to_en():
    lenemmatizer = Lemmatizer(lang="en-us")
    for line, definition in [
        (
            "de {prep} :: of; ’s (but used after the thing owned and before the owner)",
            Definition(
                lemma="de",
                word="de",
                definition="of; ’s",
                part_of_speech="prep",
                ie="but used after the thing owned and before the owner",
            ),
        ),
        (
            "quiénes {pron} :: whom? (what person; object of a verb)",
            Definition(
                lemma="quiéne",
                word="quiénes",
                definition="whom?",
                part_of_speech="pron",
                ie="what person; object of a verb",
            ),
        ),
        (
            "abandonnement {m} [legal] :: The transfer of goods or other values in a situation of indivision that allow all owners to receive their share",
            Definition(
                lemma="abandonnement",
                word="abandonnement",
                definition="The transfer of goods or other values in a situation of indivision that allow all owners to receive their share",
                part_of_speech="m",
                more="legal",
            ),
        ),
        (
            "abasie {f} :: abasia",
            Definition(
                lemma="abasie",
                word="abasie",
                definition="abasia",
                part_of_speech="f",
            ),
        ),
        (
            "pas {adv} :: [[[ne]] ... pas] not",
            Definition(
                lemma="pas",
                word="pas",
                definition="[[[ne]] ... pas] not",
                part_of_speech="adv",
            ),
        ),
        (
            "rabino {m} [Judaism] :: rabbi (Jewish spiritual teacher)",
            Definition(
                lemma="rabino",
                word="rabino",
                definition="rabbi",
                part_of_speech="m",
                more="Judaism",
                ie="Jewish spiritual teacher",
            ),
        ),
    ]:
        line_definition = WiktionaryDefinition.from_line(
            line,
            lenemmatizer,
        )

        assert line_definition.lemma == definition.lemma
        assert line_definition.word == definition.word
        assert line_definition.definition == definition.definition
        assert line_definition.part_of_speech == definition.part_of_speech
        assert line_definition.more == definition.more
        assert line_definition.ie == definition.ie


def test__from_line__specific():
    lenemmatizer = Lemmatizer(lang="en-us")
    line = "Dan {prop} :: Dan (Biblical character and tribe)"
    definition = Definition(
        lemma="dan",
        word="dan",
        definition="Dan",
        part_of_speech="prop",
        ie="Biblical character and tribe",
    )
    line_definition = WiktionaryDefinition.from_line(
        line,
        lenemmatizer,
    )

    assert line_definition.lemma == definition.lemma
    assert line_definition.word == definition.word
    assert line_definition.definition == definition.definition
    assert line_definition.part_of_speech == definition.part_of_speech
    assert line_definition.more == definition.more
    assert line_definition.ie == definition.ie


def test__from_line__en_to_es():
    lenemmatizer = Lemmatizer(lang="es-es")
    for line, definition in [
        (
            "accost {v} /ə.ˈkɔst/ :: acercarse a",
            Definition(
                lemma="accost",
                word="accost",
                definition="acercarse a",
                part_of_speech="v",
            ),
        ),
        (
            "saturate {v} (to cause a substance to become inert by chemical combination with all that it can hold) :: saturar",
            Definition(
                lemma="saturate",
                word="saturate",
                definition="saturar",
                part_of_speech="v",
                more="to cause a substance to become inert by chemical combination with all that it can hold",
            ),
        ),
        (
            "Varsovian {n} (someone from Warsaw) :: varsoviano {m}, varsoviana {f}",
            Definition(
                lemma="varsoviar",
                word="varsovian",
                definition="varsoviano {m}, varsoviana {f}",
                part_of_speech="n",
                more="someone from Warsaw",
            ),
        ),
    ]:
        line_definition = WiktionaryDefinition.from_line(
            line,
            lenemmatizer,
        )

        assert line_definition.lemma == definition.lemma
        assert line_definition.word == definition.word
        assert line_definition.definition == definition.definition
        assert line_definition.part_of_speech == definition.part_of_speech
        assert line_definition.more == definition.more
        assert line_definition.ie == definition.ie
