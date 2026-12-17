import { Suspense, lazy, useEffect, useState } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import type { ReactNode } from 'react';
import { Layout } from './components/Layout';
import { Splash } from './components/Splash';
import { useAuth } from './lib/auth';
import { LoadingState } from './components/ui/feedback';
import { Landing } from './pages/Landing';
import { Login } from './pages/Login';
import { Register } from './pages/Register';
import { NotFound } from './pages/NotFound';

// Heavy pages are lazy-loaded so no single emitted chunk exceeds ~96 KB
// (the Vercel connector uploads one file per CLI call, capped at ~128 KB
// per argument). Landing / Login / Register stay eager — they are the entry.
const MyOrders = lazy(() =>
  import('./pages/MyOrders').then((m) => ({ default: m.MyOrders })),
);
const NewOrder = lazy(() =>
  import('./pages/NewOrder').then((m) => ({ default: m.NewOrder })),
);
const OrderDetail = lazy(() =>
  import('./pages/OrderDetail').then((m) => ({ default: m.OrderDetail })),
);
const Profile = lazy(() =>
  import('./pages/Profile').then((m) => ({ default: m.Profile })),
);
const AdminLayout = lazy(() =>
  import('./pages/admin/AdminLayout').then((m) => ({ default: m.AdminLayout })),
);
const AdminDashboard = lazy(() =>
  import('./pages/admin/AdminDashboard').then((m) => ({ default: m.AdminDashboard })),
);
const AdminOrders = lazy(() =>
  import('./pages/admin/AdminOrders').then((m) => ({ default: m.AdminOrders })),
);
const AdminOrderDetail = lazy(() =>
  import('./pages/admin/AdminOrderDetail').then((m) => ({ default: m.AdminOrderDetail })),
);
const AdminStudents = lazy(() =>
  import('./pages/admin/AdminStudents').then((m) => ({ default: m.AdminStudents })),
);
const AdminPricing = lazy(() =>
  import('./pages/admin/AdminPricing').then((m) => ({ default: m.AdminPricing })),
);
const AdminPayments = lazy(() =>
  import('./pages/admin/AdminPayments').then((m) => ({ default: m.AdminPayments })),
);
const AdminSettings = lazy(() =>
  import('./pages/admin/AdminSettings').then((m) => ({ default: m.AdminSettings })),
);
const AdminLocations = lazy(() =>
  import('./pages/admin/AdminLocations').then((m) => ({ default: m.AdminLocations })),
);

function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <LoadingState label="Checking your session…" />;
  if (!user) return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  return <>{children}</>;
}

function RequireStudent({ children }: { children: ReactNode }) {
  const { isStudent } = useAuth();
  if (!isStudent) return <Navigate to="/" replace />;
  return <>{children}</>;
}

function RequireAdmin({ children }: { children: ReactNode }) {
  const { isAdmin, loading } = useAuth();
  if (loading) return <LoadingState label="Checking your session…" />;
  if (!isAdmin) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

export default function App() {
  // PETRO splash (Stitch 01) — shown briefly on app boot, then the app.
  const [splash, setSplash] = useState(true);
  useEffect(() => {
    const t = window.setTimeout(() => setSplash(false), 1000);
    return () => window.clearTimeout(t);
  }, []);

  return (
    <>
      {splash && <Splash />}
      <Suspense fallback={<LoadingState label="Loading page…" />}>
      <Routes>
      <Route element={<Layout />}>
        <Route index element={<Landing />} />
        <Route path="login" element={<Login />} />
        <Route path="register" element={<Register />} />

        <Route
          path="orders"
          element={
            <RequireAuth>
              <RequireStudent>
                <MyOrders />
              </RequireStudent>
            </RequireAuth>
          }
        />
        <Route
          path="orders/:id"
          element={
            <RequireAuth>
              <OrderDetail />
            </RequireAuth>
          }
        />
        <Route
          path="order/new"
          element={
            <RequireAuth>
              <RequireStudent>
                <NewOrder />
              </RequireStudent>
            </RequireAuth>
          }
        />
        <Route
          path="profile"
          element={
            <RequireAuth>
              <Profile />
            </RequireAuth>
          }
        />

        <Route
          path="admin"
          element={
            <RequireAuth>
              <RequireAdmin>
                <AdminLayout />
              </RequireAdmin>
            </RequireAuth>
          }
        >
          <Route index element={<AdminDashboard />} />
          <Route path="orders" element={<AdminOrders />} />
          <Route path="orders/:id" element={<AdminOrderDetail />} />
          <Route path="students" element={<AdminStudents />} />
          <Route path="pricing" element={<AdminPricing />} />
          <Route path="payments" element={<AdminPayments />} />
          <Route path="locations" element={<AdminLocations />} />
          <Route path="settings" element={<AdminSettings />} />
        </Route>

        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
    </Suspense>
    </>
  );
}
