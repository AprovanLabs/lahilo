import React from 'react'
import ReactDOM from 'react-dom/client'
import {
  Route,
  BrowserRouter,
  Routes,
  Navigate,
} from 'react-router-dom'

import { Amplify } from 'aws-amplify'
import './index.css'
import ReaderPage from './pages/reader/ReaderPage'
import ExplorePage from './pages/explore/ExplorePage'
import useSession from './hooks/useSession'
import useAuth from './hooks/useAuth'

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
    <BrowserRouter>
      <Routes>
        <Route
          path="/reader/:documentId"
          element={<ReaderPage />}
        />
        <Route path="/explore" element={<ExplorePage />} />
        {session.documentId && (
          <Route
            path="*"
            element={
              <Navigate
                to={`/reader/${session.documentId}`}
              />
            }
          />
        )}
        <Route
          path="*"
          element={<Navigate to={'/explore'} />}
        />
      </Routes>
    </BrowserRouter>
  )
}

root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
