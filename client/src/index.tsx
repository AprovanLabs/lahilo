import React from 'react'
import ReactDOM from 'react-dom/client'
import './index.css'
import App from './App'

import { initializeApp } from 'firebase/app'

// Use your config values here.
initializeApp({
  apiKey: 'AIzaSyAKSsrok4g2gdh-_0ZHTp05ep2VkkeBCyE',
  authDomain: 'la-hilo.firebaseapp.com',
  projectId: 'la-hilo',
  storageBucket: 'la-hilo.appspot.com',
  messagingSenderId: '863427711673',
  appId: '1:863427711673:web:afb5016663b5e7893dc168',
  measurementId: 'G-9JG8XSFWY8',
})

const root = ReactDOM.createRoot(
  document.getElementById('root') as HTMLElement,
)
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
