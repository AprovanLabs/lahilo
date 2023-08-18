# Lahilo / Scraper

## Scrapers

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
