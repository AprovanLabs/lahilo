import { useCallback, useState } from 'react'
import { Definition, Word } from './useDoc'
import { get } from '../utils/http'

export type Vocab = {
  word: Word
  lang: string
  characterNum?: number
  definitions?: Definition[]
}

const useVocab = ({
  vocab,
  setVocab,
  fromLang,
  toLang,
}: {
  fromLang: string
  toLang: string
  vocab?: Vocab[]
  setVocab: ((
    callback: (v: Vocab[] | undefined) => Vocab[] | undefined
  ) => void)
}) => {
  const [vocabWord, setVocabWord] = useState<Vocab | undefined>();
  const [isLoading, setLoading] = useState(false);

  const add = useCallback(
    (v: Vocab | undefined) => {
      if (!v) return

      setVocab((list) => {
        if ((list ?? []).find(({ word }) => word?.token === v.word?.token))
          return list
        return [...(list ?? []), v]
      })
    },
    [setVocab],
  )

  const remove = useCallback(
    (v: Vocab | undefined) => {
      if (!v) return

      setVocab((list) =>
        (list ?? []).filter(({ word }) => word !== v.word),
      )
    },
    [setVocab],
  )

  const define = useCallback(
    (word: Word) => {
      const query = async () => {
        setLoading(true)
        const definitions = (await get(
          `definitions/${word.clean}`,
          { params: { '_': '_', fromLang, toLang } }
        )) as Definition[]
        setLoading(false)

        if (!definitions?.length) return

        setVocabWord({
          word,
          lang: fromLang,
          definitions,
        })
      }

      if (!word) return

      query().catch(() => {
        setLoading(false)
        setVocabWord(undefined)
      })
    },
    [fromLang, toLang],
  )

  return {
    add,
    remove,
    define,
    vocab,
    setVocab,
    setVocabWord,
    vocabWord,
    isLoading,
  }
}

export default useVocab
