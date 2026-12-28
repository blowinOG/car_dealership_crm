import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Award,
  BarChart3,
  Crown,
  Info,
  Save,
  Shield,
  TrendingUp,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiRequest } from '../api/client';
import { useToast } from '../context/ToastContext';

interface DashboardData {
  summary: {
    total_clients: number;
    total_leads: number;
    total_buyers: number;
    active_bookings: number;
    total_deals: number;
    delivered_deals: number;
    total_revenue: number;
    avg_check: number;
    vip_clients: number;
    conversion_pct: number;
  };
  funnel: Array<{ stage: string; count: number; amount: number }>;
  monthlySales: Array<{ month: string; deals_count: number; delivered_count: number; revenue: number }>;
  managerKpi: Array<{ manager: string; total_deals: number; won_deals: number; revenue: number }>;
  leadSources: Array<{ source: string; count: number }>;
}

interface LoyaltyRuleForm {
  vipThreshold: number;
  vipWarrantyMonths: number;
  baseWarrantyMonths: number;
  bonusRatePct: number;
}

interface UserRow {
  user_id: string;
  login_or_phone: string;
  vk_id: string | null;
  role: 'client' | 'manager' | 'rop';
  created_at: string;
}

const STAGE_LABELS: Record<string, string> = {
  new_lead: 'Новый лид',
  qualified: 'Квалиф.',
  test_drive: 'Тест-драйв',
  booking_payment: 'Бронь',
  preparation: 'Подготовка',
  delivered: 'Выдан',
};

const SOURCE_LABELS: Record<string, string> = {
  site: 'Сайт',
  vk: 'ВКонтакте',
  call: 'Звонок',
};

