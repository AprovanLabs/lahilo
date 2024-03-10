import { ArrowRight, ArrowLeft } from 'lucide-react'
import { useLatestSession } from 'src/hooks/useSession'
import SimpleLayout from 'src/layouts/SimpleLayout'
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
import Button from 'src/components/Button'
import { cn } from 'src/utils'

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

  const {
    docs,
    next,
    prev,
    isNext,
    isPrev,
    isLoading,
    isNextLoading,
  } = useDocs({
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
              session={latestSession}
              docs={docs}
              orgs={orgs}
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

          <div
            className={cn(
              'mx-auto mb-4 w-fit transition-all ease-in-out',
              !isNextLoading && 'h-0 opacity-0',
              isNextLoading && 'h-4 opacity-100',
            )}
          >
            <Spinner />
          </div>

          <div className="mt-8 flex justify-evenly">
            <Button
              disabled={!isPrev}
              onClick={() => prev()}
            >
              <ArrowLeft />
            </Button>

            <Button
              disabled={isNextLoading || !isNext}
              onClick={() => next()}
            >
              <ArrowRight />
            </Button>
          </div>
        </section>
      )}
    </SimpleLayout>
  )
}

export default ExplorePage
