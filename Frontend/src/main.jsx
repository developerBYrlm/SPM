import { createRoot } from 'react-dom/client'
import isPropValid from '@emotion/is-prop-valid'
import { StyleSheetManager } from 'styled-components'

import App from './App.jsx'
import AuthContext from './context/authContext.jsx'
import { ToastProvider } from './context/ToastContext.jsx'

const shouldForwardProp = (propName, target) => {
  if (typeof target === 'string') {
    return isPropValid(propName)
  }
  return true
}

createRoot(document.getElementById('root')).render(
  <StyleSheetManager shouldForwardProp={shouldForwardProp}>
    <ToastProvider>
      <AuthContext>
        <App />
      </AuthContext>
    </ToastProvider>
  </StyleSheetManager>
)
