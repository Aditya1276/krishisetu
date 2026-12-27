import { lazy, Suspense, useEffect, useState } from 'react'
import { BrowserRouter, HashRouter, Link, Navigate, Route, Routes, useNavigate } from 'react-router-dom'
import {
  Calculator,
  ChevronDown,
  CircleHelp,
  ClipboardList,
  Home,
  Sprout,
  UserRound,
  Warehouse,
  Wheat,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useDispatch, useSelector } from 'react-redux'
import { api, apiConfigured, refreshSession, setAccessToken } from './services/api'
import { clearSession, setSession } from './features/auth/authSlice'
import { LanguageSelector } from './components/LanguageSelector'
const HomePage = lazy(() => import('./pages/HomePage').then((module) => ({ default: module.HomePage })))
const CropsPage = lazy(() => import('./pages/CropsPage').then((module) => ({ default: module.CropsPage })))
const CropDetailsPage = lazy(() =>
  import('./pages/CropDetailsPage').then((module) => ({ default: module.CropDetailsPage })),
)
const AuthPage = lazy(() => import('./pages/AuthPage').then((module) => ({ default: module.AuthPage })))
const FarmerDashboard = lazy(() =>
  import('./pages/FarmerDashboard').then((module) => ({ default: module.FarmerDashboard })),
)
const CropFormPage = lazy(() =>
  import('./pages/CropFormPage').then((module) => ({ default: module.CropFormPage })),
)
const BuyerDashboard = lazy(() =>
  import('./pages/BuyerDashboard').then((module) => ({ default: module.BuyerDashboard })),
)
const RequirementsPage = lazy(() =>
  import('./pages/RequirementsPage').then((module) => ({ default: module.RequirementsPage })),
)
const NetEarningsCalculatorPage = lazy(() =>
  import('./pages/NetEarningsCalculatorPage').then((module) => ({
    default: module.NetEarningsCalculatorPage,
  })),
)
const StoragePage = lazy(() =>
  import('./pages/StoragePage').then((module) => ({ default: module.StoragePage })),
)
const StorageOwnerDashboard = lazy(() =>
  import('./pages/StorageOwnerDashboard').then((module) => ({
    default: module.StorageOwnerDashboard,
  })),
)
const currentYear = new Date().getFullYear()
const AppRouter = import.meta.env.BASE_URL === '/krishisetu/' ? HashRouter : BrowserRouter

