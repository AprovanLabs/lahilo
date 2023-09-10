import React from 'react'

import Tag from './Tag'
import { MenuIcon, Undo2Icon } from 'lucide-react'
import { cn } from 'src/utils'

export type ControlProps = {
  tag?: React.ReactNode
  onClick?: () => any
  disabled?: boolean
}

export const Control = ({
  tag,
  children,
  className,
  onClick = () => {},
  disabled = false,
}: React.PropsWithChildren<ControlProps> &
  JSX.IntrinsicElements['div']) => (
  <div
    className={cn(
      `relative flex h-24 w-20 cursor-pointer flex-col justify-center rounded-md bg-white px-2 py-4 transition ease-in-out hover:bg-slate-300 hover:opacity-80`,
      disabled &&
        'pointer-events-none cursor-not-allowed opacity-50',
      className,
    )}
    onClick={onClick}
  >
    <div className="flex h-full select-none justify-center text-3xl">
      {children}
    </div>
    {tag}
  </div>
)

export type ControlsProps = {
  numVocab: number
  lang: string
  fromLang: string
  toLang: string
  onFlip: () => any
  onOptions: () => any
  onVocab: () => any
  flipDisabled?: boolean
}

const Controls = ({
  numVocab,
  lang,
  fromLang,
  toLang,
  onFlip,
  onOptions,
  onVocab,
  flipDisabled = false,
}: ControlsProps) => {
  const [fromLangId, fromVariant] = fromLang.split('-')
  const [toLangId, toVariant] = toLang.split('-')

  return (
    <div className="grid grid-cols-3 justify-items-center py-4">
      <Control
        onClick={onVocab}
        tag={
          <Tag
            style={{
              backgroundColor: '#8fe78a',
              color: 'black',
            }}
          >
            {numVocab}
          </Tag>
        }
      >
        Aa
      </Control>
      {/* Additional settings? Review page? Progress? */}
      <Control onClick={onOptions}>
        <div className="mb-8 flex items-center">
          <MenuIcon />
        </div>
      </Control>
      <Control
        onClick={onFlip}
        disabled={flipDisabled}
        tag={
          <div>
            <Tag
              style={{
                color: 'white',
                position: 'absolute',
                backgroundColor:
                  toLang === lang ? '#bd99fe' : 'gray',
                transform:
                  toLang === lang
                    ? 'translate(30%, -100%) scale(100%)'
                    : 'translate(50%, 0%) scale(80%)',
                transition: 'all 0.2s ease-in-out',
              }}
            >
              {toLangId} {toVariant.toLocaleUpperCase()}
            </Tag>
            <Tag
              style={{
                color: 'white',
                position: 'absolute',
                backgroundColor:
                  fromLang === lang ? '#bd99fe' : 'gray',
                transform:
                  fromLang === lang
                    ? 'translate(30%, -100%) scale(100%)'
                    : 'translate(50%, 0%) scale(80%)',
                transition: 'all 0.2s ease-in-out',
              }}
            >
              {fromLangId} {fromVariant.toLocaleUpperCase()}
            </Tag>
          </div>
        }
      >
        <Undo2Icon />
      </Control>
    </div>
  )
}
export default Controls
