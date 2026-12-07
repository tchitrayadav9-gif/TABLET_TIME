import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export function ProtectedRoute({ children }) {
  const { isAuthenticated, user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <div className="flex flex-col items-center gap-3">
          <div className="h-9 w-9 animate-spin rounded-full border-4 border-emerald-100 border-t-emerald-600" />
          <p className="text-sm text-slate-500 font-medium">Verifying your session...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated || user?.role !== 'patient') {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return children;
}
