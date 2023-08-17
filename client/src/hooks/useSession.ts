import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react'
import { DOC_ID } from '../constants'
import { Vocab } from './useVocab'
import { useSearchParams } from 'react-router-dom'
import { LanguageCode } from 'src/models/language'
import {
  useMutation,
  useQuery,
} from '@tanstack/react-query'
import { get, put } from 'src/utils/http'
import useAuth from './useAuth'

export type Session = {
  fromLang: LanguageCode
  toLang: LanguageCode
  characterNum: number
  documentId: string
  vocab?: Vocab[]
}

const DEFAULT_SESSION = {
  documentId: DOC_ID,
  fromLang: LanguageCode.SpanishArgentina,
  toLang: LanguageCode.EnglishUs,
  vocab: [],
  characterNum: 1,
}

const LOCAL_STORAGE_SESSION_KEY = 'lahilo-session'

const useSession = () => {
  const { isLoggedIn } = useAuth()
  const isDemo = !isLoggedIn

  const [searchParams] = useSearchParams()

  const searchParamSession: Partial<Session> =
    useMemo(() => {
      const routeFromLang = searchParams.get('fromLang')
      const routeToLang = searchParams.get('toLang')
      const docId = searchParams.get('documentId')

      console.log('searchParams')

      return {
        ...(routeFromLang
          ? { fromLang: routeFromLang as LanguageCode }
          : {}),
        ...(routeToLang
          ? { toLang: routeToLang as LanguageCode }
          : {}),
        ...(docId ? { documentId: docId } : {}),
      }
    }, [searchParams])

  const [session, setSession] = useState<
    Session | undefined
  >()

  const {
    data: savedDocumentSession,
    isLoading: isSavedDocumentSessionloading,
  } = useQuery<Session>(
    [
      'session',
      searchParamSession?.documentId,
      searchParamSession?.fromLang,
      searchParamSession?.toLang,
    ],
    () =>
      get(
        `users/sessions/documents/${searchParamSession?.documentId}`,
        {
          params: {
            fromLang: searchParamSession?.fromLang,
            toLang: searchParamSession?.toLang,
          },
        },
      ),
    {
      enabled:
        !isDemo &&
        !!searchParamSession?.documentId &&
        !!searchParamSession?.fromLang &&
        !!searchParamSession?.toLang,
    },
  )
  console.log(
    'enabled',
    isDemo,
    searchParamSession,
    !isDemo &&
    !!searchParamSession?.documentId &&
    !!searchParamSession?.fromLang &&
    !!searchParamSession?.toLang,
  )
  const { mutate: updateSession } = useMutation(
    [],
    (s: Session) =>
      put(
        `users/sessions/documents/${s?.documentId}`,
        {
          ...session,
          vocab:
            (session?.vocab ?? []).filter((x) => !x).map(
              ({ word, characterNum }) => [
                word.token,
                word.clean,
                characterNum,
              ],
            ),
        },
        {
          params: {
            fromLang: s?.fromLang,
            toLang: s?.toLang,
          },
        },
      ),
  )

  const {
    data: latestSession,
    isLoading: isLatestSessionLoading,
  } = useQuery<Session>(['session', 'latest'], () =>
    get(`users/sessions/latest`, {
      params: {
        fromLang: searchParamSession?.fromLang,
        toLang: searchParamSession?.toLang,
      },
    }),
  )

  useEffect(() => {
    const savedSession = localStorage.getItem(
      LOCAL_STORAGE_SESSION_KEY,
    )
    let newSession = DEFAULT_SESSION

    if (savedSession) {
      try {
        // Attempt to load session from storage
        newSession = {
          ...newSession,
          ...JSON.parse(savedSession),
        }
      } catch { }
    }

    setSession(newSession)
  }, [])

  const save = useCallback(
    (s: Partial<Session>) => {
      setSession(
        (session) => ({ ...session, ...s } as Session),
      )
    },
    [setSession],
  )

  useEffect(() => {
    if (
      isLatestSessionLoading ||
      isSavedDocumentSessionloading ||
      !session ||
      isDemo
    )
      return

    localStorage.setItem(
      LOCAL_STORAGE_SESSION_KEY,
      JSON.stringify(session),
    )

    if (
      !session ||
      !session?.documentId ||
      !session?.fromLang ||
      !session?.toLang
    )
      return

    console.log('updateSession', session)
    updateSession(session)
  }, [
    session,
    isDemo,
    updateSession,
    isLatestSessionLoading,
    isSavedDocumentSessionloading,
  ])

  useEffect(() => {
    if (!isDemo) return

    console.log('sessionSave')
    save(searchParamSession)
  }, [searchParamSession, isDemo, save])

  useEffect(() => {
    if (
      isDemo ||
      isLatestSessionLoading ||
      !latestSession ||
      latestSession?.documentId !==
      searchParamSession?.documentId
    )
      return

    setSession(latestSession)
  }, [
    isDemo,
    isLatestSessionLoading,
    latestSession,
    searchParamSession?.documentId,
  ])

  useEffect(() => {
    if (
      isDemo ||
      isSavedDocumentSessionloading ||
      !savedDocumentSession ||
      savedDocumentSession?.documentId !==
      searchParamSession?.documentId
    )
      return

    setSession(savedDocumentSession)
  }, [
    isDemo,
    isSavedDocumentSessionloading,
    savedDocumentSession,
    searchParamSession?.documentId,
  ])

  return {
    latestSession,
    session: session ?? DEFAULT_SESSION,
    save,
  }
}

export default useSession
