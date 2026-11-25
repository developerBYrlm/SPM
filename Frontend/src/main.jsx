import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import App from './App.jsx'
import AuthContext from './context/authContext.jsx'
import { ToastProvider } from './context/ToastContext.jsx'


createRoot(document.getElementById('root')).render(
  <ToastProvider>
    <AuthContext>
      <App />
    </AuthContext>
  </ToastProvider>
)
