import React from 'react'

import Tag from './Tag'

export type ControlProps = {
  tag?: React.ReactNode
  onClick?: () => any
}

export const Control = ({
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

export type ControlsProps = {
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
export default Controls
