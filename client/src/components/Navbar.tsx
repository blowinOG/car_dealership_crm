import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Car, LayoutDashboard, LogIn, LogOut, Menu, ShieldCheck, User, UserPlus, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const ROLE_LABELS: Record<string, string> = {
  client: 'Клиент',
  manager: 'Менеджер',
  rop: 'Руководитель (РОП)',
};

const ROLE_BADGE_CLASSES: Record<string, string> = {
  client: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  manager: 'bg-blue-50 text-blue-700 border-blue-200',
  rop: 'bg-indigo-50 text-indigo-700 border-indigo-200',
};

export function Navbar() {
  const { isAuthenticated, user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = () => {
    logout();
    setMobileOpen(false);
    navigate('/');
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm transition-all ${
      isActive
        ? 'bg-blue-50 text-blue-700 font-semibold border border-blue-200/70'
        : 'font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100/80 border border-transparent'
    }`;

  const avatarLetter = (user?.loginOrPhone?.[0] || 'U').toUpperCase();
  const roleBadgeClass =
    (user?.role && ROLE_BADGE_CLASSES[user.role]) ||
    'bg-slate-100 text-slate-700 border-slate-200';

  return (
    <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-md border-b border-slate-200/80">
      <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Логотип */}
          <Link to="/" className="flex items-center gap-2.5 group">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-sm shadow-blue-600/25 flex items-center justify-center group-hover:scale-105 transition-transform">
              <Car className="w-5 h-5" />
            </div>
            <div className="flex items-center">
              <span className="font-bold text-base tracking-tight text-slate-900">
                Car DealerShip
              </span>
              <span className="ml-1.5 text-[11px] font-bold px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200/80">
                CRM
              </span>
            </div>
          </Link>

          {/* Десктоп-навигация */}
          <nav className="hidden md:flex items-center gap-1.5">
            <NavLink to="/" end className={navLinkClass}>
              <Car className="w-4 h-4" />
              Витрина авто
            </NavLink>

            {user?.role === 'client' && (
              <NavLink to="/cabinet" className={navLinkClass}>
                <User className="w-4 h-4" />
                Личный кабинет
              </NavLink>
            )}

            {(user?.role === 'manager' || user?.role === 'rop') && (
              <NavLink to="/crm" className={navLinkClass}>
                <LayoutDashboard className="w-4 h-4" />
                CRM и Канбан
              </NavLink>
            )}

            {user?.role === 'rop' && (
              <NavLink to="/analytics" className={navLinkClass}>
                <ShieldCheck className="w-4 h-4" />
                Аналитика РОП
              </NavLink>
            )}
          </nav>

          {/* Профиль / Вход */}
          <div className="hidden md:flex items-center gap-3">
            {isAuthenticated && user ? (
              <>
                <div className="flex items-center gap-2.5 pl-2 pr-1 py-1 rounded-2xl bg-slate-50 border border-slate-200/80">
                  <div className="w-8 h-8 rounded-xl bg-blue-600 text-white text-xs font-bold flex items-center justify-center shadow-sm">
                    {avatarLetter}
                  </div>
                  <div className="pr-2">
                    <p className="text-xs font-semibold text-slate-900 leading-tight">
                      {user.loginOrPhone}
                    </p>
                    <span
                      className={`inline-block mt-0.5 text-[10px] font-semibold px-1.5 py-0.2 rounded-md border ${roleBadgeClass}`}
                    >
                      {ROLE_LABELS[user.role] ?? user.role}
                    </span>
                  </div>
                </div>
                <button onClick={handleLogout} className="btn-secondary py-2 px-3">
                  <LogOut className="w-4 h-4" />
                  Выйти
                </button>
              </>
            ) : (
              <div className="flex items-center gap-2">
                <Link to="/auth?mode=register" className="btn-secondary py-2 px-3.5">
                  <UserPlus className="w-4 h-4 text-blue-600" />
                  Регистрация
                </Link>
                <Link to="/auth?mode=login" className="btn-primary py-2 px-4">
                  <LogIn className="w-4 h-4" />
                  Войти
                </Link>
              </div>
            )}
          </div>

          {/* Кнопка мобильного меню */}
          <button
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden p-2 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
            aria-label="Меню"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Мобильное меню */}
      {mobileOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-2 shadow-lg">
          <div className="flex flex-col gap-1">
            <NavLink to="/" end className={navLinkClass} onClick={() => setMobileOpen(false)}>
              <Car className="w-4 h-4" />
              Витрина авто
            </NavLink>
            {user?.role === 'client' && (
              <NavLink
                to="/cabinet"
                className={navLinkClass}
                onClick={() => setMobileOpen(false)}
              >
                <User className="w-4 h-4" />
                Личный кабинет
              </NavLink>
            )}
            {(user?.role === 'manager' || user?.role === 'rop') && (
              <NavLink to="/crm" className={navLinkClass} onClick={() => setMobileOpen(false)}>
                <LayoutDashboard className="w-4 h-4" />
                CRM и Канбан
              </NavLink>
            )}
            {user?.role === 'rop' && (
              <NavLink
                to="/analytics"
                className={navLinkClass}
                onClick={() => setMobileOpen(false)}
              >
                <ShieldCheck className="w-4 h-4" />
                Аналитика РОП
              </NavLink>
            )}
          </div>
          <div className="pt-2 border-t border-slate-200">
            {isAuthenticated && user ? (
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-blue-600 text-white text-xs font-bold flex items-center justify-center">
                    {avatarLetter}
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-slate-900">{user.loginOrPhone}</p>
                    <span
                      className={`inline-block text-[10px] font-semibold px-1.5 rounded border ${roleBadgeClass}`}
                    >
                      {ROLE_LABELS[user.role] ?? user.role}
                    </span>
                  </div>
                </div>
                <button onClick={handleLogout} className="btn-secondary py-1.5 px-3 text-xs">
                  <LogOut className="w-3.5 h-3.5" />
                  Выйти
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Link
                  to="/auth?mode=register"
                  className="btn-secondary w-full"
                  onClick={() => setMobileOpen(false)}
                >
                  <UserPlus className="w-4 h-4 text-blue-600" />
                  Регистрация
                </Link>
                <Link
                  to="/auth?mode=login"
                  className="btn-primary w-full"
                  onClick={() => setMobileOpen(false)}
                >
                  <LogIn className="w-4 h-4" />
                  Войти
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
