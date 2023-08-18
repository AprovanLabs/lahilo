import { Link } from 'react-router-dom'
import useDocs from '../../hooks/useDocs'
import SimpleLayout from '../../layouts/SimpleLayout'
import Tag from '../../components/Tag'
import Spinner from '../../components/Spinner'
import { useLatestSession } from '../../hooks/useSession'
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from 'src/components/Select'
import {
  LANGUAGE_CODES,
  LanguageCode,
} from 'src/models/language'
import useAuth from 'src/hooks/useAuth'

const LanguageSelect = ({
  lang,
  color = 'white',
  backgroundColor = 'black',
  options = LANGUAGE_CODES,
  ...props
}: {
  lang: LanguageCode
  color?: string
  options?: LanguageCode[]
  backgroundColor?: string
} & React.ComponentPropsWithoutRef<typeof Select>) => (
  <Select value={lang} {...props}>
    <SelectTrigger className="w-[180px]">
      <Tag
        className="py-1 px-6 text-[14px]"
        style={{
          color,
          backgroundColor,
        }}
      >
        <SelectValue />
      </Tag>
    </SelectTrigger>
    <SelectContent>
      {options.map((lang: LanguageCode) => {
        const [l, v] = lang.split('-')

        return (
          <SelectItem value={lang} key={lang}>
            {l} {v.toLocaleUpperCase()}
          </SelectItem>
        )
      })}
    </SelectContent>
  </Select>
)

const Docs: React.FC = ({ ...props }) => {
  const { latestSession } = useLatestSession()
  const { isLoggedIn } = useAuth()

  const [fromLang, setFromLang] = useState<LanguageCode>(
    LanguageCode.SpanishArgentina,
  )
  const [toLang, setToLang] = useState<LanguageCode>(
    LanguageCode.EnglishUs,
  )

  useEffect(() => {
    if (!latestSession) return
    setToLang(latestSession?.toLang)
    setFromLang(latestSession?.fromLang)
  }, [latestSession])

  const { docs, isLoading } = useDocs({
    fromLang,
    toLang,
    ...(!isLoggedIn ? { groupId: 'demo' } : {}),
  })

  const toggle = useCallback(() => {
    setFromLang(toLang)
    setToLang(fromLang)
  }, [toLang, fromLang])

  const fromOptions = useMemo(
    () => LANGUAGE_CODES.filter((c) => c !== toLang),
    [toLang],
  )
  const toOptions = useMemo(
    () => LANGUAGE_CODES.filter((c) => c !== fromLang),
    [fromLang],
  )

  return (
    <section {...props}>
      {isLoading && (
        <div className="mx-auto w-full">
          <Spinner />
        </div>
      )}
      {!isLoading && (
        <div className="mb-4 flex w-full justify-center">
          <LanguageSelect
            lang={fromLang}
            backgroundColor="#bd99fe"
            color="white"
            options={fromOptions}
            onValueChange={(l: LanguageCode) =>
              setFromLang(l)
            }
          />
          <div
            className="cursor-pointer select-none rounded-lg py-2 px-4 transition-all ease-in-out hover:bg-slate-300 hover:text-slate-700"
            onClick={toggle}
          >
            ↔
          </div>
          <LanguageSelect
            lang={toLang}
            backgroundColor="#8fe78a"
            color="black"
            options={toOptions}
            onValueChange={(l: LanguageCode) =>
              setToLang(l)
            }
          />
        </div>
      )}
      {!isLoading &&
        docs?.map(
          (
            { id, title, author, lang, group, groupId },
            index,
          ) => {
            const [language, country] = lang.split('-')
            return (
              <Link
                key={`${id}-${lang}-${index}`}
                to={`/reader/${id}?fromLang=${fromLang}&toLang=${toLang}&documentId=${id}`}
              >
                <div className="relative mx-4 mb-4 block rounded border-b-2 bg-slate-50 px-4 pb-4 pt-4 transition-all ease-in-out hover:bg-slate-200">
                  <h3>{title}</h3>
                  <p className="text-slate-500">{author}</p>
                  <div className="absolute right-2 mt-2 flex gap-2">
                    <Tag className="black bg-slate-300">
                      {group}{' '}
                      {group === 'users'
                        ? ''
                        : ' / ' + groupId}
                    </Tag>
                    <Tag
                      style={{
                        backgroundColor: '#8fe78a',
                        color: 'black',
                      }}
                    >
                      {language}{' '}
                      {country.toLocaleUpperCase()}
                    </Tag>
                  </div>
                </div>
              </Link>
            )
          },
        )}

      {!isLoading && !isLoggedIn && (
        <section className="align-center relative m-4 flex justify-center gap-4 rounded-sm bg-yellow-200 p-4">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="lucide lucide-construction"
          >
            <rect
              x="2"
              y="6"
              width="20"
              height="8"
              rx="1"
            ></rect>
            <path d="M17 14v7"></path>
            <path d="M7 14v7"></path>
            <path d="M17 3v3"></path>
            <path d="M7 3v3"></path>
            <path d="M10 14 2.3 6.3"></path>
            <path d="m14 6 7.7 7.7"></path>
            <path d="m8 6 8 8"></path>
          </svg>
          <pre>Demo </pre>
        </section>
      )}
    </section>
  )
}

const ExplorePage = () => (
  <SimpleLayout className="justify-start">
    <Docs />
  </SimpleLayout>
)

export default ExplorePage
