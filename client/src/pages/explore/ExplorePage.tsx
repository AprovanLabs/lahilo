import { useLatestSession } from 'src/hooks/useSession'
import SimpleLayout from '../../layouts/SimpleLayout'
import Docs from 'src/components/Docs'
import { useEffect, useState } from 'react'
import { LanguageCode } from 'src/models/language'
import useAuth from 'src/hooks/useAuth'
import useDocs from 'src/hooks/useDocs'
import Spinner from 'src/components/Spinner'
import LanguageSelectBar from 'src/components/LanguageSelectBar'
import useOrgs from 'src/hooks/useOrgs'
import OrgBanner from 'src/components/OrgBanner'
import { Org } from 'src/hooks/useOrg'
import { Link, useNavigate } from 'react-router-dom'

const DemoDisclaimer = () => (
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
      <rect x="2" y="6" width="20" height="8" rx="1"></rect>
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
)

const ExplorePage = () => {
  const {
    latestSession,
    isLoading: isLatestSessionLoading,
  } = useLatestSession()
  const navigate = useNavigate()
  const { isLoggedIn } = useAuth()
  const { orgs, isLoading: isOrgsLoading } = useOrgs()

  const [fromLang, setFromLang] = useState<LanguageCode>(
    LanguageCode.SpanishSpain,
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

  const hasLatestSession = isLatestSessionLoading
    ? true
    : !!latestSession

  return (
    <SimpleLayout className="justify-start">
      {(isLoading || isOrgsLoading) && (
        <div className="min-h-4 mx-auto mb-4 block">
          <Spinner />
        </div>
      )}

      {!isLoading && orgs && (
        <div className="mb-8 flex w-full max-w-sm flex-col gap-2">
          {orgs.map((org: Org) => (
            <Link
              key={org.id}
              to={`/orgs/${org.id}`}
              className="transition-all ease-in-out hover:opacity-90"
            >
              <OrgBanner variant="mini" {...org} />
            </Link>
          ))}
        </div>
      )}

      {!isLoading && (
        <div className="mb-12 flex w-full max-w-sm justify-center">
          <LanguageSelectBar
            fromLang={fromLang}
            toLang={toLang}
            setFromLang={setFromLang}
            setToLang={setToLang}
          />
        </div>
      )}

      {!isLoading && (
        <section className="mb-4 w-full max-w-sm justify-center">
          {docs && (
            <Docs
              docs={docs}
              fromLang={fromLang}
              toLang={toLang}
              onNavigate={(p: string) =>
                isLoggedIn && !hasLatestSession
                  ? navigate(
                      `/tutorials/reader?returnTo=${encodeURIComponent(
                        p,
                      )}`,
                    )
                  : navigate(p)
              }
            />
          )}
          {!isLoading && !isLoggedIn && <DemoDisclaimer />}
        </section>
      )}
    </SimpleLayout>
  )
}

export default ExplorePage
