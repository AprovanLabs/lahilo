import React, {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react'
import logo from './logo.svg'
import useSwipe from './hooks/useSwipe'

const API_URL =
  process.env.REACT_APP_UI_URL ||
  // 'https://jacobsampson-lahilo-xvw9rwp47jxhvrqg-10000.githubpreview.dev'
  'https://lahilo.onrender.com'

const Tag: React.FC<
  React.PropsWithChildren<JSX.IntrinsicElements['button']>
> = ({
  children,
  ...props
}: React.PropsWithChildren<any>) => (
  <span
    className="mx-auto mt-2 w-fit select-none whitespace-nowrap rounded-full bg-slate-500 px-2 text-center text-[10px] font-bold"
    {...props}
  >
    {children}
  </span>
)

type ControlProps = {
  tag?: React.ReactNode
  onClick?: () => any
}

const Control = ({
  tag,
  children,
  onClick = () => {},
}: React.PropsWithChildren<ControlProps>) => (
  <div className="relative flex h-24 w-20 cursor-pointer flex-col justify-center rounded-md bg-white px-2 py-4 transition ease-in-out hover:bg-slate-300 hover:opacity-80">
    <div
      className="flex h-full select-none justify-center text-3xl"
      onClick={onClick}
    >
      {children}
    </div>
    {tag}
  </div>
)

type ControlsProps = {
  numVocab: number
  lang: string
  onFlip: () => any
  onReview: () => any
  onVocab: () => any
}

const Controls = ({
  numVocab,
  lang,
  onFlip,
  onReview,
  onVocab,
}: ControlsProps) => {
  const [languageBase, country] = lang.split('-')

  return (
    <div className="grid grid-cols-3 justify-items-center py-4">
      <Control
        onClick={onVocab}
        tag={
          <Tag
            style={{
              backgroundColor: '#bd99fe',
              color: 'white',
            }}
          >
            {numVocab}
          </Tag>
        }
      >
        Aa
      </Control>
      <Control onClick={onReview}>✓</Control>
      <Control
        onClick={onFlip}
        tag={
          <Tag
            style={{
              backgroundColor: '#8fe78a',
              color: 'black',
            }}
          >
            {languageBase} {country.toLocaleUpperCase()}
          </Tag>
        }
      >
        ↩
      </Control>
    </div>
  )
}

const Token: React.FC<JSX.IntrinsicElements['span']> = ({
  children,
  ...props
}) => (
  <span
    className="cursor-pointer select-none rounded-md px-1 py-1 transition ease-in-out hover:bg-slate-300 hover:opacity-80"
    {...props}
  >
    {children}
  </span>
)

type PageProps = {
  title?: string
  body?: string
  pageNumber?: number
  numVocab: number
  lang: string
  onTokenClick: (event: any, token: string) => any
  onFlip: () => any
  onReview: () => any
  onVocab: () => any
}

const Page = ({
  title,
  body,
  pageNumber,
  numVocab,
  lang,
  onTokenClick,
  onFlip,
  onReview,
  onVocab,
}: PageProps) => {
  const tokens = (body || '')
    .split(' ')
    .map((s) => s.trim())
    .filter((s) => s)

  return (
    <div className="relative flex h-full flex-col justify-between bg-white px-12 pt-8">
      <div className="max-h-[90%] overflow-hidden">
        <h1 className="mx-[2px] mb-4 flex select-none justify-between text-lg font-extrabold">
          <span>{title}</span>
          <span>{pageNumber}</span>
        </h1>
        <p className="leading-8">
          {tokens.map((token, index) => (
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
                  onTokenClick(event, token)
                }
                key={index}
              >
                {token}
              </Token>
            </>
          ))}
        </p>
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

type Vocab = {
  word: string
  token: string
  lang: string
  definition: string
}

type VocabTooltipProps = {
  track?: HTMLElement | undefined
  vocab?: Vocab
  onClose: () => void
  onAdd: () => void
}

const VocabTooltip = ({
  vocab,
  onClose,
  onAdd,
  track,
}: VocabTooltipProps) => {
  const { word, definition } = vocab || {}
  const [lastPosition, setLastPosition] = useState<
    | {
        top: number
        left: number
      }
    | undefined
  >()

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
      className={`fixed left-1/2 top-8 w-[calc(100%-1rem)] select-none rounded-lg bg-white p-4 shadow-md transition ease-in-out md:max-w-[23rem] ${
        !vocab && '-z-50 opacity-0'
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
        onClick={onAdd}
      >
        <div
          className="flex h-8 w-8 cursor-pointer select-none items-center justify-center rounded-md  font-extrabold text-white shadow-md transition ease-in-out hover:translate-y-1 hover:opacity-80"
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
          !vocab ? 'opacity-0' : ''
        }`}
      >
        <b>{word}</b>
        <div className="max-h-32 overflow-y-auto">
          {!definition || definition === 'null'
            ? 'No definition available'
            : definition}
        </div>
      </div>
      <div className="absolute right-2 top-2 flex h-8 w-8 cursor-pointer select-none items-center justify-center rounded-md transition ease-in-out hover:translate-y-1 hover:bg-slate-300">
        ✖
      </div>
    </div>
  )
}

type Document = {
  id: string
  title: string
  numPages: number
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
}

const VocabSheet = ({
  visible,
  vocabList,
  onClose,
}: VocabSheetProps) => (
  <div
    className={`fixed left-4 top-4 flex h-[calc(100vh-2rem)] w-[calc(100vw-2rem)] flex-col gap-4 overflow-y-auto rounded-lg bg-white py-12 px-4 shadow-md ${
      !visible ? '-z-50 opacity-0' : ''
    }`}
  >
    {vocabList.map((vocab) => (
      <div
        className="rounded-lg p-4 shadow-inner"
        key={vocab.word}
      >
        <b>{vocab.word}</b>
        <p>{vocab.definition}</p>
      </div>
    ))}
    <div
      className="absolute right-2 top-2 flex h-8 w-8 cursor-pointer select-none items-center justify-center rounded-md transition ease-in-out hover:translate-y-1 hover:bg-slate-300"
      onClick={onClose}
    >
      ✖
    </div>
  </div>
)

const App = () => {
  const [fromLang] = useState('es-ar')
  const [toLang] = useState('en-us')
  const [lang, setLang] = useState(fromLang)

  const [vocab, setVocab] = useState<Vocab | undefined>()
  const [vocabEl, setVocabEl] = useState<
    HTMLElement | undefined
  >()
  const [vocabList, setVocabList] = useState<Vocab[]>([])
  const [isVocabSheetVisible, setIsVocabSheetVisible] =
    useState(false)

  const [docId, setDocId] = useState<string>('harry_potter')
  const [pageNumber, setPageNumber] = useState<number>(0)
  const [pageBody, setPageBody] = useState<
    string | undefined
  >('')

  const direction = useSwipe()

  const doc: Document = useMemo(() => {
    return {
      id: docId,
      title: 'La Piedra Filosofal',
      numPages: 300,
      lang: 'es-ar',
    }
  }, [docId])

  useEffect(() => {
    if (!docId) return

    const query = async () => {
      // const response = await fetch(
      //   `${API_URL}/books/${docId}/pages/${pageNumber}?fromLang=${fromLang}&toLang=${toLang}`,
      // )

      // const page = await response.text()

      const page = `El señor y la señora Dursley, que 
      vivían en el número 4 de Privet Drive, 
      estaban orgullosos de decir que eran 
      muy normales, afortunadamente. 
      Eran las últimas personas que se 
      esperaría encontrar relacionadas con 
      algo extraño o misterioso, porque no 
      estaban para tales tonterías. El  señor  
      Dursley era el director de una 
      empresa llamada Grunnings, que 
      fabricaba taladros. Era un hombre 
      corpuloso y rollizo, casi sin cuello, 
      aunque con un bigote inmenso. La 
      señora Dursley era delgada, rubia y 
      tenía un cuello casi el doble de largo 
      de lo habitual, lo que le resultaba 
      muy útil, ya que pasaba la mayor 
      parte del tiempo estirándolo por 
      encima de la valla de los jardines para 
      espiar a sus vecinos. Los Dursley`

      setPageBody(page)
    }
    query()
  }, [pageNumber, setPageBody, fromLang, toLang, docId])

  const handleDefine = useCallback(
    (event: any, token: string) => {
      const word = token
        .replace(
          // eslint-disable-next-line no-useless-escape
          /(?:[\(\)\-&$#!\[\]{}\"\',\.]+(?:\s|$)|(?:^|\s)[\(\)\-&$#!\[\]{}\"\',\.]+)/g,
          ' ',
        )
        .trim()

      const query = async () => {
        const response = await fetch(
          `${API_URL}/definition/${word}?fromLang=${fromLang}&toLang=${toLang}`,
        )

        const definition = await response.json()

        setVocab({
          token,
          word,
          lang: fromLang,
          definition: JSON.stringify(definition),
        })
      }

      query().catch((e) => console.error(e))
      setVocabEl(event.target)
    },
    [fromLang, toLang],
  )

  const closeVocab = useCallback(() => {
    setVocab(undefined)
    setVocabEl(undefined)
  }, [])

  const handleAddVocab = useCallback(
    (v: Vocab | undefined) => {
      if (!v) return

      setVocabList((list) => [...list, v])
    },
    [setVocabList],
  )

  const handleFlip = useCallback(() => {
    if (lang === fromLang) {
      setLang(toLang)
      return
    }
    setLang(fromLang)
  }, [setLang, lang, fromLang, toLang])

  const handleReview = useCallback(() => {}, [])

  const handlePageChange = useCallback(
    (delta: number) => {
      debugger

      const newPageNumber = pageNumber + delta

      if (
        newPageNumber <= 0 ||
        newPageNumber >= doc.numPages
      ) {
        return
      }

      setPageNumber(newPageNumber)
    },
    [doc.numPages, pageNumber],
  )

  // Turn page on swipe
  useEffect(() => {
    if (direction && Math.abs(direction) > 150) {
      handlePageChange(Math.sign(direction))
    }
  }, [direction, handlePageChange])

  useEffect(() => {
    console.log('page', pageNumber)
  }, [pageNumber])

  return (
    <div className="absolute flex h-full max-h-[100vh] min-h-screen w-full flex-col items-center justify-center overflow-hidden bg-white p-0 md:bg-slate-400">
      <header className="mb-4 max-w-sm select-none">
        <img src={logo} alt="Lahilo" className="mt-4 h-8" />
      </header>

      <div className="display-none md:display-block absolute left-1/4 top-1/2 -ml-8 transition ease-in-out hover:-translate-x-2 lg:left-1/3">
        <PageTurner onClick={() => handlePageChange(-1)}>
          ←
        </PageTurner>
      </div>

      <div className="display-none md:display-block absolute right-1/4 top-1/2 -mr-8 transition ease-in-out hover:translate-x-2 lg:right-1/3">
        <PageTurner onClick={() => handlePageChange(1)}>
          →
        </PageTurner>
      </div>

      <main className="relative max-h-full max-w-full flex-grow overflow-hidden rounded-xl md:max-h-[45rem] md:max-w-sm">
        <Page
          lang={lang}
          title={doc.title}
          body={pageBody}
          numVocab={vocabList.length}
          pageNumber={pageNumber}
          onTokenClick={handleDefine}
          onFlip={handleFlip}
          onReview={() => handleReview()}
          onVocab={() => setIsVocabSheetVisible(true)}
        />
      </main>

      {/* Tooltip */}
      <VocabTooltip
        track={vocabEl}
        vocab={vocab}
        onClose={() => closeVocab()}
        onAdd={() => handleAddVocab(vocab)}
      />

      <VocabSheet
        visible={isVocabSheetVisible}
        vocabList={vocabList}
        onClose={() => setIsVocabSheetVisible(false)}
      />
    </div>
  )
}

export default App
