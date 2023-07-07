import React from 'react'
import ReactDOM from 'react-dom/client'
import {
  Route,
  BrowserRouter,
  Routes,
  Navigate,
} from 'react-router-dom'
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from '@tanstack/react-query'
import { Amplify } from 'aws-amplify'

import ReaderPage from './pages/reader/ReaderPage'
import ExplorePage from './pages/explore/ExplorePage'
import useSession from './hooks/useSession'
import useAuth from './hooks/useAuth'
import './index.css'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: Infinity,
      refetchOnMount: false,
      refetchOnWindowFocus: false,
    },
  },
})

Amplify.configure({
  Auth: {
    region: process.env.REACT_APP_AWS_REGION,
    userPoolId: process.env.REACT_APP_USER_POOL_ID,
    userPoolWebClientId: process.env.REACT_APP_SC_CLIENT_ID,
    oauth: {
      domain: `${process.env.REACT_APP_SC_DOMAIN_NAME}.auth.${process.env.REACT_APP_AWS_REGION}.amazoncognito.com`,
      scope: ['openid', 'aws.cognito.signin.user.admin'],
      redirectSignIn: process.env.REACT_APP_UI_URL,
      redirectSignOut: process.env.REACT_APP_UI_URL,
      responseType: 'code',
    },
  },
})

const root = ReactDOM.createRoot(
  document.getElementById('root') as HTMLElement,
)

const App = () => {
  const { session } = useSession()
  const { isLoading, user } = useAuth()

  if (isLoading || !user) return <div></div>

  return (
    <Routes>
      <Route
        path="/reader/:documentId"
        element={<ReaderPage />}
      />
      <Route path="/explore" element={<ExplorePage />} />
      {session?.documentId && (
        <Route
          path="*"
          element={
            <Navigate
              to={`/reader/${session.documentId}sadf`}
            />
          }
        />
      )}
      <Route
        path="*"
        element={<Navigate to={'/explore'} />}
      />
    </Routes>
  )
}

root.render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </QueryClientProvider>
  </React.StrictMode>,
)
