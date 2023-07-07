import React, {
  useCallback,
  useEffect,
  useState,
} from 'react'
import useSwipe from '../../hooks/useSwipe'
import useDoc, { Word } from '../../hooks/useDoc'
import useVocab from '../../hooks/useVocab'
import useSession, { Session } from '../../hooks/useSession'
import SimpleLayout from '../../layouts/SimpleLayout'
import VocabSheet from '../../components/VocabSheet'
import VocabTooltip from '../../components/VocabTooltip'
import Page from '../../components/Page'

const PageTurner: React.FC<
  JSX.IntrinsicElements['button']
> = ({ children, ...props }) => (
  <button type="submit" {...props}>
    <span className="select-none text-3xl text-white">
      {children}
    </span>
  </button>
)

const Reader: React.FC<{
  session: Session
  save: (s: Partial<Session>) => void
}> = ({ session, save }) => {
  const fromLang = session.fromLang
  const toLang = session.toLang
  const [lang, setLang] = useState(fromLang)

  const isTranslation = lang !== fromLang

  const [vocabEl, setVocabEl] = useState<
    HTMLElement | undefined
  >()
  const [isVocabSheetVisible, setIsVocabSheetVisible] =
    useState(false)

  const {
    doc,
    pageNum,
    onPageNumChange,
    setCharacterNum,
    words,
    translation,
    isLoading: isDocLoading,
  } = useDoc({
    documentId: session.documentId,
    characterNum: session.characterNum,
    fromLang,
    toLang,
  })

  const {
    add: handleAddVocab,
    remove: handleRemoveVocab,
    define: handleDefineVocab,
    vocab,
    setVocab,
    vocabList,
    setVocabList,
    isLoading: isVocabLoading,
  } = useVocab({ fromLang, toLang })

  useEffect(() => {
    if (!session) return

    setCharacterNum(session.characterNum)
    setVocabList(session.vocabList || [])
  }, [setCharacterNum, session, setVocabList])

  const direction = useSwipe()

  const closeVocab = useCallback(() => {
    setVocab(undefined)
    setVocabEl(undefined)
  }, [setVocab])

  const handleDefine = useCallback(
    (event: any, word: Word) => {
      setVocabEl(event.target)
      handleDefineVocab(word)
    },
    [handleDefineVocab],
  )

  const handleFlip = useCallback(() => {
    if (lang === fromLang) {
      setLang(toLang)
      return
    }
    setLang(fromLang)
  }, [setLang, lang, fromLang, toLang])

  const handleReview = useCallback(() => {}, [])

  // Turn page on swipe
  useEffect(() => {
    if (
      direction &&
      Math.abs(direction) > 120 &&
      !isTranslation
    ) {
      onPageNumChange(Math.sign(direction))
    }
  }, [direction, onPageNumChange, isTranslation])

  // Save session on changes
  useEffect(() => {
    debugger
    if (!doc) return

    console.log('session')

    save({
      characterNum,
      vocabList,
    })
  }, [doc, characterNum, vocabList, save])

  return (
    <>
      <div className="display-none md:display-block absolute left-1/4 top-1/2 -ml-8 transition ease-in-out hover:-translate-x-2 lg:left-[25%] lg:top-[calc(50%-3rem)] lg:cursor-pointer lg:p-12">
        <PageTurner
          onClick={() =>
            !isTranslation && onPageNumChange(-1)
          }
        >
          ←
        </PageTurner>
      </div>

      <div className="display-none md:display-block absolute right-1/4 top-1/2 -mr-8 transition ease-in-out hover:translate-x-2 lg:right-[25%] lg:top-[calc(50%-3rem)] lg:cursor-pointer lg:p-12">
        <PageTurner
          onClick={() =>
            !isTranslation && onPageNumChange(1)
          }
        >
          →
        </PageTurner>
      </div>

      <main className="relative max-h-full w-full max-w-full flex-grow overflow-hidden rounded-xl md:max-h-[45rem] md:max-w-sm">
        <Page
          lang={lang}
          isLoading={isDocLoading}
          document={doc}
          words={words}
          translation={translation}
          numVocab={vocabList.length}
          fromLang={fromLang}
          toLang={toLang}
          pageNum={pageNum}
          onPageNumChange={onPageNumChange}
          onWordClick={handleDefine}
          onFlip={handleFlip}
          onReview={() => handleReview()}
          onVocab={() => setIsVocabSheetVisible(true)}
        />
      </main>

      {/* Tooltip */}
      <VocabTooltip
        track={vocabEl}
        vocab={vocab}
        isLoading={isVocabLoading}
        onClose={() => closeVocab()}
        onAdd={() => handleAddVocab(vocab)}
      />

      <VocabSheet
        visible={isVocabSheetVisible}
        vocabList={vocabList}
        onClose={() => setIsVocabSheetVisible(false)}
        onRemove={handleRemoveVocab}
      />
    </>
  )
}

const ReaderPage = () => {
  const { session, save } = useSession()

  console.log('session', session)

  return (
    <SimpleLayout>
      {session && <Reader session={session} save={save} />}
    </SimpleLayout>
  )
}

export default ReaderPage
