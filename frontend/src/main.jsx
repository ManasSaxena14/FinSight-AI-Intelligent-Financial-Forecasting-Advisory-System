import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { AuthProvider } from './context/AuthContext'
import ErrorBoundary from './components/ErrorBoundary'
import BackendGate from './components/BackendGate'
import { redirectToWelcomeOnEntry } from './lib/backend'

redirectToWelcomeOnEntry()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      {/* Public pages render at once. Routes that use the API wait for /api/health. */}
      <BackendGate>
        <AuthProvider>
          <App />
        </AuthProvider>
      </BackendGate>
    </ErrorBoundary>
  </StrictMode>,
)
