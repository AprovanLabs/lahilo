import { useLatestSession } from 'src/hooks/useSession'
import SimpleLayout from '../../../layouts/SimpleLayout'
import Docs from 'src/components/Docs'
import { useEffect, useState } from 'react'
import { LanguageCode } from 'src/models/language'
import useDocs from 'src/hooks/useDocs'
import Spinner from 'src/components/Spinner'
import LanguageSelectBar from 'src/components/LanguageSelectBar'
import { useParams } from 'react-router-dom'
import useOrg from 'src/hooks/useOrg'
import OrgBanner from 'src/components/OrgBanner'

const OrgPage = () => {
  let { orgId } = useParams()
  const { latestSession } = useLatestSession()

  const { org, isLoading: isOrgLoading } = useOrg(orgId!)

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
    group: 'orgs',
    groupId: orgId,
  })

  return (
    <SimpleLayout className="justify-start">
      {isLoading && (
        <div className="min-h-4 mx-auto block">
          <Spinner />
        </div>
      )}

      {!isLoading && (
        <section className="w-full max-w-sm">
          {!isOrgLoading && org && <OrgBanner {...org} />}
          {docs && (
            <Docs
              docs={docs}
              fromLang={fromLang}
              toLang={toLang}
            />
          )}
        </section>
      )}

      {!isLoading && (
        <div className="mb-4 flex w-full max-w-sm justify-center">
          <LanguageSelectBar
            fromLang={fromLang}
            toLang={toLang}
            setFromLang={setFromLang}
            setToLang={setToLang}
          />
        </div>
      )}
    </SimpleLayout>
  )
}

export default OrgPage
