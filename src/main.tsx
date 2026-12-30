import '@fontsource/barlow/400.css'
import '@fontsource/barlow/600.css'
import '@fontsource/saira-extra-condensed/600.css'
import '@fontsource/saira-extra-condensed/800.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './index.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
