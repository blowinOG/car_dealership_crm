import { Link } from 'react-router-dom';
import { ArrowLeft, FileText } from 'lucide-react';

export function TermsPage() {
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
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-xs font-semibold">
            <FileText className="w-3.5 h-3.5" />
            Правила использования сервиса • Редакция v1.0 (2026 г.)
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
            Пользовательское соглашение
          </h1>
          <p className="text-sm text-slate-500">
            Настоящее Соглашение регулирует правила использования веб-платформы «Car DealerShip CRM» и не заменяет отдельного согласия на обработку персональных данных.
          </p>
        </header>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-base font-bold text-slate-900">1. Общие положения</h2>
          <p>
            Веб-приложение «Car DealerShip CRM» предоставляет пользователям возможность просматривать витрину автомобилей с уникальными VIN-номерами, оставлять заявки на консультацию и тест-драйв, оформлять онлайн-бронирование автомобиля на 24 часа и отслеживать ход сделки, бонусный баланс и гарантию в личном кабинете.
          </p>
        </section>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-base font-bold text-slate-900">
            2. Порядок онлайн-бронирования (24 часа)
          </h2>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>Онлайн-бронирование доступно авторизованным клиентам для автомобилей в статусе «В наличии»;</li>
            <li>Бронь фиксирует выбранный автомобиль по VIN на срок 24 часа с момента оформления;</li>
            <li>При отсутствии подтверждения в течение 24 часов бронь автоматически аннулируется системой, а автомобиль возвращается в свободную продажу;</li>
            <li>Подача повторной заявки на уже забронированный или проданный автомобиль технически ограничена.</li>
          </ul>
        </section>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-base font-bold text-slate-900">3. Права и обязанности сторон</h2>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>Пользователь обязуется указывать достоверные контактные данные и не передавать пароль третьим лицам;</li>
            <li>Запрещены попытки обхода ограничений доступа, автоматизированного перебора паролей и внедрения вредоносного кода;</li>
            <li>Администрация сервиса обеспечивает защиту учётных записей и конфиденциальность переписки в соответствии с Политикой конфиденциальности.</li>
          </ul>
        </section>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-base font-bold text-slate-900">4. Программа лояльности и гарантия</h2>
          <p>
            Начисление бонусных рублей на ТО и дополнительное оборудование, присвоение VIP-статуса (при сумме покупок от 3 000 000 ₽) и расчёт срока гарантии осуществляются автоматически при завершении сделки (переводе в статус «Выдан»).
          </p>
        </section>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-base font-bold text-slate-900">
            5. Ответственность и разрешение споров
          </h2>
          <p>
            Настоящий проект разработан в учебных целях (ФГБОУ ВО «ВятГУ», 2026 г.). Все споры и обращения пользователей рассматриваются по электронной почте владельца сайта{' '}
            <span className="font-mono text-blue-700">chudinovskikh.av@vyatsu.local</span> в порядке, предусмотренном законодательством РФ.
          </p>
        </section>

        <footer className="pt-4 border-t border-slate-100 flex flex-wrap gap-4 text-xs">
          <Link to="/privacy" className="text-blue-600 hover:text-blue-700 underline font-medium">
            Политика конфиденциальности
          </Link>
          <Link to="/consent" className="text-blue-600 hover:text-blue-700 underline font-medium">
            Согласие на обработку ПДн
          </Link>
        </footer>
      </article>
    </div>
  );
}
