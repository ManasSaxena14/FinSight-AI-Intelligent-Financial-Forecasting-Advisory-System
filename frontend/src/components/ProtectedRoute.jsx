import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Kolam from './Kolam';

export function FullScreenLoader() {
  return (
    <div className="grid min-h-dvh place-items-center bg-ground" role="status">
      <div className="flex flex-col items-center gap-5">
        <Kolam cols={4} rows={3} running stroke={3.4} className="w-32 text-link drop-shadow-[0_0_14px_rgb(95_207_168/0.45)]" />
        <p className="text-[15px] text-fg-muted">Loading FinSight</p>
      </div>
    </div>
  );
}

export default function ProtectedRoute() {
  const { token, isLoading } = useAuth();
  if (isLoading) return <FullScreenLoader />;
  if (!token) return <Navigate to="/welcome" replace />;
  return <Outlet />;
}
