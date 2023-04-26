import React, {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react'
import logo from './logo.svg'
import useSwipe from './hooks/useSwipe'
import useDoc, { Document, Word } from './hooks/useDoc'
import Controls from './components/Controls'
import Token from './components/Token'
import { stripPunctuation } from './utils/string'
import useVocab, { Vocab } from './hooks/useVocab'
import useSession from './hooks/useSession'
import useAuth from './hooks/useAuth'

type PageProps = {
  document?: Document
  words?: Word[]
  pageNum?: number
  translation?: string
  fromLang: string
  toLang: string
  numVocab: number
  lang: string
  isLoading: boolean
  onPageNumChange: (pageNum: number) => any
  onWordClick: (event: any, word: Word) => any
  onFlip: () => any
  onReview: () => any
  onVocab: () => any
}

const CloseButton: React.FC<
  JSX.IntrinsicElements['div'] & { disabled?: boolean }
> = ({ disabled = false, className = '', ...props }) => (
  <div
    className={`flex h-8 w-8 cursor-pointer select-none items-center justify-center rounded-md transition ease-in-out hover:translate-y-1 hover:bg-slate-300 ${
      disabled && 'pointer-events-none opacity-50'
    } ${className}`}
    {...props}
  >
    ✖
  </div>
)

const Page = ({
  document,
  words,
  translation,
  pageNum,
  numVocab,
  fromLang,
  toLang,
  lang,
  onPageNumChange,
  onWordClick,
  onFlip,
  onReview,
  onVocab,
  isLoading,
}: PageProps) => {
  const [localPageNum, setLocalPageNum] = useState<string>()

  useEffect(() => {
    if (pageNum === undefined) return

    setLocalPageNum(pageNum.toString())
  }, [pageNum])

  const isTranslation = lang !== fromLang

  const handleBlur = useCallback(
    (p?: string) => {
      if (!p) {
        if (pageNum === undefined) return

        setLocalPageNum(pageNum.toString())

        return
      }

      onPageNumChange(+p - (pageNum || 0))
    },
    [onPageNumChange, pageNum],
  )

  return (
    <div className="relative flex h-full flex-col justify-between bg-white px-12 pt-8">
      <div className="relative h-full max-h-[90%] overflow-hidden">
        {!document && !isLoading && (
          <div className="w-full text-center">
            Failed to load document
          </div>
        )}
        {!document && isLoading && (
          <div className="mt-2 mb-8 flex animate-pulse">
            <div className="flex-1 space-y-6 py-1">
              <div className="h-2 rounded bg-slate-200"></div>
              <div className="h-2 w-1/2 rounded bg-slate-200"></div>
            </div>
          </div>
        )}
        {document && (
          <h1 className="relative mx-[2px] mb-4 flex w-[95%] justify-between pt-2 text-lg font-extrabold">
            <span>{document.title}</span>
            <span
              className={`east-out transition hover:cursor-pointer hover:opacity-50 ${
                isTranslation && 'opacity-20'
              }`}
            >
              <div>
                <input
                  onChange={(e) =>
                    setLocalPageNum(e.target.value)
                  }
                  onBlur={() => handleBlur(localPageNum)}
                  className="w-16 rounded-sm border-solid border-black px-2 text-right"
                  value={
                    localPageNum === undefined
                      ? pageNum
                      : localPageNum
                  }
                />
              </div>
            </span>
          </h1>
        )}
        {isLoading && (
          <div className="mt-20 max-h-[90%] w-full max-w-xs rounded-lg bg-white">
            <div className="flex animate-pulse ">
              <div className="flex-1 space-y-6 py-1">
                <div className="h-2 rounded bg-slate-200 "></div>
                <div className="grid grid-cols-3 gap-4">
                  <div className="col-span-2 h-2 rounded bg-slate-200 "></div>
                  <div className="col-span-1 h-2 rounded bg-slate-200 "></div>
                </div>
                <div className="h-2 rounded bg-slate-200 "></div>
              </div>
            </div>
          </div>
        )}
        {translation && (
          <div className="absolute top-20 z-30 h-4 w-full bg-gradient-to-b from-white to-transparent"></div>
        )}
        {translation && (
          <p
            className={`absolute top-20 left-0 flex h-[calc(100%-4rem)] w-full flex-col gap-4 overflow-y-auto leading-[2rem] ${
              !isTranslation &&
              'pointer-events-none opacity-0'
            }`}
          >
            {translation
              .split('\n')
              .filter((l) => !!l)
              .map((line, index) => (
                <p>
                  {index !== 0 && <>&ensp;&ensp;</>}
                  {line}
                </p>
              ))}
          </p>
        )}
        {translation && (
          <div className="absolute bottom-0 z-30 h-4 w-full bg-gradient-to-t from-white to-transparent"></div>
        )}
        {!isLoading && words && !isTranslation && (
          <p className="h-[calc(100%-4rem) relative leading-8">
            {words.map((word: Word, index: number) => (
              <>
                {/* Spacer. Allows word-wrapping */}
                {index !== 0 && (
                  <span
                    className="display-none select-none"
                    key={`spacer-${index}`}
                  >
                    {' '}
                  </span>
                )}
                <Token
                  onClick={(event) =>
                    onWordClick(event, word)
                  }
                  key={`${word.token}-${index}`}
                >
                  {word.token}
                </Token>
              </>
            ))}
          </p>
        )}
      </div>

      <Controls
        numVocab={numVocab}
        lang={lang}
        onFlip={onFlip}
        onReview={onReview}
        onVocab={onVocab}
      />
    </div>
  )
}

const DefinitionText = ({
  vocab,
  isLoading = false,
}: {
  vocab?: Vocab
  isLoading?: boolean
}) => {
  const { word, definitions } = vocab || {}

  const isNoDefinition =
    !definitions || definitions.length === 0

  return (
    <div className="flex flex-col">
      {word && (
        <b className="pb-2">
          {isNoDefinition
            ? stripPunctuation(word.token || '')
            : word.clean}
        </b>
      )}
      {isLoading && (
        <div className="inline-flex cursor-not-allowed items-center px-1 text-sm text-black">
          <svg
            className="-ml-1 mr-3 h-5 w-5 animate-spin text-black"
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
            ></circle>
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
            ></path>
          </svg>
        </div>
      )}
      {!isLoading && (
        <>
          {isNoDefinition ? (
            <span>No definition available</span>
          ) : (
            definitions.map(
              (
                { definition, ie, more, partOfSpeech },
                index,
              ) => (
                <span key={index}>
                  <span className="text-sm text-gray-400">
                    {partOfSpeech}
                  </span>
                  {'  '}
                  <span>
                    {definition || ie}
                    {definition && ie && `. ${ie}`}
                    {more && ` (${more})`}
                  </span>
                </span>
              ),
            )
          )}
        </>
      )}
    </div>
  )
}

type VocabTooltipProps = {
  track?: HTMLElement | undefined
  isLoading: boolean
  vocab?: Vocab
  onClose: () => void
  onAdd: () => void
}

const VocabTooltip = ({
  vocab,
  isLoading,
  onClose,
  onAdd,
  track,
}: VocabTooltipProps) => {
  const [lastPosition, setLastPosition] = useState<
    | {
        top: number
        left: number
      }
    | undefined
  >()

  const isNoDefinition =
    !vocab ||
    !vocab.definitions ||
    vocab.definitions.length === 0

  const elPosition = useMemo(() => {
    if (!track) return

    const rect = track.getBoundingClientRect()
    const doc = document.documentElement

    const top =
      rect.top + window.pageYOffset - doc.clientTop
    const left =
      rect.left + window.pageXOffset - doc.clientLeft

    const position = { top, left }

    setLastPosition(position)
    return position
  }, [track, setLastPosition])

  const { top, left } = useMemo(() => {
    if (!elPosition && lastPosition) return lastPosition

    return elPosition || { top: 0, left: 0 }
  }, [elPosition, lastPosition])

  return (
    <div
      onClick={onClose}
      className={`fixed left-1/2 top-8 z-[100] w-[calc(100%-1rem)] rounded-lg bg-white p-4 shadow-md transition ease-in-out md:max-w-[23rem] ${
        !track && '-z-50 select-none opacity-0'
      }`}
      style={{ transform: `translate(-50%, ${top}px)` }}
    >
      {/* Pointer */}
      <div
        className="relative h-0 w-0 border-l-2 border-r-2 border-b-2 border-l-transparent border-r-transparent"
        style={{ transform: `translateX(${left}px)` }}
      ></div>

      {/* Actions */}
      <div
        className="absolute right-2 bottom-full"
        onClick={() => !isNoDefinition && onAdd()}
      >
        <div
          className={`flex h-8 w-8 cursor-pointer select-none items-center justify-center rounded-md  font-extrabold text-white shadow-md transition ease-in-out hover:translate-y-1 hover:opacity-80 ${
            isNoDefinition &&
            'pointer-events-none opacity-50'
          }`}
          style={{
            backgroundColor: 'rgb(189, 153, 254)',
            // backgroundColor: 'rgb(143, 231, 138)',
          }}
        >
          +
        </div>
      </div>

      {/* Content */}
      <div
        className={`flex h-full flex-col ${
          !track ? 'opacity-0' : ''
        }`}
      >
        {track && (
          <div className="max-h-32 overflow-y-auto">
            <DefinitionText
              vocab={vocab}
              isLoading={isLoading}
            />
          </div>
        )}
      </div>
      <CloseButton
        onClick={() => {}}
        className="absolute right-2 top-2"
      />
    </div>
  )
}

const PageTurner: React.FC<
  JSX.IntrinsicElements['button']
> = ({ children, ...props }) => (
  <button type="submit" {...props}>
    <span className="select-none text-3xl text-white">
      {children}
    </span>
  </button>
)

type VocabSheetProps = {
  visible: boolean
  vocabList: Vocab[]
  onClose: () => void
  onRemove: (v: Vocab) => void
}

const VocabSheet = ({
  visible,
  vocabList,
  onClose,
  onRemove,
}: VocabSheetProps) => (
  <div
    className={`fixed left-1/2 top-1/2 flex h-[calc(100vh-2rem)] max-h-full w-[calc(100vw-2rem)] max-w-full flex-grow -translate-x-1/2 -translate-y-1/2 flex-col gap-4 overflow-y-auto rounded-lg bg-white py-12 px-4 shadow-md ring-2 ring-slate-900/5 md:top-[calc(50%+2rem)]  md:max-h-[45rem] md:max-w-sm ${
      !visible ? '-z-50 opacity-0' : 'z-50'
    }`}
  >
    {(!vocabList || vocabList.length === 0) && (
      <span className="text-center italic">
        No vocab words added
      </span>
    )}
    {vocabList.map((vocab) => (
      <div
        className="relative max-h-64 overflow-y-auto rounded-lg p-4 shadow-inner ring-2 ring-slate-900/5"
        key={vocab.word.clean}
      >
        <CloseButton
          onClick={() => onRemove(vocab)}
          className="absolute top-2 right-2 bg-red-400 text-white"
        />
        <DefinitionText vocab={vocab} />
      </div>
    ))}
    <CloseButton
      onClick={onClose}
      className="bg-red absolute right-2 top-2"
    />
  </div>
)

const Reader = () => {
  const { session, save } = useSession()

  const [fromLang] = useState(session.fromLang)
  const [toLang] = useState(session.toLang)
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
    characterNum,
    setCharacterNum,
    words,
    translation,
    isLoading: isDocLoading,
  } = useDoc({
    documentId: session.documentId,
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

    const newSession = {
      ...session,
      fromLang,
      toLang,
      characterNum,
      documentId: doc.id,
      vocabList,
    }

    console.log('session', newSession)

    save(newSession)
  }, [
    characterNum,
    doc,
    fromLang,
    pageNum,
    save,
    session,
    toLang,
    vocabList,
  ])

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

const App = () => {
  const { logout, isLoading, user } = useAuth()

  if (isLoading || !user) return <div></div>

  return (
    <div className="absolute flex h-full max-h-[100vh] min-h-screen w-full flex-col items-center justify-center overflow-hidden bg-white p-0 md:bg-slate-400">
      <header className="mb-4 h-12 max-w-sm select-none">
        <img src={logo} alt="Lahilo" className="mt-4 h-8" />
        <button
          className="absolute top-4 right-4 text-slate-800 transition-all ease-out hover:text-slate-600"
          onClick={logout}
        >
          Logout
        </button>
      </header>

      <Reader />
    </div>
  )
}

export default App
