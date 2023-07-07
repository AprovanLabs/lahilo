import { useCallback, useEffect, useMemo, useState } from 'react'
import { DOC_ID } from '../constants'
import { Vocab } from './useVocab'
import { useSearchParams } from 'react-router-dom'
import { LanguageCode } from 'src/models/language'

export type Session = {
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

const LOCAL_STORAGE_SESSION_KEY = 'lahilo-session'

const useSession = () => {
  const [searchParams] = useSearchParams()

  const searchParamSession: Partial<Session> = useMemo(() => {
    const routeFromLang = searchParams.get('fromLang')
    const routeToLang = searchParams.get('toLang')
    const docId = searchParams.get('documentId')

    console.log('searchParams')

    return {
      ...(routeFromLang ? { fromLang: routeFromLang as LanguageCode } : {}),
      ...(routeToLang ? { toLang: routeToLang as LanguageCode } : {}),
      ...(docId ? { documentId: docId } : {}),
    }
  }, [searchParams])

  const [session, setSession] =
    useState<Session | undefined>()

  useEffect(() => {
    debugger;
    console.log('onMount')
    const savedSession = localStorage.getItem(LOCAL_STORAGE_SESSION_KEY)
    let newSession = DEFAULT_SESSION;

    if (savedSession) {
      try {
        // Attempt to load session from storage
        newSession = { ...newSession, ...JSON.parse(savedSession) }
      } catch { }
    }

    setSession(newSession)
  }, [])

  const save = useCallback((s: Partial<Session>) => {
    console.log('save')
    setSession((session) => ({ ...session, ...s } as Session))
  }, [setSession])

  useEffect(() => {
    console.log('effect', session)
    if (!session) return;

    localStorage.setItem(
      LOCAL_STORAGE_SESSION_KEY,
      JSON.stringify(session),
    )
  }, [session])

  useEffect(() => {
    console.log('sessionSave')
    save(searchParamSession)
  }, [searchParamSession, save])

  return { session, save }
}

export default useSession
