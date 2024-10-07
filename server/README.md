# Lahilo / Server

## Getting Started

See https://realpython.com/intro-to-pyenv/#installing-pyenv

```sh
python3 -m venv .venv
source .venv/bin/activate
pyenv shell 3.11.4

pip install poetry
poetry install
```

```sh
(cd lahilo && uvicorn app:app --reload)
```

https://dumps.wikimedia.org/enwiktionary/20220920/

https://stackoverflow.com/questions/6441975/where-can-i-download-english-dictionary-database-in-a-text-format

https://www.dicts.info/uddl.php

https://languagelearning.stackexchange.com/questions/2916/spanish-english-downloadable-dictionary

https://raw.githubusercontent.com/open-dsl-dict/wiktionary-dict/master/src/es-en-enwiktionary.txt
