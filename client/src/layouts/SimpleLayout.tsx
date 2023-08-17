import { cn } from 'src/utils'
import useAuth from '../hooks/useAuth'
import logo from '../logo.svg'
import { Link } from 'react-router-dom'

const SimpleLayout: React.FC<
  React.PropsWithChildren<JSX.IntrinsicElements['div']>
> = ({ children, className }) => {
  const { logout, login, isLoading, isLoggedIn } = useAuth()

  if (isLoading) return <div></div>

  return (
    <div
      className={cn(
        'absolute flex h-full max-h-[100vh] min-h-screen w-full flex-col items-center justify-center overflow-hidden bg-white p-0 md:bg-white',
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
    </div>
  )
}

export default SimpleLayout
