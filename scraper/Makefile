.PHONY: review
review:
	python src/review.py

.PHONY: deduplicate
deduplicate:
	python src/deduplicate.py

.PHONY: review-single
review-single:
	python src/review.py --single

.PHONY: scrape
scrape:
	python src/main.py --rows=200 --num-pages=500 --language=en

.PHONY: combine
combine:
	python src/combine.py

.PHONY: match
match:
	python src/match.py --rows=200 --num-pages=10 --language=en --to-language=es

.PHONY: all
all:
	make scrape
	make match
	make combine
