import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Car, CheckCircle2, KeyRound, LogIn, Phone, UserCheck, UserPlus } from 'lucide-react';
import { PdConsentModal } from '../components/PdConsentModal';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

type AuthTab = 'login' | 'register' | 'staff';
type ClientLoginMethod = 'password' | 'otp' | 'vk';

export function AuthPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { registerClient, loginClient, loginWithStaff, requestOtp, verifyOtp, loginWithVk } =
    useAuth();
  const { showToast } = useToast();

  const resolveTab = (mode: string | null): AuthTab => {
    if (mode === 'register') return 'register';
    if (mode === 'staff') return 'staff';
    return 'login';
  };

  const [tab, setTab] = useState<AuthTab>(() => resolveTab(searchParams.get('mode')));
  const [loginMethod, setLoginMethod] = useState<ClientLoginMethod>('password');
  const [loading, setLoading] = useState(false);
  const [pdModalOpen, setPdModalOpen] = useState(false);

  useEffect(() => {
    setTab(resolveTab(searchParams.get('mode')));
  }, [searchParams]);

  const handleSelectTab = (nextTab: AuthTab) => {
    setTab(nextTab);
    setSearchParams({ mode: nextTab }, { replace: true });
  };

  // Форма входа клиента по почте/телефону и паролю
  const [clientLoginId, setClientLoginId] = useState('');
  const [clientPassword, setClientPassword] = useState('');

  // Форма входа клиента по SMS (OTP)
  const [phone, setPhone] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);

  // Форма входа клиента через VK ID
  const [vkCode, setVkCode] = useState('');

  // Форма регистрации клиента
  const [regFullName, setRegFullName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regPasswordConfirm, setRegPasswordConfirm] = useState('');
  const [regPdConsent, setRegPdConsent] = useState(false);

  // Форма входа сотрудника
  const [staffLogin, setStaffLogin] = useState('');
  const [staffPassword, setStaffPassword] = useState('');

  const redirectByRole = (role: string) => {
    if (role === 'rop') navigate('/analytics');
    else if (role === 'manager') navigate('/crm');
    else navigate('/cabinet');
  };

  const handleClientLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientLoginId.trim()) {
      showToast('error', 'Укажите адрес электронной почты');
      return;
    }
    setLoading(true);
    try {
      const user = await loginClient(clientLoginId.trim(), clientPassword);
      showToast('success', 'Вход выполнен успешно');
      redirectByRole(user.role);
    } catch (err) {
      showToast('error', (err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterClient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!regFullName.trim()) {
      showToast('error', 'Укажите ваше ФИО');
      return;
    }
    if (!/^\+?[0-9]{10,15}$/.test(regPhone.trim())) {
      showToast('error', 'Укажите корректный номер телефона (например, +79001234567)');
      return;
    }
    if (regPassword.length < 6) {
      showToast('error', 'Пароль должен содержать минимум 6 символов');
      return;
    }
    if (regPassword !== regPasswordConfirm) {
      showToast('error', 'Пароли не совпадают');
      return;
    }
    if (!regPdConsent) {
      showToast('error', 'Необходимо согласие на обработку персональных данных');
      return;
    }

    setLoading(true);
    try {
      const user = await registerClient({
        fullName: regFullName.trim(),
        phone: regPhone.trim(),
        email: regEmail.trim() || undefined,
        password: regPassword,
        pdConsent: regPdConsent,
      });
      showToast('success', 'Регистрация завершена! Добро пожаловать в личный кабинет.');
      redirectByRole(user.role);
    } catch (err) {
      showToast('error', (err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleRequestOtp = async () => {
    if (!/^\+?[0-9]{10,15}$/.test(phone.trim())) {
      showToast('error', 'Некорректный формат номера телефона');
      return;
    }
    setLoading(true);
    try {
      const res = await requestOtp(phone.trim());
      setOtpSent(true);
      setOtpCode(res.demoCode);
      showToast('info', `SMS-код (заглушка): ${res.demoCode}`);
    } catch (err) {
      showToast('error', (err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\+?[0-9]{10,15}$/.test(phone.trim())) {
      showToast('error', 'Укажите корректный номер телефона');
      return;
    }
    setLoading(true);
    try {
      const user = await verifyOtp({
        phone: phone.trim(),
        code: otpCode.trim(),
        pdConsent: true,
      });
      showToast('success', 'Вход выполнен успешно');
      redirectByRole(user.role);
    } catch (err) {
      showToast('error', (err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleVkLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vkCode.trim()) {
      showToast('error', 'Укажите код авторизации VK ID');
      return;
    }
    setLoading(true);
    try {
      const user = await loginWithVk(vkCode.trim());
      showToast('success', 'Авторизация через VK ID выполнена');
      redirectByRole(user.role);
    } catch (err) {
      showToast('error', (err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleStaffLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const user = await loginWithStaff(staffLogin.trim(), staffPassword);
      showToast('success', `Добро пожаловать, ${user.loginOrPhone}`);
      redirectByRole(user.role);
    } catch (err) {
      showToast('error', (err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto py-4 sm:py-8">
      <div className="grid grid-cols-1 lg:grid-cols-5 overflow-hidden rounded-3xl bg-white border border-slate-200/90 shadow-xl shadow-slate-900/5">
        {/* Левая брендированная панель */}
        <div className="lg:col-span-2 bg-gradient-to-br from-blue-600 via-blue-700 to-indigo-700 text-white p-7 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <div className="w-11 h-11 rounded-2xl bg-white/15 backdrop-blur flex items-center justify-center">
              <Car className="w-6 h-6 text-white" />
            </div>
            <h2 className="text-2xl font-bold leading-snug">Car DealerShip CRM</h2>
            <p className="text-sm text-blue-100 leading-relaxed">
              Единый клиентский контур автосалона: от подбора по VIN и бронирования на 24 часа до выдачи и VIP-гарантии.
            </p>
          </div>

          <ul className="space-y-3 text-xs text-blue-50">
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />
              <span>
                <strong>Клиент:</strong> личный кабинет, живой таймер брони, этапы сделки и счётчик гарантии
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />
              <span>
                <strong>Менеджер:</strong> Drag-and-Drop Канбан, омниканальный чат и приём лидов из VK
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />
              <span>
                <strong>РОП:</strong> воронка продаж, KPI менеджеров, правила лояльности и RBAC
              </span>
            </li>
          </ul>
        </div>

        {/* Правая колонка с формой */}
        <div className="lg:col-span-3 p-6 sm:p-8 space-y-5">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              {tab === 'register'
                ? 'Регистрация'
                : tab === 'staff'
                  ? 'Вход для сотрудников'
                  : 'Вход в личный кабинет'}
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              {tab === 'register'
                ? 'Создайте аккаунт клиента для бронирования авто, отслеживания сделок и бонусов'
                : tab === 'staff'
                  ? 'Авторизация менеджеров по продажам и руководителя отдела продаж (РОП)'
                  : 'Войдите удобным способом: по почте, номеру телефона или через ВКонтакте'}
            </p>
          </div>

          {/* 3 чистые верхние вкладки */}
          <div className="grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200/70">
            <button
              type="button"
              onClick={() => handleSelectTab('login')}
              className={`py-2 px-2 rounded-lg text-xs font-semibold transition-all ${
                tab === 'login'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Вход
            </button>
            <button
              type="button"
              onClick={() => handleSelectTab('register')}
              className={`py-2 px-2 rounded-lg text-xs font-semibold transition-all ${
                tab === 'register'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Регистрация
            </button>
            <button
              type="button"
              onClick={() => handleSelectTab('staff')}
              className={`py-2 px-2 rounded-lg text-xs font-semibold transition-all ${
                tab === 'staff'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Для сотрудников
            </button>
          </div>

          {/* Вкладка 1: Объединённый вход для пользователей */}
          {tab === 'login' && (
            <div className="space-y-4">
              {/* Выбор способа входа */}
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setLoginMethod('password')}
                  className={`py-2 px-2.5 rounded-xl text-xs font-semibold border transition-all ${
                    loginMethod === 'password'
                      ? 'bg-blue-50 border-blue-300 text-blue-800'
                      : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  По почте
                </button>
                <button
                  type="button"
                  onClick={() => setLoginMethod('otp')}
                  className={`py-2 px-2.5 rounded-xl text-xs font-semibold border transition-all ${
                    loginMethod === 'otp'
                      ? 'bg-blue-50 border-blue-300 text-blue-800'
                      : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  По SMS
                </button>
                <button
                  type="button"
                  onClick={() => setLoginMethod('vk')}
                  className={`py-2 px-2.5 rounded-xl text-xs font-semibold border transition-all ${
                    loginMethod === 'vk'
                      ? 'bg-blue-50 border-blue-300 text-blue-800'
                      : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  ВКонтакте
                </button>
              </div>

              {loginMethod === 'password' && (
                <form onSubmit={handleClientLogin} className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Email (почта)
                    </label>
                    <input
                      type="email"
                      required
                      className="input-field"
                      value={clientLoginId}
                      onChange={(e) => setClientLoginId(e.target.value)}
                      placeholder="client@example.com"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Пароль</label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      className="input-field"
                      value={clientPassword}
                      onChange={(e) => setClientPassword(e.target.value)}
                      placeholder="Введите пароль"
                    />
                  </div>

                  <button type="submit" disabled={loading} className="btn-primary w-full">
                    <LogIn className="w-4 h-4" />
                    {loading ? 'Вход...' : 'Войти'}
                  </button>
                </form>
              )}

              {loginMethod === 'otp' && (
                <form onSubmit={handleVerifyOtp} className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Номер телефона
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="tel"
                        required
                        className="input-field"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+79001234567"
                      />
                      <button
                        type="button"
                        onClick={handleRequestOtp}
                        disabled={loading}
                        className="btn-secondary shrink-0"
                      >
                        <Phone className="w-4 h-4 text-blue-600" />
                        Код
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      SMS-код {otpSent ? '(отправлен)' : '(демо-код: 123456)'}
                    </label>
                    <input
                      type="text"
                      required
                      className="input-field font-mono"
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value)}
                      placeholder="123456"
                    />
                  </div>

                  <button type="submit" disabled={loading} className="btn-primary w-full">
                    <UserCheck className="w-4 h-4" />
                    {loading ? 'Вход...' : 'Войти по SMS-коду'}
                  </button>
                </form>
              )}

              {loginMethod === 'vk' && (
                <form onSubmit={handleVkLogin} className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Код авторизации VK ID
                    </label>
                    <input
                      type="text"
                      required
                      className="input-field font-mono"
                      value={vkCode}
                      onChange={(e) => setVkCode(e.target.value)}
                      placeholder="demo_vk_code"
                    />
                  </div>
                  <button type="submit" disabled={loading} className="btn-primary w-full">
                    <LogIn className="w-4 h-4" />
                    {loading ? 'Авторизация...' : 'Войти через ВКонтакте'}
                  </button>
                </form>
              )}

              <p className="text-center text-xs text-slate-500">
                Нет аккаунта?{' '}
                <button
                  type="button"
                  onClick={() => handleSelectTab('register')}
                  className="font-semibold text-blue-600 hover:text-blue-700"
                >
                  Зарегистрироваться
                </button>
              </p>

              {/* Блок быстрого автозаполнения тестовых пользователей */}
              <div className="pt-4 border-t border-slate-100 space-y-2.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Тестовые пользователи (автозаполнение)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setLoginMethod('otp');
                      setPhone('+79001234567');
                      setOtpCode('123456');
                    }}
                    className="p-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-blue-300 text-left transition-all"
                  >
                    <p className="text-xs font-bold text-slate-800">Клиент 1 (По SMS)</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">+79001234567 • код 123456</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setLoginMethod('vk');
                      setVkCode('demo_vk_code');
                    }}
                    className="p-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-blue-300 text-left transition-all"
                  >
                    <p className="text-xs font-bold text-slate-800">Клиент 2 (VK ID)</p>
                    <p className="text-[11px] text-slate-500 mt-0.5 font-mono">demo_vk_code</p>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Вкладка 2: Регистрация обычного пользователя (согласие ПДн только здесь) */}
          {tab === 'register' && (
            <form onSubmit={handleRegisterClient} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">ФИО *</label>
                <input
                  type="text"
                  required
                  className="input-field"
                  value={regFullName}
                  onChange={(e) => setRegFullName(e.target.value)}
                  placeholder="Иванов Алексей Сергеевич"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Номер телефона *
                  </label>
                  <input
                    type="tel"
                    required
                    className="input-field"
                    value={regPhone}
                    onChange={(e) => setRegPhone(e.target.value)}
                    placeholder="+79001234567"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Email (необязательно)
                  </label>
                  <input
                    type="email"
                    className="input-field"
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="client@example.com"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Пароль (от 6 симв.) *
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    className="input-field"
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="••••••"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Повторите пароль *
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    className="input-field"
                    value={regPasswordConfirm}
                    onChange={(e) => setRegPasswordConfirm(e.target.value)}
                    placeholder="••••••"
                  />
                </div>
              </div>

              <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer bg-slate-50 p-3 rounded-xl border border-slate-200/80">
                <input
                  type="checkbox"
                  checked={regPdConsent}
                  onChange={(e) => setRegPdConsent(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <span className="leading-relaxed">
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

              <button type="submit" disabled={loading} className="btn-primary w-full">
                <UserPlus className="w-4 h-4" />
                {loading ? 'Регистрация...' : 'Зарегистрироваться'}
              </button>

              <a
                href="https://vk.ru"
                target="_blank"
                rel="noopener noreferrer"
                className="btn-secondary w-full border-blue-200 text-blue-700 hover:bg-blue-50 hover:border-blue-300"
              >
                <UserPlus className="w-4 h-4" />
                Регистрация через VK
              </a>

              <p className="text-center text-xs text-slate-500 pt-1">
                Уже есть аккаунт?{' '}
                <button
                  type="button"
                  onClick={() => handleSelectTab('login')}
                  className="font-semibold text-blue-600 hover:text-blue-700"
                >
                  Войти
                </button>
              </p>
            </form>
          )}

          {/* Вкладка 3: Для сотрудников */}
          {tab === 'staff' && (
            <div className="space-y-4">
              <form onSubmit={handleStaffLogin} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Логин сотрудника
                  </label>
                  <input
                    type="text"
                    required
                    className="input-field"
                    value={staffLogin}
                    onChange={(e) => setStaffLogin(e.target.value)}
                    placeholder="manager@dealership.local"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Пароль</label>
                  <input
                    type="password"
                    required
                    className="input-field"
                    value={staffPassword}
                    onChange={(e) => setStaffPassword(e.target.value)}
                    placeholder="Введите пароль"
                  />
                </div>

                <button type="submit" disabled={loading} className="btn-primary w-full">
                  <KeyRound className="w-4 h-4" />
                  {loading ? 'Вход...' : 'Войти в CRM-панель'}
                </button>
              </form>

              {/* Тестовые сотрудники ниже формы */}
              <div className="pt-4 border-t border-slate-100 space-y-2.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Тестовые сотрудники (автозаполнение)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setStaffLogin('manager@dealership.local');
                      setStaffPassword('DemoPass123!');
                    }}
                    className={`p-2.5 rounded-xl border text-left transition-all ${
                      staffLogin === 'manager@dealership.local'
                        ? 'bg-blue-50 border-blue-300 text-blue-900'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <p className="text-xs font-bold">Менеджер 1</p>
                    <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                      manager@dealership.local
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setStaffLogin('manager2@dealership.local');
                      setStaffPassword('DemoPass123!');
                    }}
                    className={`p-2.5 rounded-xl border text-left transition-all ${
                      staffLogin === 'manager2@dealership.local'
                        ? 'bg-blue-50 border-blue-300 text-blue-900'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <p className="text-xs font-bold">Менеджер 2</p>
                    <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                      manager2@dealership.local
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setStaffLogin('rop@dealership.local');
                      setStaffPassword('DemoPass123!');
                    }}
                    className={`p-2.5 rounded-xl border text-left transition-all ${
                      staffLogin === 'rop@dealership.local'
                        ? 'bg-indigo-50 border-indigo-300 text-indigo-900'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <p className="text-xs font-bold">РОП</p>
                    <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                      rop@dealership.local
                    </p>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <PdConsentModal open={pdModalOpen} onClose={() => setPdModalOpen(false)} />
    </div>
  );
}
