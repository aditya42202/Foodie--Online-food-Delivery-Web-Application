import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function ProtectedRoute({ children, role = null }) {
  const location = useLocation();
  const { user, loading } = useAuth();

  if (loading) return <main className="wrapper account-page"><p role="status">Checking your account…</p></main>;
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  if (role && user.role !== role) {
    const destination = user.role === 'admin' ? '/admin'
      : user.role === 'delivery_partner' ? '/delivery/dashboard'
        : user.role === 'restaurant_owner' ? '/restaurant/dashboard'
          : '/dashboard';
    return <Navigate to={destination} replace />;
  }

  return children;
}
