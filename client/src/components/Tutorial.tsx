import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react'
import {
  useNavigate,
  useSearchParams,
} from 'react-router-dom'
import PageTurner from 'src/components/PageTurner'
import CloseButton from './CloseButton'
import useSwipe from 'src/hooks/useSwipe'

const Tutorial = ({
  tutorialId,
  numPages,
  descriptions = [],
  startPage = 1,
}: {
  tutorialId: string
  numPages: number
  descriptions?: (string | undefined)[]
  startPage?: number
}) => {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const [pageNum, setPageNum] = useState(startPage)
  const [acknowledged, setAcknowledged] = useState(false)

  const returnTo = searchParams.get('returnTo')

  const pageDescriptions = useMemo(
    () => descriptions?.[pageNum - 1]?.split('\n'),
    [pageNum, descriptions],
  )

  useEffect(() => {
    if (!pageDescriptions) {
      setAcknowledged(true)
      return
    }
    setAcknowledged(false)
  }, [pageNum, pageDescriptions, setAcknowledged])

  const onPageNumChange = useCallback(
    (delta: number) => {
      setPageNum((pn: number) =>
        Math.max(1, Math.min(pn + delta, numPages)),
      )
    },
    [numPages],
  )

  const direction = useSwipe()

  // Turn page on swipe
  useEffect(() => {
    if (direction && Math.abs(direction) > 80) {
      onPageNumChange(Math.sign(direction))
    }
  }, [direction, onPageNumChange, pageNum])

  return (
    <>
      <div className="display-none sm:display-block absolute left-1/4 top-1/2 -ml-8 transition ease-in-out hover:-translate-x-2 sm:z-50 lg:left-[25%] lg:top-[calc(50%-3rem)] lg:cursor-pointer lg:p-12">
        <PageTurner onClick={() => onPageNumChange(-1)}>
          ←
        </PageTurner>
      </div>

      <div className="display-none sm:display-block absolute right-1/4 top-1/2 -mr-8 transition ease-in-out hover:translate-x-2 sm:z-50 lg:right-[25%] lg:top-[calc(50%-3rem)] lg:cursor-pointer lg:p-12">
        <PageTurner onClick={() => onPageNumChange(1)}>
          →
        </PageTurner>
      </div>

      <div className="absolute top-16 left-1/2 z-[1000] mt-2 flex -translate-x-1/2 items-center gap-4 overflow-hidden rounded-full bg-white py-2 px-5 shadow-md">
        <div className="display-block sm:display-none z-50 -translate-y-[0.5px] scale-75 text-sm transition ease-in-out hover:-translate-x-2 sm:z-0">
          <PageTurner onClick={() => onPageNumChange(-1)}>
            ←
          </PageTurner>
        </div>

        <CloseButton
          onClick={() =>
            navigate(
              returnTo
                ? decodeURIComponent(returnTo)
                : '/explore',
            )
          }
        >
          Close Tutorial
        </CloseButton>

        <div className="display-block sm:display-none z-50 -translate-y-[0.5px] scale-75 text-sm transition ease-in-out hover:translate-x-2 sm:z-0">
          <PageTurner onClick={() => onPageNumChange(1)}>
            →
          </PageTurner>
        </div>
      </div>

      <main className="relative max-h-full w-full max-w-full flex-grow  rounded-xl sm:max-h-[45rem] sm:max-w-sm">
        <div className="relative mx-12 flex h-full flex-col justify-between overflow-hidden bg-white pt-8">
          <img
            className="pointer-events-none absolute top-0 left-0 h-full w-full select-none object-contain px-4 blur-[2px]"
            src={`/resources/tutorials/${tutorialId}/${pageNum}.png`}
            alt=""
            style={{
              ...(acknowledged ? { filter: 'none' } : {}),
            }}
          />
          {pageDescriptions && (
            <div
              className="absolute bottom-0 flex h-full w-full items-center justify-center  transition-all ease-in-out"
              style={{
                zIndex: acknowledged ? 0 : 100,
                opacity: acknowledged ? 0 : 1,
              }}
            >
              <div className="w-full">
                <CloseButton
                  className="bg-error relative my-2 ml-auto mr-2 bg-red-400 text-white shadow-md"
                  onClick={() => setAcknowledged(true)}
                />
                <p className="mx-2 rounded-sm bg-white px-4 pt-4 text-sm shadow-xl">
                  {pageDescriptions.map((d, index) => (
                    <span key={index}>
                      {d}
                      <br />
                      <br />
                    </span>
                  ))}
                </p>
              </div>
            </div>
          )}
        </div>
      </main>
    </>
  )
}

export default Tutorial
