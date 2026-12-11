import React, { Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import ProtectedRoute, { FullScreenLoader } from './components/ProtectedRoute';
import { RequireBackend } from './components/BackendGate';

// The signed-in shell (navigation, chatbot, charts) loads only once a signed-in page opens.
const Layout = React.lazy(() => import('./components/Layout'));
const Landing = React.lazy(() => import('./pages/Landing'));
const Login = React.lazy(() => import('./pages/Login'));
const Register = React.lazy(() => import('./pages/Register'));
const Dashboard = React.lazy(() => import('./pages/Dashboard'));
const AddExpense = React.lazy(() => import('./pages/AddExpense'));
const Analytics = React.lazy(() => import('./pages/Analytics'));
const Advisor = React.lazy(() => import('./pages/Advisor'));
const Plans = React.lazy(() => import('./pages/Plans'));
const Profile = React.lazy(() => import('./pages/Profile'));
const Goals = React.lazy(() => import('./pages/Goals'));
const HowItWorks = React.lazy(() => import('./pages/HowItWorks'));

function App() {
  return (
    <BrowserRouter>
      <Toaster
        position="top-center"
        toastOptions={{
          duration: 3500,
          style: {
            background: '#181e2b',
            color: '#f4f6fa',
            border: '1px solid #3a4559',
            borderRadius: '12px',
            padding: '10px 16px',
            fontSize: '15px',
            fontFamily: 'Anek, system-ui, sans-serif',
            boxShadow: '0 18px 40px -14px rgba(0,0,0,0.8)',
          },
          success: { iconTheme: { primary: '#5fcfa8', secondary: '#181e2b' } },
          error: { iconTheme: { primary: '#f07a7a', secondary: '#181e2b' } },
        }}
      />
      <Suspense fallback={<FullScreenLoader />}>
        <Routes>
          <Route path="/welcome" element={<Landing />} />

          {/* Everything below talks to the API, so it waits for the server to be awake. */}
          <Route element={<RequireBackend />}>
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />

            <Route element={<ProtectedRoute />}>
              <Route element={<Layout />}>
                <Route path="/" element={<Suspense fallback={null}><Dashboard /></Suspense>} />
                <Route path="/add-expense" element={<Suspense fallback={null}><AddExpense /></Suspense>} />
                <Route path="/analytics" element={<Suspense fallback={null}><Analytics /></Suspense>} />
                <Route path="/advisor" element={<Suspense fallback={null}><Advisor /></Suspense>} />
                <Route path="/plans" element={<Suspense fallback={null}><Plans /></Suspense>} />
                <Route path="/profile" element={<Suspense fallback={null}><Profile /></Suspense>} />
                <Route path="/goals" element={<Suspense fallback={null}><Goals /></Suspense>} />
                <Route path="/how-it-works" element={<Suspense fallback={null}><HowItWorks /></Suspense>} />
              </Route>
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}

export default App;
