import re


def clean(word: str) -> str:
    return (
        re.sub(
            r"[,<.>\/?\n¿`~\!¡@#$%\^&\*()_\+=\-\[\{\]\}\\|;:]*",
            "",
            word.replace("\n", " ").strip(" '\""),
        )
        .lower()
        .strip()
    )


def is_basic(word: str) -> bool:
    if not word:
        return True

    word = clean(word)

    if not word or word.isspace():
        return True

    if word in {"to", "a"}:
        return True
