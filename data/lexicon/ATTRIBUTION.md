# Dictionary attribution

The files in this directory were compiled by `scripts/build_lexicon.py` from the sources below. Entries were filtered, shortened, merged, and supplemented with the curated glossary in `content/`. Spanish–French entries were derived by pivoting through English.

- **Translations:** Wiktionary contributors, via the dictionary extracts by Matthias Buchmeier (https://en.wiktionary.org/wiki/User:Matthias_Buchmeier). Licensed under Creative Commons Attribution-ShareAlike 3.0 (https://creativecommons.org/licenses/by-sa/3.0/) and the GNU Free Documentation License.
- **Word frequencies:** FrequencyWords by Hermit Dave (https://github.com/hermitdave/FrequencyWords), content licensed under CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/).
- **Inflected forms:** Lemmatization Lists by Michal Měchura (https://github.com/michmech/lemmatization-lists), licensed under the Open Database License (https://opendatacommons.org/licenses/odbl/1-0/).

The compiled dictionary data in this directory is made available under the same share-alike terms as its sources.

## Rebuilding

Put the source files in one directory with the names listed at the top of `scripts/build_lexicon.py`, then run:

```sh
python3 scripts/build_lexicon.py SRC content/core-glossary.txt content/sense-overrides.txt data/lexicon content/stories content/classics
```
