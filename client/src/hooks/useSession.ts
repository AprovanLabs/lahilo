import { useCallback, useEffect, useMemo, useState } from 'react'
import { DOC_ID } from '../constants'
import { Vocab } from './useVocab'
import { useSearchParams } from 'react-router-dom'
import { LanguageCode } from 'src/models/language'

type Session = {
  fromLang: LanguageCode
  toLang: LanguageCode
  characterNum: number
  documentId: string
  vocabList?: Vocab[]
}

const DEFAULT_SESSION = {
  documentId: DOC_ID,
  fromLang: LanguageCode.SpanishArgentina,
  toLang: LanguageCode.EnglishUs,
  vocabList: [],
  characterNum: 1,
}

const LOCAL_STORAGE_KEY = 'lahilo-session'

const useSession = () => {
  const [searchParams] = useSearchParams()

  const searchParamSession: Partial<Session> = useMemo(() => {
    const routeFromLang = searchParams.get('fromLang')
    const routeToLang = searchParams.get('toLang')
    const docId = searchParams.get('documentId')

    return {
      ...(routeFromLang ? { fromLang: routeFromLang as LanguageCode } : {}),
      ...(routeToLang ? { toLang: routeToLang as LanguageCode } : {}),
      ...(docId ? { documentId: docId } : {}),
    }
  }, [searchParams])

  const [session, setSession] =
    useState<Session>({
      ...DEFAULT_SESSION,
      ...searchParamSession,
    })

  useEffect(() => {
    const savedSession = localStorage.getItem(LOCAL_STORAGE_KEY)

    if (!savedSession) {
      return
    }

    setSession(JSON.parse(savedSession))
  }, [])

  useEffect(() => {
    setSession((prev) => ({
      ...prev,
      ...searchParamSession,
    } as Session))
  }, [searchParamSession])

  const save = useCallback((s: Partial<Session>) => {
    const newSession = { ...session, ...s }
    localStorage.setItem(
      LOCAL_STORAGE_KEY,
      JSON.stringify(newSession),
    )
    setSession(newSession)
  }, [setSession, session])

  return { session, save }
}

export default useSession
