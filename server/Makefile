include .env
export

.PHONY: start
start:
	(cd lahilo && uvicorn app:app --host 0.0.0.0 --port 10000 --reload)

.PHONY: install
install:
	pip install spacy
	poetry install

	(cd lahilo && python3 prepare.py)

.PHONY: import
import:
	(cd lahilo && python3 import.py)

.PHONY: prepare
prepare:
	(cd lahilo && python3 prepare.py)
