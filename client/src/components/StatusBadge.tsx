import { VehicleStockStatus } from '../types';

const STATUS_MAP: Record<
  VehicleStockStatus,
  { label: string; classes: string; dotClass: string }
> = {
  available: {
    label: 'В наличии',
    classes: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dotClass: 'bg-emerald-500',
  },
  reserved: {
    label: 'Резерв (24ч)',
    classes: 'bg-amber-50 text-amber-700 border-amber-200',
    dotClass: 'bg-amber-500',
  },
  sold: {
    label: 'Продан',
    classes: 'bg-slate-100 text-slate-600 border-slate-200',
    dotClass: 'bg-slate-400',
  },
};

export function StatusBadge({ status }: { status: VehicleStockStatus }) {
  const info = STATUS_MAP[status] ?? STATUS_MAP.available;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border shadow-sm ${info.classes}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${info.dotClass}`} />
      {info.label}
    </span>
  );
}
