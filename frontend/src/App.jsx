import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';

// Where each role lands after login or when visiting "/".
const HOME_BY_ROLE = {
  admin: '/admin',
  user: '/stores',
  owner: '/owner',
};

/** Shows children only to logged-in users whose role is in `roles`. */
function ProtectedRoute({ roles, children }) {
  const { user, loading } = useAuth();

  if (loading) return <p className="status">Loading…</p>;
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) {
    return <Navigate to={HOME_BY_ROLE[user.role] || '/login'} replace />;
  }
  return children;
}

// Temporary stand-in until each page is built.
function PagePlaceholder({ title }) {
  return (
    <main className="page">
      <h1>{title}</h1>
      <p>This page is scheduled for the next build step.</p>
    </main>
  );
}

export default function App() {
  const { user } = useAuth();

  return (
    <Routes>
      <Route
        path="/"
        element={<Navigate to={user ? HOME_BY_ROLE[user.role] : '/login'} replace />}
      />
      <Route path="/login" element={<PagePlaceholder title="Login" />} />
      <Route path="/register" element={<PagePlaceholder title="Register" />} />

      <Route
        path="/admin"
        element={
          <ProtectedRoute roles={['admin']}>
            <PagePlaceholder title="Administrator dashboard" />
          </ProtectedRoute>
        }
      />
      <Route
        path="/stores"
        element={
          <ProtectedRoute roles={['user']}>
            <PagePlaceholder title="Browse stores" />
          </ProtectedRoute>
        }
      />
      <Route
        path="/owner"
        element={
          <ProtectedRoute roles={['owner']}>
            <PagePlaceholder title="Store owner dashboard" />
          </ProtectedRoute>
        }
      />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
