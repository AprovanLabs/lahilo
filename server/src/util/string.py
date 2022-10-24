def clean(word: str) -> str:
    return word.strip(" `~!@#$%^&*()_+=-[{]}\|;:'\",<.>/?\n").lower()


def is_basic(word: str) -> bool:
    if not word:
        return True

    word = clean(word)

    if not word or word.isspace():
        return True

    if word in {"to"}:
        return True
