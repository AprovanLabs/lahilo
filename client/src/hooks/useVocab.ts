import { useCallback, useEffect, useState } from 'react'
import { API_URL } from '../constants'
import { Definition, Word } from './useDoc'

export type Vocab = {
  word: Word
  lang: string
  definitions?: Definition[]
}

const useVocab = ({
  fromLang,
  toLang,
}: {
  fromLang: string
  toLang: string
}) => {
  const [vocab, setVocab] = useState<Vocab | undefined>()
  const [isLoading, setLoading] = useState(false)
  const [vocabList, setVocabList] = useState<Vocab[]>([])

  const add = useCallback(
    (v: Vocab | undefined) => {
      if (!v) return

      setVocabList((list) => {
        if (list.find(({ word }) => word === v.word))
          return list
        return [...list, v]
      })
    },
    [setVocabList],
  )

  const remove = useCallback(
    (v: Vocab | undefined) => {
      if (!v) return

      setVocabList((list) =>
        list.filter(({ word }) => word !== v.word),
      )
    },
    [setVocabList],
  )

  useEffect(() => {
    console.log('vocab', vocabList)
  }, [vocabList])

  const define = useCallback(
    (word: Word) => {
      const query = async () => {
        setLoading(true)
        const response = await fetch(
          `${API_URL}/definition/${word.clean}?fromLang=${fromLang}&toLang=${toLang}`,
        )
        setLoading(false)

        const definitions =
          (await response.json()) as Definition[]

        setVocab({
          word,
          lang: fromLang,
          definitions,
        })
      }

      if (!word) return

      query().catch(() => {
        setLoading(false)
        setVocab(undefined)
      })
    },
    [fromLang, toLang],
  )

  return {
    add,
    remove,
    define,
    vocabList,
    setVocab,
    vocab,
    isLoading,
  }
}

export default useVocab
