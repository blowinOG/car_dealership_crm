import { Link } from 'react-router-dom';
import { ArrowLeft, Cookie, Lock, ShieldCheck } from 'lucide-react';

export function PrivacyPolicyPage() {
  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-blue-600 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        Вернуться на главную
      </Link>

      <article className="card-surface p-6 sm:p-9 space-y-6">
        <header className="space-y-2 pb-5 border-b border-slate-100">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold">
            <ShieldCheck className="w-3.5 h-3.5" />
            ст. 18.1 Федерального закона № 152-ФЗ • Редакция v1.0 (2026 г.)
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
            Политика обработки персональных данных (Политика конфиденциальности)
          </h1>
          <p className="text-sm text-slate-500">
            Настоящая Политика определяет порядок обработки и защиты персональных данных пользователей веб-платформы «Car DealerShip CRM».
          </p>
        </header>

        <section className="space-y-2.5 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-base font-bold text-slate-900">1. Оператор персональных данных</h2>
          <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4 space-y-1 text-xs sm:text-sm">
            <p>
              <strong>Оператор (учебный проект):</strong> Чудиновских Алексей Владимирович, студент группы ИВТб-3303-05-00 (ФГБОУ ВО «ВятГУ»)
            </p>
            <p>
              <strong>Адрес:</strong> 610000, Российская Федерация, Кировская область, г. Киров, ул. Московская, д. 36
            </p>
            <p>
              <strong>Контактный Email по вопросам ПДн:</strong>{' '}
              <span className="font-mono text-blue-700">chudinovskikh.av@vyatsu.local</span>
            </p>
          </div>
        </section>

        <section className="space-y-2.5 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-base font-bold text-slate-900">
            2. Перечень обрабатываемых персональных данных
          </h2>
          <p>
            В соответствии с принципом минимизации данных (ст. 5 ФЗ-152) система собирает только сведения, необходимые для работы автосалона с клиентом:
          </p>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>Фамилия, имя, отчество (ФИО);</li>
            <li>Контактный номер телефона и адрес электронной почты (Email);</li>
            <li>Идентификатор профиля ВКонтакте (при выборе авторизации через VK ID);</li>
            <li>История заявок, онлайн-бронирований по VIN, этапов сделок и сообщений в чате CRM;</li>
            <li>Сведения о бонусных рублях, уровне лояльности (Standard/VIP) и гарантийных сроках;</li>
            <li>Технические данные сессии: IP-адрес, время действий (в журнале аудита безопасности) и файлы cookies.</li>
          </ul>
        </section>

        <section className="space-y-2.5 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-base font-bold text-slate-900">
            3. Цели обработки и правовые основания
          </h2>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>Регистрация и аутентификация пользователей в личном кабинете (ст. 6, ст. 9 152-ФЗ);</li>
            <li>Приём и обработка заявок на тест-драйв, онлайн-бронирование автомобиля на 24 часа и сопровождение сделки;</li>
            <li>Информирование о смене статуса брони или сделки (сервисные уведомления);</li>
            <li>Учёт бонусов программы лояльности и расчёт гарантийных обязательств;</li>
            <li>Информационные и маркетинговые рассылки — исключительно при наличии отдельного согласия пользователя (ст. 15 152-ФЗ).</li>
          </ul>
        </section>

        <section className="space-y-2.5 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-base font-bold text-slate-900">
            4. Сроки хранения и локализация баз данных
          </h2>
          <p>
            Запись, систематизация, накопление и хранение персональных данных граждан РФ осуществляются в реляционной СУБД PostgreSQL, размещённой на территории Российской Федерации (ч. 5 ст. 18 ФЗ-152). Трансграничная передача данных и передача в зарубежные рекламные трекеры не производятся.
          </p>
          <p>
            Персональные данные хранятся до достижения целей обработки либо до момента отзыва согласия и удаления учётной записи пользователем.
          </p>
        </section>

        <section className="space-y-2.5 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Lock className="w-4 h-4 text-blue-600" />
            5. Меры защиты персональных данных
          </h2>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>Одностороннее хеширование паролей алгоритмом <code className="text-xs bg-slate-100 px-1.5 py-0.5 rounded">bcrypt</code> (открытые пароли в БД не хранятся);</li>
            <li>Разграничение прав доступа на уровне приложения (RBAC: клиент / менеджер / РОП) и на уровне СУБД PostgreSQL (принцип наименьших привилегий);</li>
            <li>Защита от SQL-инъекций (только параметризованные запросы), XSS и IDOR;</li>
            <li>Ограниченный срок жизни JWT-токенов (1 час) с обновлением через refresh-токен;</li>
            <li>Неизменяемый журнал регистрации событий безопасности (<code className="text-xs bg-slate-100 px-1.5 py-0.5 rounded">audit_logs</code> с запретом <code className="text-xs bg-slate-100 px-1.5 py-0.5 rounded">DELETE/TRUNCATE</code> на уровне СУБД).</li>
          </ul>
        </section>

        <section className="space-y-2.5 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Cookie className="w-4 h-4 text-amber-600" />
            6. Использование файлов cookies
          </h2>
          <p>
            На сайте используются следующие категории файлов cookies и локального хранилища браузера:
          </p>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              <strong>Технически необходимые</strong> — обеспечивают авторизацию, сохранение сессии и выбор настроек безопасности (отключить нельзя);
            </li>
            <li>
              <strong>Аналитические</strong> — используются для оценки удобства интерфейса только при явном согласии пользователя в cookie-баннере;
            </li>
            <li>
              <strong>Маркетинговые</strong> — не активируются без отдельного согласия пользователя.
            </li>
          </ul>
          <p>
            Изменить свой выбор можно в любой момент по кнопке «Настройки cookies» в подвале сайта.
          </p>
        </section>

        <section className="space-y-2.5 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-base font-bold text-slate-900">
            7. Права субъекта персональных данных и отзыв согласия
          </h2>
          <p>
            Пользователь имеет право получить сведения о своих персональных данных, потребовать их уточнения, блокирования или полного удаления (ст. 14, ст. 21 ФЗ-152). Самостоятельно удалить учётную запись и все связанные персональные данные можно в один клик в разделе{' '}
            <Link to="/cabinet" className="text-blue-600 underline font-medium">
              «Личный кабинет → Профиль и ПДн»
            </Link>{' '}
            или направив запрос на почту оператора.
          </p>
        </section>

        <footer className="pt-4 border-t border-slate-100 flex flex-wrap gap-4 text-xs">
          <Link to="/consent" className="text-blue-600 hover:text-blue-700 underline font-medium">
            Текст согласия на обработку ПДн
          </Link>
          <Link to="/terms" className="text-blue-600 hover:text-blue-700 underline font-medium">
            Пользовательское соглашение
          </Link>
        </footer>
      </article>
    </div>
  );
}
