import React, { useEffect } from 'react'
import ReactDOM from 'react-dom/client'
import {
  Route,
  BrowserRouter,
  Routes,
  Navigate,
  useLocation,
} from 'react-router-dom'
import {
  QueryClient,
  QueryClientProvider,
  useQueryClient,
} from '@tanstack/react-query'
import { Amplify } from 'aws-amplify'

import ReaderPage from './pages/reader/ReaderPage'
import ExplorePage from './pages/explore/ExplorePage'
import { useLatestSession } from './hooks/useSession'
import useAuth from './hooks/useAuth'
import * as serviceWorkerRegistration from './serviceWorkerRegistration'
import './index.css'
import OrgPage from './pages/orgs/:orgId/OrgPage'
import OrgSignUpPage from './pages/orgs/:orgId/signUp'
import ReaderTutorial from './pages/tutorials/reader/ReaderTutorial'
import InstallAppTutorial from './pages/tutorials/installApp/InstallAppTutorial'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: Infinity,
      refetchOnMount: false,
      refetchOnWindowFocus: false,
      retry: 2,
      // retry: false,
    },
  },
})

Amplify.configure({
  Auth: {
    region: process.env.REACT_APP_AWS_REGION,
    userPoolId: process.env.REACT_APP_USER_POOL_ID,
    userPoolWebClientId:
      process.env.REACT_APP_COGNITO_CLIENT_ID,
    oauth: {
      domain: `${process.env.REACT_APP_COGNITO_DOMAIN_NAME}.auth.${process.env.REACT_APP_AWS_REGION}.amazoncognito.com`,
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
  const { latestSession } = useLatestSession()
  const { isLoading } = useAuth()
  const { pathname } = useLocation()
  const queryClient = useQueryClient()

  // Remove cached sessions when navigating away from the 'reader'
  useEffect(() => {
    if (pathname?.indexOf('/reader') === 0) return
    queryClient.invalidateQueries(['session'])
  }, [pathname, queryClient])

  if (isLoading) return <div></div>

  return (
    <Routes>
      <Route
        path="/reader/:documentId"
        element={<ReaderPage />}
      />

      <Route path="/explore" element={<ExplorePage />} />

      {latestSession?.documentId && (
        <Route
          path="*"
          element={
            <Navigate
              to={`/reader/${latestSession.documentId}`}
            />
          }
        />
      )}

      <Route path="/orgs/:orgId">
        <Route index element={<OrgPage />} />
        <Route
          path="sign-up/:code"
          element={<OrgSignUpPage />}
        />
      </Route>

      <Route path="/tutorials">
        <Route path="reader" element={<ReaderTutorial />} />
        <Route
          path="install-app"
          element={<InstallAppTutorial />}
        />
      </Route>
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

serviceWorkerRegistration.unregister()
