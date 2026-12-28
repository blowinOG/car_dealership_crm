import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Cookie, Settings2, X } from 'lucide-react';

const COOKIE_STORAGE_KEY = 'crm_cookie_consent_v1';

interface CookiePreferences {
  necessary: true;
  analytics: boolean;
  marketing: boolean;
  updatedAt: string;
}

export function CookieBanner() {
  const [visible, setVisible] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const [marketing, setMarketing] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem(COOKIE_STORAGE_KEY);
    if (!saved) {
      setVisible(true);
    } else {
      try {
        const parsed = JSON.parse(saved) as CookiePreferences;
        setAnalytics(Boolean(parsed.analytics));
        setMarketing(Boolean(parsed.marketing));
      } catch {
        setVisible(true);
      }
    }

    const handleOpen = () => {
      setShowSettings(true);
      setVisible(true);
    };
    window.addEventListener('open-cookie-settings', handleOpen);
    return () => window.removeEventListener('open-cookie-settings', handleOpen);
  }, []);

  const savePreferences = (nextAnalytics: boolean, nextMarketing: boolean) => {
    const payload: CookiePreferences = {
      necessary: true,
      analytics: nextAnalytics,
      marketing: nextMarketing,
      updatedAt: new Date().toISOString(),
    };
    localStorage.setItem(COOKIE_STORAGE_KEY, JSON.stringify(payload));
    setAnalytics(nextAnalytics);
    setMarketing(nextMarketing);
    setVisible(false);
    setShowSettings(false);
  };

  if (!visible) return null;

  return (
    <div className="fixed bottom-4 left-4 right-4 z-50 flex justify-center pointer-events-none">
      <div className="pointer-events-auto max-w-3xl w-full bg-white border border-slate-200 rounded-2xl shadow-2xl shadow-slate-900/15 p-4 sm:p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center shrink-0 mt-0.5">
              <Cookie className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-bold text-slate-900">
                Использование файлов cookies (152-ФЗ)
              </p>
              <p className="text-xs text-slate-600 leading-relaxed">
                Мы используем технически необходимые cookies для работы авторизации и интерфейса, а также (только с вашего согласия) аналитические cookies. Подробнее — в{' '}
                <Link to="/privacy" className="text-blue-600 underline hover:text-blue-700 font-medium">
                  Политике конфиденциальности
                </Link>
                .
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => savePreferences(false, false)}
            className="text-slate-400 hover:text-slate-700 p-1 rounded-lg"
            title="Оставить только необходимые"
            aria-label="Закрыть"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {showSettings && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
            <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3 space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900">Необходимые</span>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                  Всегда вкл.
                </span>
              </div>
              <p className="text-[11px] text-slate-500">Сессия, вход в ЛК и безопасность.</p>
            </div>

            <label className="bg-slate-50 border border-slate-200/80 rounded-xl p-3 space-y-1 cursor-pointer">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900">Аналитические</span>
                <input
                  type="checkbox"
                  checked={analytics}
                  onChange={(e) => setAnalytics(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
              </div>
              <p className="text-[11px] text-slate-500">Оценка удобства разделов сайта.</p>
            </label>

            <label className="bg-slate-50 border border-slate-200/80 rounded-xl p-3 space-y-1 cursor-pointer">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900">Маркетинговые</span>
                <input
                  type="checkbox"
                  checked={marketing}
                  onChange={(e) => setMarketing(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
              </div>
              <p className="text-[11px] text-slate-500">Персональные предложения авто.</p>
            </label>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-2">
          {!showSettings ? (
            <button
              type="button"
              onClick={() => setShowSettings(true)}
              className="btn-secondary py-2 px-3 text-xs"
            >
              <Settings2 className="w-3.5 h-3.5" />
              Настроить
            </button>
          ) : (
            <button
              type="button"
              onClick={() => savePreferences(analytics, marketing)}
              className="btn-secondary py-2 px-3.5 text-xs"
            >
              Сохранить выбор
            </button>
          )}
          <button
            type="button"
            onClick={() => savePreferences(false, false)}
            className="btn-secondary py-2 px-3.5 text-xs"
          >
            Только необходимые
          </button>
          <button
            type="button"
            onClick={() => savePreferences(true, true)}
            className="btn-primary py-2 px-4 text-xs"
          >
            Принять все
          </button>
        </div>
      </div>
    </div>
  );
}
