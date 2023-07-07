import { Link } from 'react-router-dom'
import useDocs from '../../hooks/useDocs'
import SimpleLayout from '../../layouts/SimpleLayout'
import Tag from '../../components/Tag'
import Spinner from '../../components/Spinner'
import useSession from '../../hooks/useSession'
import { useCallback, useMemo } from 'react'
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
  const { session, save } = useSession()
  const { docs, isLoading } = useDocs(session)

  const updateFromLang = useCallback(
    (lang: LanguageCode) => {
      save({ fromLang: lang })
    },
    [save],
  )
  const updateToLang = useCallback(
    (lang: LanguageCode) => {
      save({ toLang: lang })
    },
    [save],
  )

  const toggle = useCallback(() => {
    if (!session) return

    const fromLang = session.fromLang
    const toLang = session.toLang
    save({ fromLang: toLang, toLang: fromLang })
  }, [session, save])

  const fromOptions = useMemo(
    () =>
      LANGUAGE_CODES.filter((c) => c !== session?.toLang),
    [session?.toLang],
  )
  const toOptions = useMemo(
    () =>
      LANGUAGE_CODES.filter((c) => c !== session?.fromLang),
    [session?.fromLang],
  )

  return (
    <section {...props}>
      {isLoading && (
        <div>
          <Spinner />
        </div>
      )}
      {!isLoading && session && (
        <div className="mb-4 flex w-full justify-center">
          <LanguageSelect
            lang={session.fromLang}
            backgroundColor="#bd99fe"
            color="white"
            options={fromOptions}
            onValueChange={updateFromLang}
          />
          <div
            className="cursor-pointer select-none rounded-lg py-2 px-4 transition-all ease-in-out hover:bg-slate-300 hover:text-slate-700"
            onClick={toggle}
          >
            ↔
          </div>
          <LanguageSelect
            lang={session.toLang}
            backgroundColor="#8fe78a"
            color="black"
            options={toOptions}
            onValueChange={updateToLang}
          />
        </div>
      )}
      {!isLoading &&
        session &&
        docs?.map(({ id, title, author, lang }, index) => {
          const [language, country] = lang.split('-')
          return (
            <Link
              key={`${id}-${lang}-${index}`}
              to={`/reader/${id}?fromLang=${session.fromLang}&toLang=${session.toLang}`}
            >
              <div className="relative mx-4 mb-4 block rounded border-b-2 bg-slate-50 px-4 pb-4 pt-4 transition-all ease-in-out hover:bg-slate-200">
                <h3>{title}</h3>
                <p className="text-slate-500">{author}</p>
                <Tag
                  className="absolute right-2 mt-2"
                  style={{
                    backgroundColor: '#8fe78a',
                    color: 'black',
                  }}
                >
                  {language} {country.toLocaleUpperCase()}
                </Tag>
              </div>
            </Link>
          )
        })}
    </section>
  )
}

const ExplorePage = () => (
  <SimpleLayout className="justify-start">
    <Docs />
  </SimpleLayout>
)

export default ExplorePage
