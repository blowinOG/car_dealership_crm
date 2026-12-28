import { Link } from 'react-router-dom';
import { ArrowLeft, ShieldCheck } from 'lucide-react';

export function ConsentPage() {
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
            Отдельный документ по ст. 9 ФЗ-152 • Версия v1.0 (2026 г.)
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
            Согласие на обработку персональных данных
          </h1>
          <p className="text-sm text-slate-500">
            Оформляется отдельным волеизъявлением пользователя путём самостоятельной установки отметки в пустом чекбоксе (не включается в Пользовательское соглашение или оферту).
          </p>
        </header>

        <section className="space-y-3 text-sm text-slate-700 leading-relaxed">
          <p>
            Настоящим я, субъект персональных данных, свободно, своей волей и в своём интересе даю согласие оператору персональных данных —{' '}
            <strong className="text-slate-900">
              Чудиновских Алексею Владимировичу (учебный проект «Car DealerShip CRM», гр. ИВТб-3303-05-00, ФГБОУ ВО «ВятГУ», 610000, г. Киров, ул. Московская, д. 36, email: chudinovskikh.av@vyatsu.local)
            </strong>{' '}
            — на обработку моих персональных данных на условиях, указанных ниже:
          </p>

          <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4 space-y-2">
            <h2 className="font-bold text-slate-900">1. Перечень персональных данных:</h2>
            <ul className="list-disc pl-5 space-y-1">
              <li>Фамилия, имя, отчество;</li>
              <li>Номер контактного телефона;</li>
              <li>Адрес электронной почты (Email);</li>
              <li>Данные о выбранных автомобилях (VIN), заявках, онлайн-бронированиях и сообщениях в чате CRM.</li>
            </ul>
          </div>

          <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4 space-y-2">
            <h2 className="font-bold text-slate-900">2. Цели обработки:</h2>
            <ul className="list-disc pl-5 space-y-1">
              <li>Регистрация и ведение личного кабинета клиента;</li>
              <li>Обработка заявок на тест-драйв и онлайн-бронирований по VIN (24 часа);</li>
              <li>Обратная связь менеджера автосалона и сервисные уведомления по ходу сделки;</li>
              <li>Расчёт бонусных рублей программы лояльности и сроков гарантии.</li>
            </ul>
          </div>

          <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4 space-y-2">
            <h2 className="font-bold text-slate-900">3. Перечень действий с данными:</h2>
            <p>
              Сбор, запись, систематизация, накопление, хранение в СУБД PostgreSQL на территории РФ, уточнение (обновление, изменение), использование, передача в рамках сервисных уведомлений, блокирование и удаление (уничтожение) персональных данных с использованием средств автоматизации.
            </p>
          </div>

          <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4 space-y-2">
            <h2 className="font-bold text-slate-900">
              4. Фиксация факта согласия, срок действия и порядок отзыва:
            </h2>
            <p>
              Факт дачи согласия (дата, время, IP-адрес и версия текста <code className="text-xs bg-white px-1.5 py-0.5 rounded border border-slate-200">v1.0</code>) автоматически фиксируется в журнале аудита безопасности (<code className="text-xs bg-white px-1.5 py-0.5 rounded border border-slate-200">audit_logs</code>).
            </p>
            <p>
              Согласие действует до достижения целей обработки либо до его отзыва субъектом. Отозвать согласие и полностью удалить персональные данные можно в любой момент в{' '}
              <Link to="/cabinet" className="text-blue-600 underline font-medium">
                Личном кабинете (Профиль и ПДн → «Удалить аккаунт и ПДн»)
              </Link>{' '}
              или направив обращение на <span className="font-mono text-blue-700">chudinovskikh.av@vyatsu.local</span>.
            </p>
          </div>
        </section>

        <footer className="pt-4 border-t border-slate-100 flex flex-wrap gap-4 text-xs">
          <Link to="/privacy" className="text-blue-600 hover:text-blue-700 underline font-medium">
            Политика конфиденциальности
          </Link>
          <Link to="/terms" className="text-blue-600 hover:text-blue-700 underline font-medium">
            Пользовательское соглашение
          </Link>
        </footer>
      </article>
    </div>
  );
}
