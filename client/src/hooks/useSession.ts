import { useCallback, useEffect, useState } from 'react'
import { DOC_ID } from '../constants'
import { Vocab } from './useVocab'

type Session = {
  fromLang: string
  toLang: string
  characterNum: number
  documentId: string
  vocabList?: Vocab[]
}

const DEFAULT_SESSION = {
  documentId: DOC_ID,
  fromLang: 'es-ar',
  toLang: 'en-us',
  vocabList: [],
  characterNum: 1,
}

const LOCAL_STORAGE_KEY = 'lahilo-session'

const useSession = () => {
  const [session, setSession] =
    useState<Session>(DEFAULT_SESSION)

  useEffect(() => {
    const savedSession = localStorage.getItem(
      LOCAL_STORAGE_KEY,
    )

    if (!savedSession) {
      return
    }

    setSession(JSON.parse(savedSession))
  }, [])

  const save = useCallback((s: Session) => {
    localStorage.setItem(
      LOCAL_STORAGE_KEY,
      JSON.stringify(s),
    )
  }, [])

  return { session, save }
}

export default useSession
