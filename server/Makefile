include .env
export

.PHONY: start
start:
	( \
		cd src \
		&& uvicorn main:app --host 0.0.0.0 --port 10000 \
	)

.PHONY: install
install:
	pip install spacy
	poetry install

	(\
		cd src \
		poetry run python prepare.py \
	)
