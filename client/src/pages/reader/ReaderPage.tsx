import React, {
  useCallback,
  useEffect,
  useState,
} from 'react'
import useSwipe from '../../hooks/useSwipe'
import useDoc, { Word } from '../../hooks/useDoc'
import useVocab, {
  Vocab,
  defineWord,
} from '../../hooks/useVocab'
import useSession, { Session } from '../../hooks/useSession'
import SimpleLayout from '../../layouts/SimpleLayout'
import VocabSheet from '../../components/VocabSheet'
import VocabTooltip from '../../components/VocabTooltip'
import Page from '../../components/Page'
import useAuth from 'src/hooks/useAuth'
import { LanguageCode } from 'src/models/language'
import Spinner from 'src/components/Spinner'

const PageTurner: React.FC<
  JSX.IntrinsicElements['button']
> = ({ children, ...props }) => (
  <button type="submit" {...props}>
    <span className="select-none text-3xl text-black">
      {children}
    </span>
  </button>
)

const Reader = ({
  session,
  save,
}: {
  session: Session
  save: (s: Partial<Session>) => void
}) => {
  const [lang, setLang] = useState(session.fromLang)
  const isTranslation = lang !== session.fromLang

  useEffect(() => {
    if (!session.fromLang) return
    setLang(session.fromLang)
  }, [session.fromLang])

  const [vocabEl, setVocabEl] = useState<
    HTMLElement | undefined
  >()
  const [isVocabSheetVisible, setIsVocabSheetVisible] =
    useState(false)

  const {
    doc,
    pageNum,
    onPageNumChange,
    words,
    translation,
    isLoading: isDocLoading,
    characterNum,
  } = useDoc({
    documentId: session.documentId,
    characterNum: session.characterNum,
    fromLang: session.fromLang,
    toLang: session.toLang,
  })

  const setVocab = useCallback(
    (
      cb: (v: Vocab[] | undefined) => Vocab[] | undefined,
    ) => {
      const updatedVocab = cb(session?.vocab)
      save({ vocab: updatedVocab })
    },
    [save, session?.vocab],
  )

  const {
    add: handleAddVocab,
    remove: handleRemoveVocab,
    define: handleDefineVocab,
    vocabWord,
    setVocabWord,
    vocab,
    isLoading: isVocabLoading,
  } = useVocab({
    ...session,
    setVocab,
  })

  const direction = useSwipe()

  const closeVocab = useCallback(() => {
    setVocabWord(undefined)
    setVocabEl(undefined)
  }, [setVocabWord])

  const handleDefine = useCallback(
    (event: any, word: Word) => {
      setVocabEl(event.target)
      handleDefineVocab(word)
    },
    [handleDefineVocab],
  )

  const handleFlip = useCallback(() => {
    if (lang === session.fromLang) {
      setLang(session.toLang)
      return
    }
    setLang(session.fromLang)
  }, [setLang, lang, session.fromLang, session.toLang])

  const handleReview = useCallback(() => {}, [])

  const handlePageNumChange = useCallback(
    (delta: number) => {
      const characterNum = onPageNumChange(delta)

      if (
        characterNum === null ||
        characterNum === undefined
      )
        return
      save({ characterNum })
    },
    [onPageNumChange, save],
  )

  const handleVocabCheck = useCallback(
    (event: any, word: Word, vocab?: Vocab[]) => {
      console.log('vocab', word, vocab)
      setVocabEl(event.target)
      handleDefineVocab(word)
    },
    [handleDefineVocab],
  )

  // Turn page on swipe
  useEffect(() => {
    if (
      direction &&
      Math.abs(direction) > 80 &&
      !isTranslation
    ) {
      handlePageNumChange(Math.sign(direction))
    }
  }, [
    direction,
    handlePageNumChange,
    isTranslation,
    pageNum,
    save,
  ])

  return (
    <>
      <div className="display-none sm:display-block absolute left-1/4 top-1/2 -ml-8 transition ease-in-out hover:-translate-x-2 sm:z-50 lg:left-[25%] lg:top-[calc(50%-3rem)] lg:cursor-pointer lg:p-12">
        <PageTurner
          onClick={() =>
            !isTranslation && onPageNumChange(-1)
          }
        >
          ←
        </PageTurner>
      </div>

      <div className="display-none sm:display-block absolute right-1/4 top-1/2 -mr-8 transition ease-in-out hover:translate-x-2 sm:z-50 lg:right-[25%] lg:top-[calc(50%-3rem)] lg:cursor-pointer lg:p-12">
        <PageTurner
          onClick={() =>
            !isTranslation && onPageNumChange(1)
          }
        >
          →
        </PageTurner>
      </div>

      <main className="relative max-h-full w-full max-w-full flex-grow overflow-hidden rounded-xl sm:max-h-[45rem] sm:max-w-sm">
        <Page
          lang={lang}
          isLoading={isDocLoading}
          document={doc}
          words={words}
          vocab={vocab}
          translation={translation}
          numVocab={vocab?.length ?? 0}
          fromLang={session.fromLang}
          toLang={session.toLang}
          pageNum={pageNum}
          characterNum={characterNum}
          onPageNumChange={onPageNumChange}
          onWordClick={handleDefine}
          onVocabCheck={handleVocabCheck}
          onFlip={handleFlip}
          onReview={() => handleReview()}
          onVocab={() => setIsVocabSheetVisible(true)}
        />
      </main>

      {/* Tooltip */}
      <VocabTooltip
        track={vocabEl}
        vocab={vocabWord}
        isLoading={isVocabLoading}
        onClose={() => closeVocab()}
        onAdd={() =>
          handleAddVocab(
            vocabWord &&
              (characterNum ? true : undefined) &&
              ({
                ...vocabWord,
                characterNum,
              } as Vocab),
          )
        }
      />

      {vocab && (
        <VocabSheet
          visible={isVocabSheetVisible}
          vocab={vocab}
          onClose={() => setIsVocabSheetVisible(false)}
          onRemove={handleRemoveVocab}
        />
      )}
    </>
  )
}

const DemoReader = () => {
  const { searchParamSession } = useSession()

  const [demoSession, setDemoSession] = useState<Session>({
    documentId: 'public:demo:don_quixote_volume1',
    characterNum: 1,
    fromLang: LanguageCode.SpanishSpain,
    toLang: LanguageCode.EnglishUs,
  })

  const demoSave = useCallback((s: Partial<Session>) => {
    setDemoSession((ds) => ({ ...ds, ...s }))
  }, [])

  useEffect(() => {
    if (!searchParamSession) return
    demoSave(searchParamSession)
  }, [searchParamSession, demoSave])

  return <Reader session={demoSession} save={demoSave} />
}

const ReaderPage = () => {
  const { isLoggedIn } = useAuth()
  const { session, save } = useSession()

  // Warm up definitions Lambda
  useEffect(() => {
    if (!session?.fromLang || !session?.toLang) return

    defineWord({
      fromLang: session?.fromLang,
      toLang: session?.toLang,
      word: {
        token: 'lahilo',
        clean: 'lahilo',
      },
    })
  }, [session?.fromLang, session?.toLang])

  return (
    <SimpleLayout>
      {!session && !isLoggedIn && <DemoReader />}
      {session && <Reader session={session} save={save} />}
      {!session && isLoggedIn && (
        <div className="mx-auto w-full">
          <Spinner />
        </div>
      )}
    </SimpleLayout>
  )
}

export default ReaderPage
