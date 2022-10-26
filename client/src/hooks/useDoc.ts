import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react'
import { API_URL } from '../constants'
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

const NUM_CHARACTERS_PER_PAGE = 500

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

        return [
          num + indexEntry.numCharacters,
          pageNum +
            Math.ceil(
              indexEntry.numCharacters /
                numCharactersPerPage,
            ),
        ]
      },
      [1, 1],
    )

  return nextPageNum - 1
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
  docId,
  fromLang,
  toLang,
  numCharactersPerPage = NUM_CHARACTERS_PER_PAGE,
}: {
  docId: string
  fromLang: string
  toLang: string
  numCharactersPerPage?: number
}) => {
  const [doc, setDoc] = useState<Document | undefined>()
  const [isDocLoading, setIsDocLoading] = useState(false)

  const [pageNum, setPageNum] = useState(1)

  const [chapter, setChapter] = useState<
    Chapter | undefined
  >()
  const [translatedChapter, setTranslatedChapter] =
    useState<Chapter | undefined>()
  const [chapterNum, setChapterNum] = useState(1)
  const [isChapterLoading, setIsChapterLoading] =
    useState(false)

  useMemo(() => {
    const query = async () => {
      setIsDocLoading(true)
      const response = await fetch(
        `${API_URL}/docs/${docId}/overview?lang=${fromLang}`,
      )
      setIsDocLoading(false)

      const doc = await response.json()

      setDoc(doc)
    }

    return query().catch(() => setIsDocLoading(false))
  }, [docId, fromLang])

  const chapterPageNumStart = useMemo(() => {
    if (!doc) return 1

    return calculateChapterPageNumStart(
      doc,
      chapterNum,
      numCharactersPerPage,
    )
  }, [doc, chapterNum, numCharactersPerPage])

  const chapterNumPages = useMemo(() => {
    if (!doc) return 1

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
    if (!docId || isDocLoading) return

    const query = async () => {
      setIsChapterLoading(true)
      const response = await fetch(
        `${API_URL}/docs/${docId}/chapters/${chapterNum}?fromLang=${fromLang}&toLang=${toLang}`,
      )
      setIsChapterLoading(false)

      const {
        original: chapterBody,
        translated: translatedChapterBody,
      } = await response.json()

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
  }, [fromLang, toLang, docId, chapterNum, isDocLoading])

  const onPageNumChange = useCallback(
    (delta: number) => {
      debugger

      if (!chapter || !doc) return

      const newPageNum = pageNum + delta

      if (newPageNum <= 0) return

      setPageNum(newPageNum)
    },
    [chapter, doc, pageNum],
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

  const handleCharacterNum = useCallback(
    (characterNum: number) => {
      setPageNum(calculatePageNum(characterNum))
    },
    [],
  )

  return {
    doc,
    pageNum,
    onPageNumChange,
    setCharacterNum: handleCharacterNum,
    words,
    translation,
    isLoading: isChapterLoading || isDocLoading,
  }
}

export default useDoc