const ROLE_BADGE_MAP: Record<string, { label: string; cls: string }> = {
  client: { label: 'client', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  manager: { label: 'manager', cls: 'bg-blue-50 text-blue-700 border-blue-200' },
  rop: { label: 'rop', cls: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
};

const PIE_COLORS = ['#2563EB', '#10B981', '#F59E0B', '#E11D48'];

const LIGHT_TOOLTIP_STYLE = {
  backgroundColor: '#FFFFFF',
  borderColor: '#E2E8F0',
  color: '#0F172A',
  borderRadius: '12px',
  boxShadow: '0 10px 25px -5px rgba(15, 23, 42, 0.1)',
};

export function RopAnalyticsPage() {
  const { showToast } = useToast();
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [users, setUsers] = useState<UserRow[]>([]);
  const [rules, setRules] = useState<LoyaltyRuleForm>({
    vipThreshold: 3000000,
    vipWarrantyMonths: 60,
    baseWarrantyMonths: 36,
    bonusRatePct: 1.5,
  });
  const [savingRules, setSavingRules] = useState(false);

  const [newStaffLogin, setNewStaffLogin] = useState('');
  const [newStaffPassword, setNewStaffPassword] = useState('');
  const [newStaffRole, setNewStaffRole] = useState<'manager' | 'rop'>('manager');
  const [creatingStaff, setCreatingStaff] = useState(false);

  const loadAll = useCallback(async () => {
    try {
      const [dash, ruleData, usersData] = await Promise.all([
        apiRequest<DashboardData>('/analytics/dashboard'),
        apiRequest<{
          vip_threshold: number;
          vip_warranty_months: number;
          base_warranty_months: number;
          bonus_rate_pct: number;
        }>('/loyalty/rules'),
        apiRequest<UserRow[]>('/users'),
      ]);
      setDashboard(dash);
      setRules({
        vipThreshold: ruleData.vip_threshold,
        vipWarrantyMonths: ruleData.vip_warranty_months,
        baseWarrantyMonths: ruleData.base_warranty_months,
        bonusRatePct: ruleData.bonus_rate_pct,
      });
      setUsers(usersData);
    } catch (err) {
      showToast('error', (err as Error).message);
    }
  }, [showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSaveRules = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingRules(true);
    try {
      await apiRequest('/loyalty/rules', {
        method: 'PATCH',
        body: JSON.stringify(rules),
      });
      showToast('success', 'Правила программы лояльности и гарантий обновлены');
    } catch (err) {
      showToast('error', (err as Error).message);
    } finally {
      setSavingRules(false);
    }
  };

  const handleRoleChange = async (userId: string, role: 'client' | 'manager' | 'rop') => {
    try {
      await apiRequest(`/users/${userId}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role }),
      });
      showToast('success', `Роль пользователя обновлена на ${role}`);
      await loadAll();
    } catch (err) {
      showToast('error', (err as Error).message);
    }
  };

  const handleCreateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newStaffLogin.trim().length < 3) {
      showToast('error', 'Логин должен содержать минимум 3 символа');
      return;
    }
    if (newStaffPassword.length < 6) {
      showToast('error', 'Пароль должен содержать минимум 6 символов');
      return;
    }
    setCreatingStaff(true);
    try {
      const created = await apiRequest<{ login_or_phone: string }>('/users', {
        method: 'POST',
        body: JSON.stringify({
          login: newStaffLogin.trim().toLowerCase(),
          password: newStaffPassword,
          role: newStaffRole,
        }),
      });
      showToast('success', `Сотрудник ${created.login_or_phone} добавлен`);
      setNewStaffLogin('');
      setNewStaffPassword('');
      setNewStaffRole('manager');
      await loadAll();
    } catch (err) {
      showToast('error', (err as Error).message);
    } finally {
      setCreatingStaff(false);
    }
  };

  const formatMoney = (v: number) =>
    new Intl.NumberFormat('ru-RU', {
      style: 'currency',
      currency: 'RUB',
      maximumFractionDigits: 0,
    }).format(v);

  if (!dashboard) {
    return <div className="card-surface h-96 animate-pulse bg-slate-100" />;
  }

  const funnelChartData = dashboard.funnel.map((f) => ({
    name: STAGE_LABELS[f.stage] ?? f.stage,
    count: f.count,
  }));

  const sourcesChartData = dashboard.leadSources.map((s) => ({
    name: SOURCE_LABELS[s.source] ?? s.source,
    value: s.count,
  }));
  const totalLeadSources = sourcesChartData.reduce((acc, s) => acc + s.value, 0);

  const monthlyChartData = dashboard.monthlySales.map((m) => ({
    month: m.month,
    revenueMln: Number((m.revenue / 1_000_000).toFixed(2)),
    revenue: m.revenue,
    deals: m.deals_count,
  }));

  return (
    <div className="space-y-6">
      <div className="card-surface p-6">
        <h1 className="text-2xl font-bold text-slate-900">
          Аналитический дашборд руководителя (РОП)
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Контроль воронки продаж, динамики выручки, KPI менеджеров, правил лояльности и RBAC-прав
        </p>
      </div>

      {/* Сводные KPI */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card-surface p-5 flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-slate-500">Выручка (выданные)</p>
            <p className="text-2xl font-bold text-emerald-600 tabular-nums mt-1.5">
              {formatMoney(dashboard.summary.total_revenue)}
            </p>
            <p className="text-xs text-slate-500 mt-1 tabular-nums">
              Средний чек: {formatMoney(dashboard.summary.avg_check)}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <Wallet className="w-5 h-5" />
          </div>
        </div>

        <div className="card-surface p-5 flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-slate-500">Конверсия воронки</p>
            <p className="text-2xl font-bold text-blue-600 tabular-nums mt-1.5">
              {dashboard.summary.conversion_pct}%
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Выдано {dashboard.summary.delivered_deals} из {dashboard.summary.total_deals} сделок
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <TrendingUp className="w-5 h-5" />
          </div>
        </div>

        <div className="card-surface p-5 flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-slate-500">Клиенты и лиды</p>
            <p className="text-2xl font-bold text-slate-900 tabular-nums mt-1.5">
              {dashboard.summary.total_clients}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Лидов: {dashboard.summary.total_leads} • Покупателей: {dashboard.summary.total_buyers}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
        </div>

        <div className="card-surface p-5 flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-slate-500">VIP-клиенты / Брони</p>
            <p className="text-2xl font-bold text-amber-600 tabular-nums mt-1.5">
              {dashboard.summary.vip_clients} / {dashboard.summary.active_bookings}
            </p>
            <p className="text-xs text-slate-500 mt-1">VIP-статус / Активных броней</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <Crown className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Графики: Воронка + Источники лидов */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 card-surface p-5 sm:p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-blue-600" />
            Воронка сделок по этапам
          </h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={funnelChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="name" stroke="#64748B" fontSize={12} tickLine={false} />
                <YAxis
                  stroke="#64748B"
                  fontSize={12}
                  allowDecimals={false}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip contentStyle={LIGHT_TOOLTIP_STYLE} cursor={{ fill: '#F1F5F9' }} />
                <Bar dataKey="count" name="Сделок" fill="#2563EB" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card-surface p-5 sm:p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-emerald-600" />
            Источники лидов
          </h2>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={sourcesChartData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={48}
                  outerRadius={76}
                  paddingAngle={3}
                >
                  {sourcesChartData.map((_entry, index) => (
                    <Cell key={index} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={LIGHT_TOOLTIP_STYLE} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="space-y-2 pt-1 border-t border-slate-100">
            {sourcesChartData.map((s, idx) => {
              const pct = totalLeadSources > 0 ? Math.round((s.value / totalLeadSources) * 100) : 0;
              return (
                <div key={s.name} className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                    />
                    <span className="font-medium text-slate-700">{s.name}</span>
                  </div>
                  <span className="font-semibold text-slate-900 tabular-nums">
                    {s.value} ({pct}%)
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* График динамики продаж по месяцам */}
      <div className="card-surface p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Activity className="w-4 h-4 text-blue-600" />
            Динамика выручки и сделок по месяцам
          </h2>
          <span className="text-xs text-slate-500">Показатель выручки в млн ₽</span>
        </div>
        {monthlyChartData.length === 0 ? (
          <div className="h-48 rounded-2xl bg-slate-50 border border-dashed border-slate-200 flex items-center justify-center text-sm text-slate-400">
            Недостаточно помесячных данных для построения графика
          </div>
        ) : (
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthlyChartData}>
                <defs>
                  <linearGradient id="revenueAreaFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2563EB" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#2563EB" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="month" stroke="#64748B" fontSize={12} tickLine={false} />
                <YAxis stroke="#64748B" fontSize={12} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={LIGHT_TOOLTIP_STYLE}
                  formatter={(value: number, name: string) =>
                    name === 'revenueMln'
                      ? [`${value} млн ₽`, 'Выручка']
                      : [value, 'Сделок']
                  }
                />
                <Area
                  type="monotone"
                  dataKey="revenueMln"
                  name="revenueMln"
                  stroke="#2563EB"
                  strokeWidth={2.5}
                  fill="url(#revenueAreaFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* KPI менеджеров и Конструктор правил лояльности */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card-surface p-5 sm:p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Users className="w-4 h-4 text-blue-600" />
            Эффективность менеджеров
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase">
                  <th className="py-2.5 px-2">Менеджер</th>
                  <th className="py-2.5 px-2">Сделок</th>
                  <th className="py-2.5 px-2">Выдано</th>
                  <th className="py-2.5 px-2 text-right">Выручка</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {dashboard.managerKpi.map((m) => {
                  const winPct =
                    m.total_deals > 0 ? Math.round((m.won_deals / m.total_deals) * 100) : 0;
                  return (
                    <tr key={m.manager} className="hover:bg-slate-50/70">
                      <td className="py-3 px-2">
                        <div className="flex items-center gap-2.5">
                          <div className="w-7 h-7 rounded-lg bg-blue-50 border border-blue-200 text-blue-700 text-xs font-bold flex items-center justify-center shrink-0">
                            {(m.manager[0] || 'М').toUpperCase()}
                          </div>
                          <span className="font-semibold text-slate-900">{m.manager}</span>
                        </div>
                      </td>
                      <td className="py-3 px-2 tabular-nums text-slate-700">{m.total_deals}</td>
                      <td className="py-3 px-2 tabular-nums">
                        <span className="font-bold text-emerald-600">{m.won_deals}</span>
                        <span className="text-xs text-slate-400 ml-1">({winPct}%)</span>
                      </td>
                      <td className="py-3 px-2 text-right font-semibold text-slate-900 tabular-nums">
                        {formatMoney(m.revenue)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Конструктор правил программы лояльности */}
        <form onSubmit={handleSaveRules} className="card-surface p-5 sm:p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Award className="w-4 h-4 text-emerald-600" />
            Конструктор правил лояльности и гарантий
          </h2>

          <div className="bg-blue-50/70 border border-blue-200/80 rounded-xl p-3 flex items-start gap-2.5 text-xs text-slate-700">
            <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
            <span>
              Новые правила применяются транзакционно автоматически при переходе любой сделки в статус «Выдан».
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Порог статуса VIP (₽)
              </label>
              <input
                type="number"
                className="input-field tabular-nums"
                value={rules.vipThreshold}
                onChange={(e) => setRules({ ...rules, vipThreshold: Number(e.target.value) })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Кешбэк бонусами (%)
              </label>
              <input
                type="number"
                step="0.1"
                className="input-field tabular-nums"
                value={rules.bonusRatePct}
                onChange={(e) => setRules({ ...rules, bonusRatePct: Number(e.target.value) })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Гарантия VIP (мес.)
              </label>
              <input
                type="number"
                className="input-field tabular-nums"
                value={rules.vipWarrantyMonths}
                onChange={(e) => setRules({ ...rules, vipWarrantyMonths: Number(e.target.value) })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Базовая гарантия (мес.)
              </label>
              <input
                type="number"
                className="input-field tabular-nums"
                value={rules.baseWarrantyMonths}
                onChange={(e) => setRules({ ...rules, baseWarrantyMonths: Number(e.target.value) })}
              />
            </div>
          </div>
          <button type="submit" disabled={savingRules} className="btn-primary">
            <Save className="w-4 h-4" />
            {savingRules ? 'Сохранение...' : 'Сохранить правила'}
          </button>
        </form>
      </div>

      {/* Добавление менеджера и управление правами доступа */}
      <div className="card-surface overflow-hidden">
        <div className="p-5 sm:px-6 border-b border-slate-100 space-y-4">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Shield className="w-4 h-4 text-blue-600" />
            Управление сотрудниками и ролями (RBAC)
          </h2>

          <form
            onSubmit={handleCreateStaff}
            className="bg-slate-50/90 border border-slate-200/80 rounded-2xl p-4 space-y-3"
          >
            <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
              <UserPlus className="w-4 h-4 text-blue-600" />
              Добавить менеджера / сотрудника
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Логин / Email *
                </label>
                <input
                  type="text"
                  required
                  placeholder="manager3@dealership.local"
                  className="input-field py-2"
                  value={newStaffLogin}
                  onChange={(e) => setNewStaffLogin(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Пароль (от 6 симв.) *
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  placeholder="••••••"
                  className="input-field py-2"
                  value={newStaffPassword}
                  onChange={(e) => setNewStaffPassword(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">Роль</label>
                <select
                  className="input-field py-2"
                  value={newStaffRole}
                  onChange={(e) => setNewStaffRole(e.target.value as 'manager' | 'rop')}
                >
                  <option value="manager">Менеджер (manager)</option>
                  <option value="rop">Руководитель (rop)</option>
                </select>
              </div>
              <button type="submit" disabled={creatingStaff} className="btn-primary py-2 w-full">
                <UserPlus className="w-4 h-4" />
                {creatingStaff ? 'Добавление...' : 'Добавить менеджера'}
              </button>
            </div>
          </form>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                <th className="py-3 px-6">Логин / Телефон</th>
                <th className="py-3 px-6">VK ID</th>
                <th className="py-3 px-6">Текущая роль</th>
                <th className="py-3 px-6 text-right">Изменить роль</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => {
                const badge = ROLE_BADGE_MAP[u.role] ?? ROLE_BADGE_MAP.client;
                return (
                  <tr key={u.user_id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-6 font-semibold text-slate-900">{u.login_or_phone}</td>
                    <td className="py-3 px-6 text-xs text-slate-500">{u.vk_id || '—'}</td>
                    <td className="py-3 px-6">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold border ${badge.cls}`}
                      >
                        {badge.label}
                      </span>
                    </td>
                    <td className="py-3 px-6 text-right">
                      <select
                        className="bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-medium text-slate-700 focus:outline-none focus:border-blue-500"
                        value={u.role}
                        onChange={(e) =>
                          handleRoleChange(u.user_id, e.target.value as 'client' | 'manager' | 'rop')
                        }
                      >
                        <option value="client">client</option>
                        <option value="manager">manager</option>
                        <option value="rop">rop</option>
                      </select>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
