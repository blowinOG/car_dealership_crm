import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Award,
  Bell,
  CalendarClock,
  Car,
  Check,
  Crown,
  MessageSquare,
  Send,
  ShieldCheck,
  Trash2,
  User,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { VehicleStubDto } from '../types';

type CabinetTab = 'bookings' | 'deals' | 'loyalty' | 'chat' | 'profile';

interface CabinetOverview {
  profile: {
    client_id: string;
    full_name: string;
    phone: string;
    email: string | null;
    client_type: string;
    lead_source: string;
    created_at: string;
  } | null;
  loyalty: {
    tier: 'Standard' | 'VIP';
    bonus_points: number;
    discount_pct: number;
  };
  bookings: Array<{
    booking_id: string;
    vehicle_vin: string;
    created_at: string;
    expires_at: string;
    status: 'active' | 'confirmed' | 'expired' | 'cancelled';
    vehicle: VehicleStubDto | null;
  }>;
  deals: Array<{
    deal_id: string;
    vehicle_vin: string;
    stage: string;
    amount: number;
    created_at: string;
    vehicle: VehicleStubDto | null;
  }>;
  warranties: Array<{
    warranty_id: string;
    deal_id: string;
    months: number;
    start_date: string;
    end_date: string;
    days_remaining: number;
    vehicle_vin: string;
    amount: number;
    vehicle: VehicleStubDto | null;
  }>;
  notifications: Array<{
    notification_id: string;
    channel: string;
    message: string;
    delivery_status: string;
    sent_at: string;
  }>;
}

interface InteractionItem {
  interaction_id: string;
  channel: string;
  content: string;
  created_at: string;
  manager_login: string | null;
}

const DEAL_STAGE_ORDER = [
  'new_lead',
  'qualified',
  'test_drive',
  'booking_payment',
  'preparation',
  'delivered',
];

const DEAL_STAGE_LABELS: Record<string, string> = {
  new_lead: 'Новый лид',
  qualified: 'Квалифицирован',
  test_drive: 'Тест-драйв',
  booking_payment: 'Бронь / Оплата',
  preparation: 'Подготовка авто',
  delivered: 'Выдан',
};

const BOOKING_STATUS_LABELS: Record<string, { label: string; cls: string; dot: string }> = {
  active: {
    label: 'Активна',
    cls: 'bg-amber-50 text-amber-700 border-amber-200',
    dot: 'bg-amber-500',
  },
  confirmed: {
    label: 'Подтверждена',
    cls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dot: 'bg-emerald-500',
  },
  expired: {
    label: 'Истекла (24 ч)',
    cls: 'bg-rose-50 text-rose-700 border-rose-200',
    dot: 'bg-rose-500',
  },
  cancelled: {
    label: 'Отменена',
    cls: 'bg-slate-100 text-slate-600 border-slate-200',
    dot: 'bg-slate-400',
  },
};

function formatCountdown(expiresAt: string, nowMs: number): string {
  const diff = new Date(expiresAt).getTime() - nowMs;
  if (diff <= 0) return '00:00:00 (истекла)';
  const totalSec = Math.floor(diff / 1000);
  const h = String(Math.floor(totalSec / 3600)).padStart(2, '0');
  const m = String(Math.floor((totalSec % 3600) / 60)).padStart(2, '0');
  const s = String(totalSec % 60).padStart(2, '0');
  return `${h}:${m}:${s}`;
}

function getCountdownProgress(createdAt: string, expiresAt: string, nowMs: number): number {
  const start = new Date(createdAt).getTime();
  const end = new Date(expiresAt).getTime();
  const total = Math.max(end - start, 24 * 3600 * 1000);
  const remaining = Math.max(0, end - nowMs);
  return Math.min(100, Math.max(0, Math.round((remaining / total) * 100)));
}

