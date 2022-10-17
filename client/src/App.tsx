import React, { useEffect } from 'react'
import logo from './logo.svg'

const MOCK_PAGE_PROS = {
  title: 'La Piedra Filosofal',
  body: `El señor y la señora Dursley, que 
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
  espiar a sus vecinos. Los Dursley`.slice(0, 500),
  pageNumber: 2,
  numTranslations: 27,
  lang: 'es-ar',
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
  numTranslations: number
  lang: string
}

const Controls = ({
  numTranslations,
  lang,
}: ControlsProps) => {
  const [languageBase, country] = lang.split('-')

  return (
    <div className="grid grid-cols-3 py-4">
      <Control
        onClick={console.log}
        tag={
          <Tag
            style={{
              backgroundColor: '#bd99fe',
              color: 'white',
            }}
          >
            {numTranslations}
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

type TokenProps = {}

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
  body: string
  pageNumber?: number
  numTranslations: number
  lang: string
  onTokenClick: (...args: any[]) => any
}

const Page = ({
  title,
  body,
  pageNumber,
  numTranslations,
  lang,
  onTokenClick,
}: PageProps) => {
  const tokens = body
    .split(' ')
    .map((s) => s.trim())
    .filter((s) => s)

  console.log(tokens)

  return (
    <div className="h-full bg-white px-12 pt-8">
      <h1 className="mx-[2px] mb-4 flex justify-between text-lg font-extrabold">
        <span>{title}</span>
        <span>{pageNumber}</span>
      </h1>
      <p className="leading-8">
        {tokens.map((token, index) => (
          <>
            {/* Spacer. Allows word-wrapping */}
            {index !== 0 && (
              <span
                className="display-none"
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
      <Controls
        numTranslations={numTranslations}
        lang={lang}
      />
    </div>
  )
}

const App = () => {
  useEffect(() => {
    ;(async () => {
      fetch('https://lahilo.onrender.com')
        .then(console.log)
        .catch(console.error)
    })()
  }, [])

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-400 p-16">
      <header className="mb-4 max-w-sm">
        <img src={logo} alt="Lahilo" className="h-8" />
      </header>
      <main className="max-w-sm overflow-hidden rounded-xl">
        <Page
          {...MOCK_PAGE_PROS}
          onTokenClick={console.log}
        />
      </main>
      <footer></footer>
    </div>
  )
}

export default App
