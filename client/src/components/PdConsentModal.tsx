import { Link } from 'react-router-dom';
import { ShieldCheck, X } from 'lucide-react';

interface PdConsentModalProps {
  open: boolean;
  onClose: () => void;
}

export function PdConsentModal({ open, onClose }: PdConsentModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white border border-slate-200 rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl max-h-[85vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Согласие на обработку персональных данных
              </h2>
              <p className="text-[11px] text-slate-500">В соответствии с ФЗ-152 «О персональных данных»</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
            aria-label="Закрыть"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto pr-1 space-y-3 text-xs text-slate-600 leading-relaxed">
          <p>
            Регистрируясь в системе <strong className="text-slate-900">Car DealerShip CRM</strong>,
            вы даёте согласие на обработку указанных вами персональных данных на следующих условиях:
          </p>

          <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-3.5 space-y-1.5">
            <p className="font-semibold text-slate-900">1. Перечень обрабатываемых данных:</p>
            <ul className="list-disc pl-4 space-y-1">
              <li>Фамилия, имя, отчество (ФИО);</li>
              <li>Контактный номер телефона и адрес электронной почты (Email);</li>
              <li>История заявок, онлайн-бронирований по VIN, сделок и обращений в чат;</li>
              <li>Сведения о бонусном счёте, VIP-статусе и гарантийных обязательствах.</li>
            </ul>
          </div>

          <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-3.5 space-y-1.5">
            <p className="font-semibold text-slate-900">2. Цели обработки данных:</p>
            <ul className="list-disc pl-4 space-y-1">
              <li>Оформление заявок на тест-драйв, онлайн-бронирований на 24 часа и сделок;</li>
              <li>Связь менеджера автосалона и отправка сервисных уведомлений о статусе сделки;</li>
              <li>Начисление бонусных рублей на ТО и доп. оборудование, расчёт гарантии.</li>
            </ul>
          </div>

          <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-3.5 space-y-1.5">
            <p className="font-semibold text-slate-900">3. Срок хранения и отзыв согласия:</p>
            <p>
              Согласие действует до момента его отзыва. Вы вправе в любой момент полностью удалить
              свою учётную запись и персональные данные в разделе{' '}
              <strong className="text-slate-900">«Личный кабинет → Профиль и ПДн»</strong>.
            </p>
          </div>
        </div>

        <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-3 text-[11px]">
            <Link
              to="/consent"
              onClick={onClose}
              className="text-blue-600 underline hover:text-blue-700 font-medium"
            >
              Полный текст согласия
            </Link>
            <Link
              to="/privacy"
              onClick={onClose}
              className="text-blue-600 underline hover:text-blue-700 font-medium"
            >
              Политика конфиденциальности
            </Link>
          </div>
          <button type="button" onClick={onClose} className="btn-primary px-5 py-2 text-xs">
            Понятно
          </button>
        </div>
      </div>
    </div>
  );
}
