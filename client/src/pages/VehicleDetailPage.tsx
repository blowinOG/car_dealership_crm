import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  CalendarClock,
  CheckCircle2,
  Fuel,
  Lock,
  Palette,
  Send,
  Settings2,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import { PdConsentModal } from '../components/PdConsentModal';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { VehicleStubDto } from '../types';

export function VehicleDetailPage() {
  const { vin } = useParams<{ vin: string }>();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const { showToast } = useToast();

  const [vehicle, setVehicle] = useState<VehicleStubDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [bookingLoading, setBookingLoading] = useState(false);

  // Форма заявки лида
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [comment, setComment] = useState('');
  const [priceDropSubscribe, setPriceDropSubscribe] = useState(false);
  const [pdConsent, setPdConsent] = useState(false);
  const [leadSubmitting, setLeadSubmitting] = useState(false);
  const [leadSent, setLeadSent] = useState(false);
  const [autoFilledFromProfile, setAutoFilledFromProfile] = useState(false);
  const [pdModalOpen, setPdModalOpen] = useState(false);

  useEffect(() => {
    if (!vin) return;
    setLoading(true);
    apiRequest<VehicleStubDto>(`/catalog/${vin}`, { skipAuth: true })
      .then((data) => setVehicle(data))
      .catch((err) => showToast('error', (err as Error).message))
      .finally(() => setLoading(false));
  }, [vin, showToast]);

  useEffect(() => {
    if (!isAuthenticated || user?.role !== 'client') {
      setAutoFilledFromProfile(false);
      return;
    }

    let cancelled = false;
    apiRequest<{
      full_name?: string | null;
      phone?: string | null;
      email?: string | null;
    }>('/auth/me')
      .then((profile) => {
        if (cancelled) return;
        setFullName(profile.full_name || '');
        setPhone(profile.phone || user.loginOrPhone || '');
        setEmail(profile.email || '');
        setPdConsent(true);
        setAutoFilledFromProfile(true);
      })
      .catch(() => {
        if (cancelled) return;
        if (user.loginOrPhone) {
          setPhone(user.loginOrPhone);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, user]);

  const handleBook = async () => {
    if (!vehicle) return;
    if (!isAuthenticated) {
      showToast('info', 'Для бронирования автомобиля на 24 часа войдите как клиент');
      navigate('/auth');
      return;
    }
    if (user?.role !== 'client') {
      showToast('error', 'Онлайн-бронирование доступно только под учётной записью клиента');
      return;
    }

    setBookingLoading(true);
    try {
      await apiRequest('/bookings', {
        method: 'POST',
        body: JSON.stringify({ vehicleVin: vehicle.vin }),
      });
      showToast(
        'success',
        `Автомобиль ${vehicle.brand} ${vehicle.model} забронирован на 24 часа!`,
      );
      setVehicle({ ...vehicle, stockStatus: 'reserved' });
      navigate('/cabinet');
    } catch (err) {
      showToast('error', (err as Error).message);
    } finally {
      setBookingLoading(false);
    }
  };

  const handleLeadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) {
      showToast('error', 'Укажите ваше ФИО');
      return;
    }
    if (!/^\+?[0-9]{10,15}$/.test(phone.trim())) {
      showToast('error', 'Укажите корректный телефон (например, +79001234567)');
      return;
    }
    if (!pdConsent) {
      showToast('error', 'Необходимо согласие на обработку персональных данных (ФЗ-152)');
      return;
    }

    setLeadSubmitting(true);
    try {
      await apiRequest('/leads', {
        method: 'POST',
        skipAuth: true,
        body: JSON.stringify({
          fullName: fullName.trim(),
          phone: phone.trim(),
          email: email.trim() || undefined,
          vehicleVin: vehicle?.vin,
          comment: comment.trim() || undefined,
          priceDropSubscribe,
          pdConsent,
        }),
      });
      setLeadSent(true);
      showToast('success', 'Заявка отправлена! Карточка лида создана в CRM.');
    } catch (err) {
      showToast('error', (err as Error).message);
    } finally {
      setLeadSubmitting(false);
    }
  };

  if (loading) {
    return <div className="card-surface h-96 animate-pulse bg-slate-100" />;
  }

  if (!vehicle) {
    return (
      <div className="card-surface p-10 text-center space-y-4">
        <p className="text-lg font-semibold text-slate-900">Автомобиль не найден</p>
        <Link to="/" className="btn-secondary">
          <ArrowLeft className="w-4 h-4" />
          Вернуться в каталог
        </Link>
      </div>
    );
  }

  const formatPrice = (price: number) =>
    new Intl.NumberFormat('ru-RU', {
      style: 'currency',
      currency: 'RUB',
      maximumFractionDigits: 0,
    }).format(price);

  return (
    <div className="space-y-6">
      {/* Хлебные крошки */}
      <div className="flex items-center gap-2 text-sm text-slate-500">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 font-medium text-slate-600 hover:text-blue-600 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Витрина авто
        </Link>
        <span>/</span>
        <span className="font-medium text-slate-900">
          {vehicle.brand} {vehicle.model}
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Левая колонка: фото и характеристики */}
        <div className="lg:col-span-2 space-y-6">
          <div className="card-surface overflow-hidden">
            <div className="relative h-72 sm:h-[420px] bg-slate-100">
              <img
                src={vehicle.imageUrl}
                alt={`${vehicle.brand} ${vehicle.model}`}
                className="w-full h-full object-cover"
              />
              <div className="absolute top-4 right-4">
                <StatusBadge status={vehicle.stockStatus} />
              </div>
            </div>

            <div className="p-6 sm:p-7 space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
                    {vehicle.brand} {vehicle.model}
                  </h1>
                  <p className="text-sm font-medium text-slate-500 mt-1">{vehicle.trim}</p>
                </div>
                <div className="sm:text-right">
                  <p className="text-2xl sm:text-3xl font-bold text-blue-600 tabular-nums">
                    {formatPrice(vehicle.price)}
                  </p>
                  <p className="text-xs font-mono text-slate-400 mt-1">VIN: {vehicle.vin}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-5 border-t border-slate-100">
                <div className="bg-slate-50 border border-slate-200/70 rounded-2xl p-3.5">
                  <div className="flex items-center gap-1.5 text-xs text-slate-500">
                    <Calendar className="w-3.5 h-3.5 text-blue-600" />
                    Год выпуска
                  </div>
                  <p className="text-sm font-bold text-slate-900 mt-1.5">{vehicle.year}</p>
                </div>
                <div className="bg-slate-50 border border-slate-200/70 rounded-2xl p-3.5">
                  <div className="flex items-center gap-1.5 text-xs text-slate-500">
                    <Fuel className="w-3.5 h-3.5 text-blue-600" />
                    Двигатель
                  </div>
                  <p className="text-sm font-bold text-slate-900 mt-1.5">{vehicle.engine}</p>
                </div>
                <div className="bg-slate-50 border border-slate-200/70 rounded-2xl p-3.5">
                  <div className="flex items-center gap-1.5 text-xs text-slate-500">
                    <Settings2 className="w-3.5 h-3.5 text-blue-600" />
                    Трансмиссия
                  </div>
                  <p className="text-sm font-bold text-slate-900 mt-1.5">{vehicle.transmission}</p>
                </div>
                <div className="bg-slate-50 border border-slate-200/70 rounded-2xl p-3.5">
                  <div className="flex items-center gap-1.5 text-xs text-slate-500">
                    <Palette className="w-3.5 h-3.5 text-blue-600" />
                    Цвет кузова
                  </div>
                  <p className="text-sm font-bold text-slate-900 mt-1.5">{vehicle.color}</p>
                </div>
              </div>

              {/* Блок онлайн-бронирования */}
              <div className="bg-blue-50/80 border border-blue-200/80 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                    <CalendarClock className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-900">
                      Онлайн-бронирование по VIN на 24 часа
                    </p>
                    <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                      Фиксирует конкретный автомобиль за вами. При неподтверждении бронь автоматически снимается таймером.
                    </p>
                  </div>
                </div>
                <button
                  onClick={handleBook}
                  disabled={vehicle.stockStatus !== 'available' || bookingLoading}
                  className="btn-primary shrink-0"
                >
                  {vehicle.stockStatus === 'available'
                    ? bookingLoading
                      ? 'Бронируем...'
                      : 'Забронировать на 24 ч'
                    : vehicle.stockStatus === 'reserved'
                      ? 'В резерве'
                      : 'Продан'}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Правая колонка: форма заявки лида (ФЗ-152) */}
        <div className="card-surface p-6 lg:sticky lg:top-24 space-y-5">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Оставить заявку / Тест-драйв</h2>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              Карточка лида автоматически попадёт в CRM-воронку, а менеджер получит PUSH-уведомление.
            </p>
          </div>

          {vehicle.stockStatus !== 'available' ? (
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 space-y-3 text-center">
              <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto">
                <Lock className="w-5 h-5" />
              </div>
              <p className="text-sm font-bold text-slate-900">
                {vehicle.stockStatus === 'reserved'
                  ? 'Автомобиль забронирован'
                  : 'Автомобиль продан'}
              </p>
              <p className="text-xs text-slate-600 leading-relaxed">
                {vehicle.stockStatus === 'reserved'
                  ? 'Этот автомобиль сейчас находится в резерве на 24 часа. Подача новой заявки по нему недоступна.'
                  : 'Этот автомобиль уже продан. Подача заявки по нему недоступна.'}
              </p>
              <Link to="/" className="btn-secondary w-full mt-2">
                Выбрать другой автомобиль
              </Link>
            </div>
          ) : leadSent ? (
            <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 space-y-3 text-center">
              <CheckCircle2 className="w-9 h-9 text-emerald-600 mx-auto" />
              <p className="text-sm font-bold text-slate-900">Заявка успешно принята!</p>
              <p className="text-xs text-slate-600 leading-relaxed">
                Менеджер получил PUSH-уведомление и свяжется с вами в ближайшее время.
              </p>
              <button onClick={() => setLeadSent(false)} className="btn-secondary w-full mt-2">
                Отправить ещё одну
              </button>
            </div>
          ) : (
            <form onSubmit={handleLeadSubmit} className="space-y-3.5">
              {autoFilledFromProfile && (
                <div className="flex items-start gap-2 bg-blue-50 border border-blue-200/80 text-blue-800 rounded-xl px-3.5 py-2.5 text-xs leading-relaxed">
                  <UserCheck className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                  <span>
                    Данные автоматически заполнены из вашего личного кабинета. Вы можете сразу отправить заявку.
                  </span>
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">ФИО *</label>
                <input
                  type="text"
                  required
                  placeholder="Иванов Иван Сергеевич"
                  className="input-field"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Телефон *</label>
                <input
                  type="tel"
                  required
                  placeholder="+79001234567"
                  className="input-field"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Email (необязательно)
                </label>
                <input
                  type="email"
                  placeholder="client@example.com"
                  className="input-field"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Комментарий</label>
                <textarea
                  rows={3}
                  placeholder="Хочу записаться на тест-драйв..."
                  className="input-field resize-none"
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                />
              </div>

              <label className="flex items-start gap-2.5 text-xs text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={priceDropSubscribe}
                  onChange={(e) => setPriceDropSubscribe(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <span>Подписаться на уведомления SMS/Gmail</span>
              </label>

              {!autoFilledFromProfile && (
                <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer bg-emerald-50/70 p-3 rounded-xl border border-emerald-200/80">
                  <input
                    type="checkbox"
                    checked={pdConsent}
                    onChange={(e) => setPdConsent(e.target.checked)}
                    className="mt-0.5 rounded border-emerald-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  <span className="leading-relaxed">
                    <ShieldCheck className="w-3.5 h-3.5 inline text-emerald-600 mr-1" />
                    Даю согласие на обработку{' '}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setPdModalOpen(true);
                      }}
                      className="text-blue-600 underline hover:text-blue-700 font-semibold"
                    >
                      персональных данных
                    </button>{' '}
                    в соответствии с{' '}
                    <Link
                      to="/privacy"
                      className="text-blue-600 underline hover:text-blue-700 font-medium"
                    >
                      Политикой конфиденциальности
                    </Link>{' '}
                    *
                  </span>
                </label>
              )}

              <button type="submit" disabled={leadSubmitting} className="btn-primary w-full">
                <Send className="w-4 h-4" />
                {leadSubmitting ? 'Отправка...' : 'Отправить заявку'}
              </button>
            </form>
          )}
        </div>
      </div>
      <PdConsentModal open={pdModalOpen} onClose={() => setPdModalOpen(false)} />
    </div>
  );
}
