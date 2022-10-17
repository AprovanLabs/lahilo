import React, {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react'
import logo from './logo.svg'

const API_URL =
  process.env.REACT_APP_UI_URL ||
  'https://lahilo.onrender.com'

const toggleFullscreen = () => {
  const doc = window.document as any
  const docEl = doc.documentElement

  const requestFullScreen =
    docEl.requestFullscreen ||
    docEl.mozRequestFullScreen ||
    docEl.webkitRequestFullScreen ||
    docEl.msRequestFullscreen
  var cancelFullScreen =
    doc.exitFullscreen ||
    doc.mozCancelFullScreen ||
    doc.webkitExitFullscreen ||
    doc.msExitFullscreen

  if (
    !doc.fullscreenElement &&
    !doc.mozFullScreenElement &&
    !doc.webkitFullscreenElement &&
    !doc.msFullscreenElement
  ) {
    requestFullScreen.call(docEl)
  } else {
    cancelFullScreen.call(doc)
  }
}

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
}

const Controls = ({ numVocab, lang }: ControlsProps) => {
  const [languageBase, country] = lang.split('-')

  return (
    <div className="grid grid-cols-3 justify-items-center py-4">
      <Control
        onClick={console.log}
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
      <Control>✓</Control>
      <Control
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
  onTokenClick: (...args: any[]) => any
}

const Page = ({
  title,
  body,
  pageNumber,
  numVocab,
  lang,
  onTokenClick,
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
                onClick={() => onTokenClick(token, index)}
                key={index}
              >
                {token}
              </Token>
            </>
          ))}
        </p>
      </div>
      <Controls numVocab={numVocab} lang={lang} />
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
  vocab: Vocab
  onClose: () => void
}

const VocabTooltip = ({
  vocab: { word, definition },
  onClose,
}: VocabTooltipProps) => (
  <div onClick={onClose}>
    <div>{word}</div>
    <div>{definition}</div>
  </div>
)

type Document = {
  id: string
  title: string
  numPages: number
}

const App = () => {
  const [fromLang] = useState('es-ar')
  const [toLang] = useState('en-us')
  const [lang, setLang] = useState(fromLang)

  const [vocab, setVocab] = useState<Vocab | undefined>()
  const [vocabList, setVocabList] = useState<Vocab[]>([])

  const [docId, setDocId] = useState<string>('harry_potter')
  const [pageNumber, setPageNumber] = useState<number>(0)
  const [pageBody, setPageBody] = useState<
    string | undefined
  >('')

  useEffect(() => toggleFullscreen(), [])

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
      //   `${API_URL}/books/${docId}/pages/${pageNumber}?fromLang=${fromLang}&tolang=${toLang}`,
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

  const onDefine = useCallback(
    (token: string) => {
      const word = token
        .replace(
          // eslint-disable-next-line no-useless-escape
          /(?:[\(\)\-&$#!\[\]{}\"\',\.]+(?:\s|$)|(?:^|\s)[\(\)\-&$#!\[\]{}\"\',\.]+)/g,
          ' ',
        )
        .trim()

      const query = async () => {
        const response = await fetch(
          `${API_URL}/definition/${word}?fromLang=${fromLang}&tolang=${toLang}`,
        )

        const definition = await response.json()

        setVocab({
          token,
          word,
          lang: fromLang,
          definition,
        })
      }

      query()
    },
    [fromLang, toLang],
  )

  const closeVocab = useCallback(() => {
    if (vocab) {
      setVocabList((list) => [...list, vocab])
    }

    setVocab(undefined)
  }, [vocab])

  return (
    <div className="absolute flex h-full max-h-[100vh] min-h-screen w-full flex-col items-center justify-center overflow-hidden bg-white p-0 md:bg-slate-400">
      <header className="mb-4 max-w-sm">
        <img src={logo} alt="Lahilo" className="mt-4 h-8" />
      </header>
      <main className="relative max-h-full max-w-full flex-grow overflow-hidden rounded-xl md:max-h-[45rem] md:max-w-sm">
        <Page
          lang={lang}
          title={doc.title}
          body={pageBody}
          numVocab={vocabList.length}
          pageNumber={pageNumber}
          onTokenClick={onDefine}
        />
      </main>
      <footer></footer>
      {/* Modal */}
      {vocab && (
        <VocabTooltip
          vocab={vocab}
          onClose={() => closeVocab()}
        />
      )}
    </div>
  )
}

export default App
