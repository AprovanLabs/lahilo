include .env
export

.PHONY: start
start:
	(cd src && uvicorn app:app --host 0.0.0.0 --port 10000 --reload)

.PHONY: install
install:
	pip install spacy
	poetry install

	(cd src && python3 prepare.py)

.PHONY: import
import:
	(cd src && python3 import.py)

.PHONY: prepare
prepare:
	(cd src && python3 prepare.py)
