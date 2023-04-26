from services.bi_directional_translation_service import (
    BiDirectionalTranslationServiceBuilder,
)


class TestBiDirectionalTranslationService:
    def test__basic(self):
        #     a                        b          c
        # /        \                /     \       |
        # 1, 2, 3   2, 4, 5     5, 7, 8    9      0
        alpha_to_numeric_dict = {
            "a": [
                ["1", "2", "3"],
                ["2", "4", "5"],
            ],
            "b": [
                ["5", "7", "8"],
                ["9"],
            ],
            "c": [
                ["0"],
            ],
        }

        #       1                    5           0
        # /            \              |           |
        # a, c, d, e   f, g, h        b           c
        numeric_to_alpha_dict = {
            "1": [
                ["a", "c", "d", "e"],
                ["f", "g", "h"],
            ],
            "5": [
                ["b"],
            ],
            "0": [
                ["c"],
            ],
        }

        bdts = (
            BiDirectionalTranslationServiceBuilder()
            .from_lang("en-us")
            .to_lang("es-ar")
            .dicts(
                alpha_to_numeric_dict,
                numeric_to_alpha_dict,
            )
            .limit(2)
            .build()
        )

        s1 = "a b c"
        s2 = "1 5 0"

        s1_pass1 = bdts.translate(s1, "es-ar")
        s1_pass2 = bdts.translate(s1_pass1, "en-us")

        assert s1_pass2 == "a a b c"

        s2_pass1 = bdts.translate(s2, "en-us")
        s2_pass2 = bdts.translate(s2_pass1, "es-ar")
        s2_pass3 = bdts.translate(s2_pass2, "en-us")

        assert s2_pass3 == "a a b c"
