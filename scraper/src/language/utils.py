def get_language_code(language: str):
    if language.lower() == "spanish" or language.lower() == "es":
        return "es-es"
    if language.lower() == "english" or language.lower() == "en":
        return "en-us"

    return language
