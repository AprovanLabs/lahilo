# Lahilo / Scraper

## Scrapers

```sh
python src/main.py --num-pages 1

# Run match for specific book
python src/match.py --input-pattern "source=*/lang=es-es/group=public/group_id=public-domain/document_id=public:public-domain:pg67092/index.json"
```

## Process

```sh
# Find new index entries
scraper$> make scrape
# Match to other languages
scraper$> make match
# Combine all index entries across languages
scraper$> make combine
```

```sh
# Import all books and place them in the 'review' section
server$> make import-review
```

## APIs

### Project Gutenberg Scraper

[openzim/gutenberg](https://github.com/openzim/gutenberg)

```sh
scraper$> brew install advancecomp jpegoptim pngquant p7zip gifsicle
scraper$> mkdir -p bin && cd bin
scraper$> mkdir -p bin && cd bin \
          && git clone git@github.com:kiwix/gutenberg.git \
          && cd gutenberg \
          && virtualenv gut-env \
          && ./gut-env/bin/pip install -r requirements.pip
scraper$> ./gutenberg2zim \
    -l en,es \
    -f epub \
    -c 1 \
    --title-search
```

## APIs

### Project Gutenberg API

```sh
curl 'https://gutendex.com/books/?author_year_end=1900&languages=es&formats=application/epub+zip&copyright=false' \
 | jq -r \
 > index/index.json

# curl 'https://gutendex.com/books/?search=Unamuno%20Niebla' \
curl 'https://gutendex.com/books/?search=the%20odyssey' \
    | jq -r \
    > index/index.json

curl 'https://gutendex.com/books/28281/'
```

```json
// group=public/group_id=demo/document_id=public:demo:the_odyssey/index.json
[
  {
    "id": "public:demo:the_odyssey",
    "title": "The Odyssey",
    "lang": "en-us",
    "author": "Homer",
    "url": "https://www.gutenberg.org/ebooks/1727.epub3.images",
    "format": "application/epub+zip",
    "group": "public",
    "group_id": "demo"
  },
  {
    "id": "public:demo:the_odyssey",
    "title": "La Odisea",
    "lang": "es-es",
    "author": "Homer",
    "url": "https://www.gutenberg.org/ebooks/58221.epub3.images",
    "format": "application/epub+zip",
    "group": "public",
    "group_id": "demo"
  },
  {
    "id": "public:demo:the_odyssey",
    "title": "L'Odyssée",
    "lang": "fr-fr",
    "author": "Homer",
    "url": "https://www.gutenberg.org/ebooks/52927.epub3.images",
    "format": "application/epub+zip",
    "group": "public",
    "group_id": "demo"
  }
]
```

## Others

https://gutendex.com/

https://www.reddit.com/r/languagelearning/comments/g9y5r5/public_domain_books_in_various_language/

https://es.wikisource.org/wiki/Autor:Mary_Shelley

https://www.gutenberg.org/ebooks/67092

https://www.elejandria.com/libro/descargar/don-quijote-de-la-mancha/cervantes-miguel/77/1135

https://www.ebooksread.com/dl2.shtml?id=14636&ext=epub_gut&f=gut14636

https://onlinebooks.library.upenn.edu/webbin/book/search?author=&amode=words&title=Do%C3%B1a+Perfecta&tmode=words&c=x

https://archive.org/advancedsearch.php?q=collection%3A%22texts%22

```md
year:[1000 TO 1900] AND language:Spanish AND licenseurl:["http://creativecommons.org/a" TO "http://creativecommons.org/z"]
```

```
curl 'https://archive.org/advancedsearch.php?q=date%3A%5B1000+TO+1900%5D+AND+language%3ASpanish&fl%5B%5D=creator&fl%5B%5D=date&fl%5B%5D=external-identifier&fl%5B%5D=format&fl%5B%5D=identifier&fl%5B%5D=language&fl%5B%5D=licenseurl&fl%5B%5D=mediatype&fl%5B%5D=name&fl%5B%5D=rights&fl%5B%5D=source&fl%5B%5D=subject&fl%5B%5D=title&fl%5B%5D=year&sort%5B%5D=downloads+desc&sort%5B%5D=&sort%5B%5D=&rows=19&page=1&output=json'
```

https://en.wikibooks.org/wiki/Main_Page

https://pypi.org/project/Gutenberg/

https://opendata.stackexchange.com/questions/1457/a-dataset-for-google-books

https://bluesyemre.com/2019/01/06/25-sites-with-free-public-domain-books-to-download-freeebooks/

https://www.europeana.eu/en/collections/topic/6-book?page=1&qf=TYPE%3A%22TEXT%22&qf=LANGUAGE%3A%22es%22&reusability=open
