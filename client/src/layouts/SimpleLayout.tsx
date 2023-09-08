import { cn } from 'src/utils'
import useAuth from '../hooks/useAuth'
import logo from '../logo.svg'
import { Link } from 'react-router-dom'
import { FEEDBACK_FORM_URL } from 'src/constants'

const SimpleLayout: React.FC<
  React.PropsWithChildren<JSX.IntrinsicElements['div']> & {
    footer?: React.ReactNode
    simple?: boolean
  }
> = ({ children, footer, className, simple = false }) => {
  const { logout, login, isLoading, isLoggedIn } = useAuth()

  if (isLoading) return <div></div>

  return (
    <div
      className={cn(
        'absolute flex h-full max-h-[100vh] min-h-screen w-full flex-col items-center justify-center overflow-x-hidden bg-white p-0 md:bg-white',
        className,
      )}
    >
      <header className="mb-4 h-12 w-full select-none">
        <img
          src={logo}
          alt="Lahilo"
          className="mx-auto mt-4 h-8"
        />
        {!isLoggedIn && (
          <button
            className="absolute top-4 right-4 text-slate-800 transition-all ease-out hover:text-slate-600"
            onClick={login}
          >
            Sign In
          </button>
        )}
        {isLoggedIn && (
          <button
            className="absolute top-4 right-4 text-slate-800 transition-all ease-out hover:text-slate-600"
            onClick={logout}
          >
            Logout
          </button>
        )}
        <Link to="/explore">
          <button className="absolute top-4 left-4 text-slate-800 transition-all ease-out hover:text-slate-600">
            Explore
          </button>
        </Link>
      </header>

      {children}

      {!simple && (
        <section className="mt-auto flex min-h-[10rem] w-full max-w-sm flex-col items-center justify-end">
          <div className="align-center flex w-full justify-around gap-2">
            {footer}
            <Link
              className="flex items-center border-b border-b-transparent text-sm transition-all ease-in-out hover:border-b hover:border-b-slate-500"
              to={`/tutorials/reader?returnTo=${encodeURIComponent(
                window.location.pathname,
              )}`}
            >
              Tutorial
            </Link>
            <Link
              className="flex items-center border-b border-b-transparent text-sm transition-all ease-in-out hover:border-b hover:border-b-slate-500"
              to={`/tutorials/install-app?returnTo=${encodeURIComponent(
                window.location.pathname,
              )}`}
            >
              Install as an App
            </Link>
          </div>

          <Link
            to={FEEDBACK_FORM_URL!}
            target="_blank"
            className="w-full"
          >
            <p className="mt-4 flex w-full justify-center gap-2 rounded-t-sm border-2 border-slate-50 border-b-transparent bg-slate-50 px-4 pt-4 pb-3 text-center text-sm text-slate-500 transition-all ease-in-out hover:gap-4 hover:border-2 hover:border-slate-500 hover:border-b-transparent hover:text-slate-600">
              <span>Submit Feedback</span>→
            </p>
          </Link>
        </section>
      )}
    </div>
  )
}

export default SimpleLayout
