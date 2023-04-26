import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react'
import { API_URL } from '../constants'
import { get } from '../utils/http'
import { clean } from '../utils/string'

export type Word = {
  token: string
  clean: string
}

export type Definition = {
  definition: string
  ie: string
  lemma: string
  more: string
  partOfSpeech: string
  word: string
  words: string[]
}

type DocumentIndexEntry = {
  chapterNum: number
  numCharacters: number
  title?: string
}

export type Document = {
  id: string
  title: string
  numChapters: number
  index: DocumentIndexEntry[]
}

type Chapter = {
  body: string
  numPages?: number
}

const NUM_CHARACTERS_PER_PAGE = 425

const calculateCharacterNum = (
  doc: Document,
  pageNum: number,
  numCharactersPerPage: number,
): number => {
  if (!doc?.index?.length) return 1

  const [characterNum]: [number, number] = doc.index.reduce(
    ([charNum, num], indexEntry) => {
      if (num >= pageNum) return [charNum, num]

      const numPages = Math.ceil(
        indexEntry.numCharacters / numCharactersPerPage,
      )

      const numPagesForCharacters = Math.min(
        numPages,
        pageNum - num,
      )

      return [
        charNum +
        Math.min(
          numPagesForCharacters * numCharactersPerPage,
          indexEntry.numCharacters,
        ),
        num + numPagesForCharacters,
      ]
    },
    [1, 1],
  )

  return characterNum
}

const calculatePageNum = (
  doc: Document,
  characterNum: number,
  numCharactersPerPage: number,
): number => {
  if (!doc?.index?.length) return 1

  const [, nextPageNum]: [number, number] =
    doc.index.reduce(
      ([num, pageNum], indexEntry) => {
        if (num > characterNum) return [num, pageNum]

        const numCharactersForPages = Math.min(
          indexEntry.numCharacters,
          characterNum - num,
        )

        return [
          num + numCharactersForPages,
          pageNum +
          Math.ceil(
            numCharactersForPages / numCharactersPerPage,
          ),
        ]
      },
      [1, 1],
    )

  return nextPageNum
}

const calculateChapterNum = (
  doc: Document,
  pageNum: number,
  numCharactersPerPage: number,
): number => {
  if (!doc?.index?.length) return 1

  const [, nextChapterNum]: [number, number] =
    doc.index.reduce(
      ([num, chapterNum], indexEntry) => {
        if (num > pageNum) return [num, chapterNum]

        return [
          num +
          Math.ceil(
            indexEntry.numCharacters /
            numCharactersPerPage,
          ),
          chapterNum + 1,
        ]
      },
      [1, 1],
    )

  return nextChapterNum - 1
}

const calculateChapterPageNumStart = (
  doc: Document,
  chapterNum: number,
  numCharactersPerPage: number,
): number => {
  if (!doc?.index?.length) return 0

  const numPagesInPriorChapters: number = doc.index.reduce(
    (num, indexEntry) => {
      if (+indexEntry.chapterNum >= chapterNum) return num

      return (
        num +
        Math.ceil(
          indexEntry.numCharacters / numCharactersPerPage,
        )
      )
    },
    0,
  )

  return numPagesInPriorChapters + 1
}