function SiteLayout({ children }) {
  const { t } = useTranslation()
  const { user } = useSelector((state) => state.auth)
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)

  async function logout() {
    try {
      await api.post('/auth/logout')
    } finally {
      setAccessToken(null)
      dispatch(clearSession())
      navigate('/')
    }
  }

  return (
    <div className="min-h-screen bg-[#f7f7f0] text-[#20372b]">
      <header className="sticky top-0 z-40 border-b border-[#e5e9df] bg-[#fbfcf8]/95 backdrop-blur">
        <nav
          className="page-shell flex h-[76px] items-center justify-between gap-4"
          aria-label="Main navigation"
        >
          <Link className="flex shrink-0 items-center gap-2.5" to="/" aria-label="KrishiSetu home">
            <span className="grid size-10 place-items-center rounded-2xl bg-[#1d563c] text-white">
              <Sprout size={22} />
            </span>
            <span>
              <strong className="block text-lg leading-5 tracking-tight">KrishiSetu</strong>
              <span className="text-[11px] text-[#748276]">कृषि सेतु</span>
            </span>
          </Link>
          <div className="hidden items-center gap-7 text-sm font-semibold text-[#4f6355] md:flex">
            <Link className="hover:text-[#1d563c]" to="/crops">
              {t('nav.crops')}
            </Link>
            <Link className="hover:text-[#1d563c]" to="/#how-it-works">
              {t('nav.howItWorks')}
            </Link>
            <Link className="inline-flex items-center gap-1.5 hover:text-[#1d563c]" to="/requirements">
              <ClipboardList size={15} />
              Buyer requirements
            </Link>
            <Link className="inline-flex items-center gap-1.5 hover:text-[#1d563c]" to="/storage">
              <Warehouse size={15} />
              Storage
            </Link>
            <Link className="inline-flex items-center gap-1.5 hover:text-[#1d563c]" to="/calculator">
              <Calculator size={15} />
              Net earnings
            </Link>
          </div>
          <div className="flex items-center gap-2">
            <LanguageSelector />
            {user ? (
              <div className="relative">
                <button
                  onClick={() => setMenuOpen(!menuOpen)}
                  className="button-secondary !px-3"
                  aria-expanded={menuOpen}
                >
                  <span className="max-w-24 truncate">{user.name.split(' ')[0]}</span>
                  <ChevronDown size={15} />
                </button>
                {menuOpen && (
                  <div className="absolute right-0 mt-2 w-48 rounded-xl border border-[#e2e8df] bg-white p-2 shadow-lg">
                    <Link
                      onClick={() => setMenuOpen(false)}
                      className="menu-link"
                      to={
                        user.role === 'buyer'
                          ? '/buyer'
                          : user.role === 'farmer'
                            ? '/farmer'
                            : user.role === 'storage_owner'
                              ? '/storage/owner'
                              : '/crops'
                      }
                    >
                      My dashboard
                    </Link>
                    <button className="menu-link w-full text-left" onClick={logout}>
                      Sign out
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <Link className="button-primary !px-4 !py-2.5" to="/login">
                {t('nav.signIn')}
              </Link>
            )}
          </div>
        </nav>
      </header>
      {!apiConfigured && (
        <div className="border-b border-[#e7d9ae] bg-[#fff9e8] px-4 py-3 text-center text-sm text-[#715d2d]">
          Preview mode: marketplace examples are sample data. Sign-in and live marketplace actions are
          unavailable until the API is connected.
        </div>
      )}
      <main>{children}</main>
      <footer className="mt-20 border-t border-[#e4e9df] bg-white">
        <div className="page-shell grid gap-8 py-10 sm:grid-cols-2 md:grid-cols-4">
          <div className="sm:col-span-2">
            <div className="flex items-center gap-2 font-bold">
              <Sprout size={20} className="text-[#398356]" />
              KrishiSetu <span className="font-normal text-[#77847a]">कृषि सेतु</span>
            </div>
            <p className="mt-2 text-sm font-semibold text-[#45634e]">{t('brandTagline')}</p>
            <p className="mt-2 max-w-sm text-sm leading-6 text-[#6f7d72]">{t('footer.tagline')}</p>
          </div>
          <div>
            <h2 className="font-bold">{t('footer.explore')}</h2>
            <Link className="footer-link" to="/crops">
              {t('nav.crops')}
            </Link>
            <Link className="footer-link" to="/requirements">
              Buyer requirements
            </Link>
            <Link className="footer-link" to="/calculator">
              Net earnings calculator
            </Link>
          </div>
          <div>
            <h2 className="font-bold">{t('footer.support')}</h2>
            <Link className="footer-link" to="/#how-it-works">
              {t('nav.howItWorks')}
            </Link>
            <Link className="footer-link" to="/contact">
              Contact
            </Link>
          </div>
          <div className="border-t border-[#edf0e9] pt-5 text-xs text-[#829087] sm:col-span-2 md:col-span-4">
            © {currentYear} KrishiSetu. Crop details and expected prices are provided by farmers and are not
            independently verified.
          </div>
        </div>
      </footer>
      <div className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-[#e3e8df] bg-white/95 py-2 text-[11px] font-semibold text-[#526657] backdrop-blur md:hidden">
        <Link className="grid justify-items-center gap-1" to="/">
          <Home size={18} />
          Home
        </Link>
        <Link className="grid justify-items-center gap-1" to="/crops">
          <Wheat size={18} />
          Crops
        </Link>
        <Link className="grid justify-items-center gap-1" to="/storage">
          <Warehouse size={18} />
          Storage
        </Link>
        <Link
          className="grid justify-items-center gap-1"
          to={
            user?.role === 'buyer'
              ? '/buyer'
              : user?.role === 'farmer'
                ? '/farmer'
                : user?.role === 'storage_owner'
                  ? '/storage/owner'
                  : '/login'
          }
        >
          <UserRound size={18} />
          Account
        </Link>
      </div>
    </div>
  )
}

function ProtectedRoute({ children, role }) {
  const { user, loading } = useSelector((state) => state.auth)
  if (loading) return <div className="page-shell py-24 text-center text-[#64756a]">Loading your account…</div>
  if (!user) return <Navigate to="/login" replace />
  if (role && user.role !== role) return <Navigate to="/crops" replace />
  return children
}

function AppRoutes() {
  const dispatch = useDispatch()
  const [restoring, setRestoring] = useState(true)

  useEffect(() => {
    let active = true
    if (!apiConfigured) {
      dispatch(clearSession())
      setRestoring(false)
      return () => {
        active = false
      }
    }
    refreshSession()
      .then((session) => {
        if (!active) return
        dispatch(setSession(session))
      })
      .catch(() => {
        if (active) dispatch(clearSession())
      })
      .finally(() => {
        if (active) setRestoring(false)
      })
    return () => {
      active = false
    }
  }, [dispatch])

  if (restoring)
    return (
      <div className="grid min-h-screen place-items-center bg-[#f7f7f0] text-sm text-[#64756a]">
        Getting KrishiSetu ready…
      </div>
    )

  return (
    <AppRouter>
      <SiteLayout>
        <Suspense
          fallback={<div className="page-shell py-24 text-center text-sm text-[#64756a]">Loading page…</div>}
        >
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/crops" element={<CropsPage />} />
            <Route path="/crops/:id" element={<CropDetailsPage />} />
            <Route path="/login" element={<AuthPage mode="login" />} />
            <Route path="/register" element={<AuthPage mode="register" />} />
            <Route path="/requirements" element={<RequirementsPage />} />
            <Route path="/calculator" element={<NetEarningsCalculatorPage />} />
            <Route path="/storage" element={<StoragePage />} />
            <Route
              path="/farmer"
              element={
                <ProtectedRoute role="farmer">
                  <FarmerDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/buyer"
              element={
                <ProtectedRoute role="buyer">
                  <BuyerDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/farmer/crops/new"
              element={
                <ProtectedRoute role="farmer">
                  <CropFormPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/storage/owner"
              element={
                <ProtectedRoute role="storage_owner">
                  <StorageOwnerDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/contact"
              element={
                <div className="page-shell min-h-[440px] py-24 text-center">
                  <h1 className="text-3xl font-bold">Contact</h1>
                  <p className="mx-auto mt-3 max-w-xl leading-7 text-[#718075]">
                    Support contact details will be published before public launch. This development MVP does
                    not yet provide a monitored support channel.
                  </p>
                  <Link className="button-primary mt-6" to="/">
                    Back to home
                  </Link>
                </div>
              }
            />
            <Route
              path="*"
              element={
                <div className="page-shell py-24 text-center">
                  <CircleHelp className="mx-auto text-[#568365]" size={38} />
                  <h1 className="mt-4 text-2xl font-bold">Page not found</h1>
                  <Link className="button-primary mt-5" to="/">
                    Go home
                  </Link>
                </div>
              }
            />
          </Routes>
        </Suspense>
      </SiteLayout>
    </AppRouter>
  )
}

export default function App() {
  return <AppRoutes />
}