export function ClientCabinetPage() {
  const { user, deleteAccount } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [tab, setTab] = useState<CabinetTab>('bookings');
  const [overview, setOverview] = useState<CabinetOverview | null>(null);
  const [interactions, setInteractions] = useState<InteractionItem[]>([]);
  const [chatMessage, setChatMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [nowMs, setNowMs] = useState(Date.now());
  const [confirmDelete, setConfirmDelete] = useState(false);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiRequest<CabinetOverview>('/cabinet/overview');
      setOverview(data);
      if (data.profile?.client_id) {
        const msgs = await apiRequest<InteractionItem[]>(
          `/clients/${data.profile.client_id}/interactions`,
        );
        setInteractions(msgs);
      }
    } catch (err) {
      showToast('error', (err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const handleCancelBooking = async (bookingId: string) => {
    try {
      await apiRequest(`/bookings/${bookingId}/cancel`, { method: 'PATCH' });
      showToast('success', 'Бронь успешно отменена');
      loadOverview();
    } catch (err) {
      showToast('error', (err as Error).message);
    }
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatMessage.trim() || !overview?.profile?.client_id) return;
    try {
      await apiRequest(`/clients/${overview.profile.client_id}/interactions`, {
        method: 'POST',
        body: JSON.stringify({ channel: 'chat', content: chatMessage.trim() }),
      });
      setChatMessage('');
      const msgs = await apiRequest<InteractionItem[]>(
        `/clients/${overview.profile.client_id}/interactions`,
      );
      setInteractions(msgs);
    } catch (err) {
      showToast('error', (err as Error).message);
    }
  };

  const handleDeleteAccount = async () => {
    try {
      await deleteAccount();
      showToast('success', 'Учётная запись и персональные данные удалены');
      navigate('/');
    } catch (err) {
      showToast('error', (err as Error).message);
    }
  };

  const formatPrice = (price: number) =>
    new Intl.NumberFormat('ru-RU', {
      style: 'currency',
      currency: 'RUB',
      maximumFractionDigits: 0,
    }).format(price);

  if (loading && !overview) {
    return <div className="card-surface h-96 animate-pulse bg-slate-100" />;
  }

  const displayName = overview?.profile?.full_name || user?.loginOrPhone || 'Клиент';
  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');

  const isVip = overview?.loyalty.tier === 'VIP';

  return (
    <div className="space-y-6">
      {/* Шапка ЛК */}
      <div className="card-surface p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white text-lg font-bold flex items-center justify-center shadow-sm shrink-0">
            {initials || 'К'}
          </div>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900">{displayName}</h1>
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                  isVip
                    ? 'bg-amber-50 text-amber-700 border-amber-200'
                    : 'bg-slate-100 text-slate-600 border-slate-200'
                }`}
              >
                {isVip && <Crown className="w-3.5 h-3.5 text-amber-500" />}
                {isVip ? 'VIP-клиент' : 'Стандартный уровень'}
              </span>
            </div>
            <p className="text-sm text-slate-500 mt-1">
              {overview?.profile?.phone || user?.loginOrPhone}
              {overview?.profile?.email ? ` • ${overview.profile.email}` : ''}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-2 text-center">
            <p className="text-[11px] font-medium text-slate-500">Брони / Сделки / Гарантии</p>
            <p className="text-sm font-bold text-slate-900 tabular-nums mt-0.5">
              {overview?.bookings.length ?? 0} / {overview?.deals.length ?? 0} /{' '}
              {overview?.warranties.length ?? 0}
            </p>
          </div>
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-2 text-right">
            <p className="text-[11px] font-medium text-emerald-700">Бонусный баланс</p>
            <p className="text-lg font-bold text-emerald-700 tabular-nums leading-tight">
              {(overview?.loyalty.bonus_points ?? 0).toLocaleString('ru-RU')} ₽
            </p>
          </div>
          <Link to="/" className="btn-primary">
            Выбрать авто
          </Link>
        </div>
      </div>

      {/* Вкладки со счётчиками */}
      <div className="flex flex-wrap gap-2">
        {[
          {
            id: 'bookings',
            label: 'Мои брони',
            count: overview?.bookings.length ?? 0,
            icon: CalendarClock,
          },
          {
            id: 'deals',
            label: 'Сделки и авто',
            count: overview?.deals.length ?? 0,
            icon: Car,
          },
          {
            id: 'loyalty',
            label: 'Гарантия и лояльность',
            count: overview?.warranties.length ?? 0,
            icon: Award,
          },
          {
            id: 'chat',
            label: 'Чат с менеджером',
            count: interactions.length,
            icon: MessageSquare,
          },
          { id: 'profile', label: 'Профиль и ПДн', count: null, icon: User },
        ].map(({ id, label, count, icon: Icon }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              onClick={() => setTab(id as CabinetTab)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium border transition-all ${
                active
                  ? 'bg-blue-600 text-white border-blue-600 shadow-sm shadow-blue-600/20'
                  : 'bg-white text-slate-600 border-slate-200 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{label}</span>
              {count !== null && (
                <span
                  className={`px-1.5 py-0.2 rounded-md text-xs font-semibold tabular-nums ${
                    active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Вкладка 1: Бронирования */}
      {tab === 'bookings' && (
        <div className="space-y-4">
          {!overview?.bookings.length ? (
            <div className="card-surface p-10 text-center space-y-3">
              <CalendarClock className="w-10 h-10 text-slate-300 mx-auto" />
              <p className="text-slate-900 font-semibold">У вас пока нет активных бронирований</p>
              <p className="text-sm text-slate-500">
                Выберите автомобиль на витрине и забронируйте его по VIN на 24 часа.
              </p>
              <Link to="/" className="btn-primary">
                Перейти в витрину авто
              </Link>
            </div>
          ) : (
            overview.bookings.map((b) => {
              const badge = BOOKING_STATUS_LABELS[b.status] ?? BOOKING_STATUS_LABELS.active;
              const progressPct = getCountdownProgress(b.created_at, b.expires_at, nowMs);
              return (
                <div
                  key={b.booking_id}
                  className="card-surface p-5 flex flex-col md:flex-row md:items-center justify-between gap-5"
                >
                  <div className="flex items-center gap-4">
                    {b.vehicle?.imageUrl ? (
                      <img
                        src={b.vehicle.imageUrl}
                        alt={`${b.vehicle.brand} ${b.vehicle.model}`}
                        className="w-24 h-16 rounded-xl object-cover bg-slate-100 border border-slate-200 shrink-0 hidden sm:block"
                      />
                    ) : (
                      <div className="w-24 h-16 rounded-xl bg-slate-100 border border-slate-200 items-center justify-center shrink-0 hidden sm:flex">
                        <Car className="w-6 h-6 text-slate-400" />
                      </div>
                    )}
                    <div className="space-y-1">
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <h3 className="text-lg font-bold text-slate-900">
                          {b.vehicle ? `${b.vehicle.brand} ${b.vehicle.model}` : 'Автомобиль'}
                        </h3>
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${badge.cls}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${badge.dot}`} />
                          {badge.label}
                        </span>
                      </div>
                      <p className="text-xs font-mono text-slate-500">VIN: {b.vehicle_vin}</p>
                      {b.vehicle && (
                        <p className="text-sm font-bold text-blue-600 tabular-nums">
                          {formatPrice(b.vehicle.price)}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                    {b.status === 'active' && (
                      <>
                        <div className="bg-amber-50/80 border border-amber-200 rounded-xl px-4 py-2.5 min-w-[190px]">
                          <div className="flex items-center justify-between text-[11px] text-amber-800 font-medium mb-1">
                            <span>До автоотмены (24ч)</span>
                            <span>{progressPct}%</span>
                          </div>
                          <p className="text-sm font-mono font-bold text-amber-700 tabular-nums">
                            {formatCountdown(b.expires_at, nowMs)}
                          </p>
                          <div className="w-full h-1.5 bg-amber-200/70 rounded-full overflow-hidden mt-1.5">
                            <div
                              className="h-full bg-amber-500 rounded-full transition-all duration-500"
                              style={{ width: `${progressPct}%` }}
                            />
                          </div>
                        </div>
                        <button
                          onClick={() => handleCancelBooking(b.booking_id)}
                          className="btn-danger"
                        >
                          Отменить бронь
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Вкладка 2: Сделки (визуальный степпер) */}
      {tab === 'deals' && (
        <div className="space-y-4">
          {!overview?.deals.length ? (
            <div className="card-surface p-10 text-center text-slate-500 space-y-2">
              <Car className="w-10 h-10 text-slate-300 mx-auto" />
              <p className="font-semibold text-slate-900">Сделок пока нет</p>
              <p className="text-sm">
                Оставьте заявку или забронируйте автомобиль в витрине, чтобы начать оформление.
              </p>
            </div>
          ) : (
            overview.deals.map((d) => {
              const currentIdx = DEAL_STAGE_ORDER.indexOf(d.stage);
              return (
                <div key={d.deal_id} className="card-surface p-6 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-lg font-bold text-slate-900">
                        {d.vehicle
                          ? `${d.vehicle.brand} ${d.vehicle.model}`
                          : `VIN ${d.vehicle_vin}`}
                      </h3>
                      <p className="text-xs font-mono text-slate-500 mt-0.5">VIN: {d.vehicle_vin}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-lg font-bold text-slate-900 tabular-nums">
                        {formatPrice(d.amount)}
                      </p>
                      <span className="inline-block mt-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                        Этап: {DEAL_STAGE_LABELS[d.stage] ?? d.stage}
                      </span>
                    </div>
                  </div>

                  {/* Визуальный 6-этапный степпер */}
                  <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5 pt-2">
                    {DEAL_STAGE_ORDER.map((st, idx) => {
                      const passed = idx < currentIdx;
                      const current = idx === currentIdx;
                      return (
                        <div
                          key={st}
                          className={`relative rounded-xl p-3 border transition-all ${
                            current
                              ? 'bg-blue-50 border-blue-300 ring-2 ring-blue-500/15'
                              : passed
                                ? 'bg-emerald-50/70 border-emerald-200'
                                : 'bg-slate-50 border-slate-200/80'
                          }`}
                        >
                          <div className="flex items-center gap-2 mb-1.5">
                            <span
                              className={`w-5 h-5 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0 ${
                                current
                                  ? 'bg-blue-600 text-white'
                                  : passed
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-slate-200 text-slate-600'
                              }`}
                            >
                              {passed ? <Check className="w-3 h-3" /> : idx + 1}
                            </span>
                            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                              Шаг {idx + 1}
                            </span>
                          </div>
                          <p
                            className={`text-xs font-semibold leading-snug ${
                              current
                                ? 'text-blue-900'
                                : passed
                                  ? 'text-emerald-900'
                                  : 'text-slate-500'
                            }`}
                          >
                            {DEAL_STAGE_LABELS[st]}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Вкладка 3: Гарантия и лояльность */}
      {tab === 'loyalty' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Клубная карта лояльности */}
          <div className="space-y-4">
            <div
              className={`rounded-2xl p-6 text-white shadow-lg space-y-5 ${
                isVip
                  ? 'bg-gradient-to-br from-slate-900 via-blue-950 to-indigo-900'
                  : 'bg-gradient-to-br from-blue-600 to-indigo-600'
              }`}
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs uppercase tracking-wider text-blue-200 font-semibold">
                    Клубная карта
                  </p>
                  <h3 className="text-xl font-bold mt-0.5">Car DealerShip Club</h3>
                </div>
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-white/15 backdrop-blur border border-white/25 inline-flex items-center gap-1">
                  {isVip && <Crown className="w-3.5 h-3.5 text-amber-300" />}
                  {overview?.loyalty.tier ?? 'Standard'}
                </span>
              </div>

              <div className="pt-2">
                <p className="text-xs text-blue-200">Бонусный баланс</p>
                <p className="text-3xl font-bold tabular-nums mt-0.5">
                  {(overview?.loyalty.bonus_points ?? 0).toLocaleString('ru-RU')} ₽
                </p>
              </div>

              <div className="pt-3 border-t border-white/15 flex items-center justify-between text-xs">
                <span className="text-blue-100">Персональная скидка</span>
                <span className="font-bold text-sm">{overview?.loyalty.discount_pct ?? 0}%</span>
              </div>
            </div>
          </div>

          {/* Гарантии и уведомления */}
          <div className="lg:col-span-2 space-y-4">
            <div className="card-surface p-6 space-y-4">
              <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-emerald-600" />
                Мои гарантийные обязательства
              </h3>
              {!overview?.warranties.length ? (
                <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 text-sm text-slate-600">
                  Гарантия активируется автоматически после выдачи автомобиля (этап сделки «Выдан»).
                </div>
              ) : (
                overview.warranties.map((w) => {
                  const totalDays = Math.max(1, w.months * 30);
                  const pct = Math.min(
                    100,
                    Math.max(4, Math.round((w.days_remaining / totalDays) * 100)),
                  );
                  return (
                    <div
                      key={w.warranty_id}
                      className="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="flex-1 space-y-2">
                        <div>
                          <p className="font-bold text-slate-900">
                            {w.vehicle ? `${w.vehicle.brand} ${w.vehicle.model}` : w.vehicle_vin}
                          </p>
                          <p className="text-xs text-slate-500 mt-0.5">
                            Срок: {w.months} мес. ({String(w.start_date).slice(0, 10)} —{' '}
                            {String(w.end_date).slice(0, 10)})
                          </p>
                        </div>
                        <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-emerald-500 rounded-full"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                      <div className="bg-white border border-emerald-200 rounded-xl px-4 py-2.5 text-center shadow-sm shrink-0">
                        <p className="text-[11px] font-medium text-slate-500">
                          Онлайн-счётчик гарантии
                        </p>
                        <p className="text-xl font-bold text-emerald-600 tabular-nums">
                          {w.days_remaining} дн.
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="card-surface p-6 space-y-3">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Bell className="w-4 h-4 text-blue-600" />
                История уведомлений (VK / SMS / Email)
              </h3>
              {!overview?.notifications.length ? (
                <p className="text-xs text-slate-500">Уведомлений пока нет.</p>
              ) : (
                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {overview.notifications.map((n) => (
                    <div
                      key={n.notification_id}
                      className="bg-slate-50 border border-slate-200/70 rounded-xl p-3 text-xs"
                    >
                      <div className="flex justify-between text-slate-500 mb-1">
                        <span className="uppercase font-bold text-blue-600">{n.channel}</span>
                        <span>{new Date(n.sent_at).toLocaleString('ru-RU')}</span>
                      </div>
                      <p className="text-slate-800">{n.message}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Вкладка 4: Чат с менеджером */}
      {tab === 'chat' && (
        <div className="card-surface p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-lg font-bold text-slate-900">Чат с менеджером автосалона</h3>
              <p className="text-xs text-slate-500">
                Вся история обращений сохраняется в вашей карточке CRM
              </p>
            </div>
          </div>
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 h-80 overflow-y-auto space-y-3 flex flex-col">
            {!interactions.length ? (
              <p className="text-sm text-slate-500 text-center my-auto">
                Сообщений пока нет. Задайте вопрос менеджеру!
              </p>
            ) : (
              interactions.map((m) => {
                const isManager = Boolean(m.manager_login);
                return (
                  <div
                    key={m.interaction_id}
                    className={`flex flex-col max-w-lg rounded-2xl px-4 py-2.5 text-sm shadow-sm ${
                      isManager
                        ? 'bg-white border border-slate-200 text-slate-800 self-start rounded-tl-sm'
                        : 'bg-blue-600 text-white self-end ml-auto rounded-tr-sm'
                    }`}
                  >
                    <span
                      className={`text-[11px] mb-1 ${
                        isManager ? 'text-slate-500 font-medium' : 'text-blue-100'
                      }`}
                    >
                      {isManager ? `Менеджер (${m.manager_login})` : 'Вы'} •{' '}
                      {new Date(m.created_at).toLocaleTimeString('ru-RU', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                    <p className="leading-relaxed">{m.content}</p>
                  </div>
                );
              })
            )}
          </div>
          <form onSubmit={handleSendChat} className="flex gap-2">
            <input
              type="text"
              className="input-field"
              placeholder="Введите сообщение менеджеру..."
              value={chatMessage}
              onChange={(e) => setChatMessage(e.target.value)}
            />
            <button type="submit" className="btn-primary shrink-0">
              <Send className="w-4 h-4" />
              Отправить
            </button>
          </form>
        </div>
      )}

      {/* Вкладка 5: Профиль и удаление ПДн */}
      {tab === 'profile' && (
        <div className="card-surface p-6 max-w-2xl space-y-6">
          <h3 className="text-lg font-bold text-slate-900">Профиль и персональные данные</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3.5">
              <p className="text-xs text-slate-500">ФИО</p>
              <p className="font-semibold text-slate-900 mt-1">{overview?.profile?.full_name}</p>
            </div>
            <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3.5">
              <p className="text-xs text-slate-500">Телефон</p>
              <p className="font-semibold text-slate-900 mt-1">{overview?.profile?.phone}</p>
            </div>
            <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3.5">
              <p className="text-xs text-slate-500">Email</p>
              <p className="font-semibold text-slate-900 mt-1">
                {overview?.profile?.email || 'Не указан'}
              </p>
            </div>
            <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3.5">
              <p className="text-xs text-slate-500">Источник обращения</p>
              <p className="font-semibold text-slate-900 mt-1 uppercase">
                {overview?.profile?.lead_source}
              </p>
            </div>
          </div>

          <div className="bg-rose-50/70 border border-rose-200 rounded-2xl p-4 space-y-3">
            <p className="text-xs text-rose-900 leading-relaxed">
              В соответствии с ФЗ-152 и требованиями ФСТЭК вы можете полностью удалить свою учётную запись и персональные данные.
            </p>
            {!confirmDelete ? (
              <button onClick={() => setConfirmDelete(true)} className="btn-danger">
                <Trash2 className="w-4 h-4" />
                Удалить аккаунт и ПДн
              </button>
            ) : (
              <div className="flex flex-wrap items-center gap-3 bg-white border border-rose-200 p-3.5 rounded-xl">
                <span className="text-xs font-semibold text-slate-800">
                  Подтвердите безвозвратное удаление:
                </span>
                <button onClick={handleDeleteAccount} className="btn-danger py-1.5 px-3 text-xs">
                  Да, удалить навсегда
                </button>
                <button
                  onClick={() => setConfirmDelete(false)}
                  className="btn-secondary py-1.5 px-3 text-xs"
                >
                  Отмена
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
