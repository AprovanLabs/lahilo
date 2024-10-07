include .env
export

.PHONY: start
start:
	(cd lahilo && uvicorn app:app --host 0.0.0.0 --port 10000 )

.PHONY: start-local
start-local:
	(cd lahilo && GUNICORN_CMD_ARGS="--keep-alive 0" uvicorn app:app --host 0.0.0.0 --port 10000 --reload)

.PHONY: install
install:
	pip install spacy
	poetry install

	(cd lahilo && python3 prepare.py)

.PHONY: bulk
bulk:
	python3 -m lahilo.bulk

.PHONY: import
import:
	python3 -m lahilo.import --disable-download --two-or-more

.PHONY: import-review
import-review:
	python3 -m lahilo.import --review --two-or-more --disable-download

.PHONY: import-mapping
import-mapping:
	python3 -m lahilo.import --mapping --two-or-more --disable-download --filter=kool

.PHONY: import-mistakes
import-mistakes:
	python3 -m lahilo.import --mistakes

.PHONY: prepare
prepare:
	(cd lahilo && python3 prepare.py)
