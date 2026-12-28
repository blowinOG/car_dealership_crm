import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router-dom';
import { CookieBanner } from './components/CookieBanner';
import { Navbar } from './components/Navbar';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { AuthPage } from './pages/AuthPage';
import { CatalogPage } from './pages/CatalogPage';
import { ClientCabinetPage } from './pages/ClientCabinetPage';
import { ConsentPage } from './pages/ConsentPage';
import { ManagerCrmPage } from './pages/ManagerCrmPage';
import { PrivacyPolicyPage } from './pages/PrivacyPolicyPage';
import { RopAnalyticsPage } from './pages/RopAnalyticsPage';
import { TermsPage } from './pages/TermsPage';
import { VehicleDetailPage } from './pages/VehicleDetailPage';

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
            <Navbar />
            <main className="flex-1 max-w-[1380px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
              <Routes>
                <Route path="/" element={<CatalogPage />} />
                <Route path="/vehicles/:vin" element={<VehicleDetailPage />} />
                <Route path="/auth" element={<AuthPage />} />
                <Route path="/privacy" element={<PrivacyPolicyPage />} />
                <Route path="/terms" element={<TermsPage />} />
                <Route path="/consent" element={<ConsentPage />} />

                <Route
                  path="/cabinet"
                  element={
                    <ProtectedRoute allowedRoles={['client']}>
                      <ClientCabinetPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/crm"
                  element={
                    <ProtectedRoute allowedRoles={['manager', 'rop']}>
                      <ManagerCrmPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/analytics"
                  element={
                    <ProtectedRoute allowedRoles={['rop']}>
                      <RopAnalyticsPage />
                    </ProtectedRoute>
                  }
                />

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </main>

            <footer className="border-t border-slate-200/80 bg-white/80">
              <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs text-slate-500">
                <div className="space-y-1">
                  <p className="font-semibold text-slate-700">
                    Car DealerShip CRM • Учебный проект (ФГБОУ ВО «ВятГУ», 2026)
                  </p>
                  <p>
                    Владелец сайта: Чудиновских А.В., гр. ИВТб-3303-05-00 • г. Киров, ул. Московская, д. 36 •{' '}
                    <span className="font-mono text-slate-600">chudinovskikh.av@vyatsu.local</span>
                  </p>
                </div>

                <nav className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                  <Link to="/privacy" className="hover:text-blue-600 underline transition-colors">
                    Политика конфиденциальности
                  </Link>
                  <Link to="/consent" className="hover:text-blue-600 underline transition-colors">
                    Согласие на обработку ПДн
                  </Link>
                  <Link to="/terms" className="hover:text-blue-600 underline transition-colors">
                    Пользовательское соглашение
                  </Link>
                  <button
                    type="button"
                    onClick={() => window.dispatchEvent(new Event('open-cookie-settings'))}
                    className="hover:text-blue-600 underline transition-colors"
                  >
                    Настройки cookies
                  </button>
                </nav>
              </div>
            </footer>

            <CookieBanner />
          </div>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}
