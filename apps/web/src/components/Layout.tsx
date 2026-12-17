import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { BottomNav } from './BottomNav';
import { MaterialSymbol } from './MaterialSymbol';

const TAB_ROUTES = ['/', '/orders', '/profile'];

function isTabRoute(pathname: string): boolean {
  if (TAB_ROUTES.includes(pathname)) return true;
  return pathname.startsWith('/orders/');
}

/**
 * App shell — Stitch project mobile shell.
 *
 * The student app is a centred 390px column (the project's 390x884
 * viewport) on every width. The bottom navigation dock appears only on the
 * four main tab screens (Home, Orders list/detail, History, Profile) and
 * never on the order-flow, auth or landing screens.
 *
 * The project has no admin screens, so /admin keeps a wider shell with a
 * minimal header (logout lives there) while its colours and type scale
 * follow the same tokens.
 */
export function Layout() {
  const { user, logout, isStudent } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const isAdminRoute = location.pathname.startsWith('/admin');
  const showNav = isStudent && !isAdminRoute && isTabRoute(location.pathname);

  if (isAdminRoute) {
    return (
      <div className="min-h-screen bg-light-surface font-body text-main-text antialiased">
        <div className="mx-auto w-full max-w-6xl px-4 py-6">
          <header className="mb-6 flex items-center justify-between">
            <span className="font-label text-label-md uppercase tracking-widest text-main-text">
              Petro · Admin
            </span>
            {user && (
              <button
                type="button"
                onClick={() => {
                  logout();
                  navigate('/', { replace: true });
                }}
                className="inline-flex min-h-10 items-center gap-2 rounded bg-light-grey px-3.5 py-2 font-label text-label-md text-main-text transition-colors duration-state-change hover:bg-light-surface-container"
              >
                <MaterialSymbol name="logout" size={18} />
                Log out
              </button>
            )}
          </header>
          <Outlet />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-light-surface font-body text-main-text antialiased">
      <div
        className={`relative mx-auto flex min-h-screen w-full max-w-[390px] flex-col justify-between bg-light-surface px-page-margin pt-6 ${
          showNav ? 'pb-28' : 'pb-8'
        }`}
      >
        <main className="flex flex-1 flex-col">
          <Outlet />
        </main>
        {showNav && <BottomNav />}
      </div>
    </div>
  );
}
