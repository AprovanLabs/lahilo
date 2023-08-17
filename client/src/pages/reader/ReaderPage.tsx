import React, {
  useCallback,
  useEffect,
  useState,
} from 'react'
import useSwipe from '../../hooks/useSwipe'
import useDoc, { Word } from '../../hooks/useDoc'
import useVocab, { Vocab } from '../../hooks/useVocab'
import useSession from '../../hooks/useSession'
import SimpleLayout from '../../layouts/SimpleLayout'
import VocabSheet from '../../components/VocabSheet'
import VocabTooltip from '../../components/VocabTooltip'
import Page from '../../components/Page'

const PageTurner: React.FC<
  JSX.IntrinsicElements['button']
> = ({ children, ...props }) => (
  <button type="submit" {...props}>
    <span className="select-none text-3xl text-black">
      {children}
    </span>
  </button>
)

const Reader = () => {
  const { session, save } = useSession()

  const [lang, setLang] = useState(session.fromLang)
  const isTranslation = lang !== session.fromLang

  console.log('lang', lang, session.fromLang, isTranslation)

  useEffect(() => {
    if (!session?.fromLang) return
    setLang(session.fromLang)
  }, [session?.fromLang])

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
    getCharacterNum,
  } = useDoc({
    documentId: session.documentId,
    characterNum: session.characterNum,
    fromLang: session.fromLang,
    toLang: session.toLang,
  })

  const {
    add: handleAddVocab,
    remove: handleRemoveVocab,
    define: handleDefineVocab,
    vocabWord,
    setVocabWord,
    vocab,
    isLoading: isVocabLoading,
  } = useVocab(session)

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

  // Turn page on swipe
  useEffect(() => {
    if (
      direction &&
      Math.abs(direction) > 120 &&
      !isTranslation
    ) {
      onPageNumChange(Math.sign(direction))

      if (pageNum === null || pageNum === undefined) return

      const characterNum = getCharacterNum(pageNum)
      save({ characterNum })
    }
  }, [
    direction,
    onPageNumChange,
    isTranslation,
    pageNum,
    getCharacterNum,
    save,
  ])

  // Save session on changes
  useEffect(() => {
    if (!doc) return

    console.log('session')

    save({ vocab })
  }, [doc, vocab, save])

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
          numVocab={vocab.length}
          fromLang={session.fromLang}
          toLang={session.toLang}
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
        vocab={vocabWord}
        isLoading={isVocabLoading}
        onClose={() => closeVocab()}
        onAdd={() =>
          handleAddVocab(
            vocabWord &&
              ({
                ...vocabWord,
                characterNum: getCharacterNum(pageNum ?? 1),
              } as Vocab),
          )
        }
      />

      <VocabSheet
        visible={isVocabSheetVisible}
        vocab={vocab}
        onClose={() => setIsVocabSheetVisible(false)}
        onRemove={handleRemoveVocab}
      />
    </>
  )
}

const ReaderPage = () => (
  <SimpleLayout>
    <Reader />
  </SimpleLayout>
)

export default ReaderPage