const useDoc = ({
  documentId,
  fromLang,
  toLang,
  numCharactersPerPage = NUM_CHARACTERS_PER_PAGE,
}: {
  documentId: string
  fromLang: string
  toLang: string
  numCharactersPerPage?: number
}) => {
  const [doc, setDoc] = useState<Document | undefined>()
  const [isDocLoading, setIsDocLoading] = useState(true)
  const [isServiceLoading, setIsServiceLoading] = useState(true);

  const [pageNum, setPageNum] = useState(1)

  const [chapter, setChapter] = useState<
    Chapter | undefined
  >()
  const [translatedChapter, setTranslatedChapter] =
    useState<Chapter | undefined>()
  const [chapterNum, setChapterNum] = useState(1)
  const [isChapterLoading, setIsChapterLoading] =
    useState(false)

  useEffect(() => {
    const query = async () => {
      setIsServiceLoading(true)
      const health = await get(
        `${API_URL}/healthz`,
      )
      console.log('health', health)
    }

    // Attempt 3 times. Cold-start may be over 30 seconds
    query()
      .catch(
        () => query().catch(() => query().catch(() => setIsServiceLoading(false)))).then(() => {
          setIsServiceLoading(false);
        }).catch(() => {
          setIsChapterLoading(false);
        })
  }, []);

  useEffect(() => {
    if (isServiceLoading) return;

    const query = async () => {
      setIsDocLoading(true)
      const doc = await get(
        `${API_URL}/docs/${documentId}/overview?fromLang=${fromLang}&toLang=${toLang}`,
      )
      setIsDocLoading(false)

      if (!doc) return

      setDoc(doc)
    }

    query().catch(() => setIsDocLoading(false))
  }, [documentId, fromLang, toLang, isServiceLoading])

  const chapterPageNumStart = useMemo(() => {
    if (!doc) return 1

    return calculateChapterPageNumStart(
      doc,
      chapterNum,
      numCharactersPerPage,
    )
  }, [doc, chapterNum, numCharactersPerPage])

  const chapterNumPages = useMemo(() => {
    if (!doc?.index?.length) return 1

    const chapterIndexEntry = doc.index.find(
      ({ chapterNum: cn }) => cn === chapterNum,
    )

    if (!chapterIndexEntry) return 1

    return Math.ceil(
      chapterIndexEntry.numCharacters /
      numCharactersPerPage,
    )
  }, [chapterNum, doc, numCharactersPerPage])

  useMemo(() => {
    if (!documentId || isDocLoading) return

    const query = async () => {
      setIsChapterLoading(true)
      const {
        original: chapterBody,
        translated: translatedChapterBody,
      } = await get(
        `${API_URL}/docs/${documentId}/chapters/${chapterNum}?fromLang=${fromLang}&toLang=${toLang}`,
      )
      setIsChapterLoading(false)

      const numPages = Math.ceil(
        chapterBody.length / NUM_CHARACTERS_PER_PAGE,
      )

      setChapter({
        body: chapterBody,
        numPages,
      })
      setTranslatedChapter({ body: translatedChapterBody })
    }

    query().catch(() => setIsChapterLoading(false))
  }, [fromLang, toLang, documentId, chapterNum, isDocLoading])

  const maxNumPages = useMemo(() => {
    if (!doc?.index?.length) return 1
    return doc.index.reduce(
      (np, indexEntry) =>
        np +
        Math.ceil(
          indexEntry.numCharacters / numCharactersPerPage,
        ),
      0,
    )
  }, [doc, numCharactersPerPage])

  const handleSetPageNum = useCallback(
    (newPageNum: number) => {
      if (newPageNum <= 0) return

      if (newPageNum > maxNumPages) {
        setPageNum(maxNumPages)
        return
      }

      setPageNum(newPageNum)
    },
    [maxNumPages],
  )

  const onPageNumChange = useCallback(
    (delta: number) => {
      if (!chapter || !doc) return

      const newPageNum = pageNum + delta
      handleSetPageNum(newPageNum)
    },
    [chapter, doc, pageNum, handleSetPageNum],
  )

  useEffect(() => {
    // Can use existing chapter
    if (
      !doc ||
      (pageNum >= chapterPageNumStart &&
        pageNum < chapterPageNumStart + chapterNumPages)
    ) {
      return
    }

    const newChapterNum = calculateChapterNum(
      doc,
      pageNum,
      numCharactersPerPage,
    )

    if (newChapterNum <= 0) return

    setChapterNum(newChapterNum)
  }, [
    chapterNum,
    chapterNumPages,
    chapterPageNumStart,
    doc,
    numCharactersPerPage,
    pageNum,
  ])

  const pageBody = useMemo(() => {
    if (!chapter) return

    const numCharactersStart =
      numCharactersPerPage * (pageNum - chapterPageNumStart)

    return chapter.body.slice(
      numCharactersStart,
      numCharactersStart + numCharactersPerPage,
    )
  }, [
    chapter,
    chapterPageNumStart,
    numCharactersPerPage,
    pageNum,
  ])

  const words: Word[] | undefined = useMemo(() => {
    if (!pageBody) return

    return pageBody
      .split(' ')
      .map((s) => s.trim())
      .filter((s) => s)
      .map((s) => ({ token: s, clean: clean(s) }))
  }, [pageBody])

  const translation: string | undefined = useMemo(() => {
    if (!translatedChapter) return

    return translatedChapter.body
  }, [translatedChapter])

  const characterNum = useMemo(() => {
    debugger
    if (!doc) return 1

    return calculateCharacterNum(
      doc,
      pageNum,
      numCharactersPerPage,
    )
  }, [doc, numCharactersPerPage, pageNum])

  const handleCharacterNum = useCallback(
    (characterNum: number) => {
      if (!doc) return

      handleSetPageNum(
        calculatePageNum(
          doc,
          characterNum,
          numCharactersPerPage,
        ),
      )
    },
    [doc, handleSetPageNum, numCharactersPerPage],
  )

  return {
    doc,
    pageNum,
    onPageNumChange,
    characterNum,
    setCharacterNum: handleCharacterNum,
    words,
    translation,
    isLoading: isChapterLoading || isDocLoading,
  }
}

export default useDoc
