import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  CalendarClock,
  Car,
  Filter,
  RotateCcw,
  Search,
  Sparkles,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { CatalogFilter, VehicleStubDto } from '../types';

const BRANDS = ['Lada', 'Kia', 'Chery', 'Haval', 'Geely', 'Hyundai', 'Exeed', 'Tank'];

export function CatalogPage() {
  const { isAuthenticated, user } = useAuth();
  const { showToast } = useToast();
  const [vehicles, setVehicles] = useState<VehicleStubDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<CatalogFilter>({
    search: '',
    brand: '',
    status: '',
    minPrice: '',
    maxPrice: '',
    sortBy: '',
  });

  const loadCatalog = async (activeFilter: CatalogFilter) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (activeFilter.search) params.set('search', activeFilter.search);
      if (activeFilter.brand) params.set('brand', activeFilter.brand);
      if (activeFilter.status) params.set('status', activeFilter.status);
      if (activeFilter.minPrice) params.set('minPrice', activeFilter.minPrice);
      if (activeFilter.maxPrice) params.set('maxPrice', activeFilter.maxPrice);
      if (activeFilter.sortBy) params.set('sortBy', activeFilter.sortBy);

      const qs = params.toString();
      const data = await apiRequest<{ items: VehicleStubDto[] }>(
        `/catalog${qs ? `?${qs}` : ''}`,
        { skipAuth: true },
      );
      setVehicles(data.items);
    } catch (err) {
      showToast('error', (err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCatalog(filter);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleApplyFilters = (e: React.FormEvent) => {
    e.preventDefault();
    loadCatalog(filter);
  };

  const handleSelectBrandChip = (brand: string) => {
    const nextBrand = filter.brand === brand ? '' : brand;
    const nextFilter = { ...filter, brand: nextBrand };
    setFilter(nextFilter);
    loadCatalog(nextFilter);
  };

  const handleReset = () => {
    const empty: CatalogFilter = {
      search: '',
      brand: '',
      status: '',
      minPrice: '',
      maxPrice: '',
      sortBy: '',
    };
    setFilter(empty);
    loadCatalog(empty);
  };

  const formatPrice = (price: number) =>
    new Intl.NumberFormat('ru-RU', {
      style: 'currency',
      currency: 'RUB',
      maximumFractionDigits: 0,
    }).format(price);

  const availableCount = vehicles.filter((v) => v.stockStatus === 'available').length;
  const ctaLink = !isAuthenticated
    ? '/auth'
    : user?.role === 'rop'
      ? '/analytics'
      : user?.role === 'manager'
        ? '/crm'
        : '/cabinet';
  const ctaLabel = !isAuthenticated
    ? 'Войти в личный кабинет'
    : user?.role === 'rop'
      ? 'Открыть аналитику РОП'
      : user?.role === 'manager'
        ? 'Открыть CRM и Канбан'
        : 'Перейти в личный кабинет';

  return (
    <div className="space-y-7">
      {/* Светлая Hero-секция */}
      <section className="relative overflow-hidden rounded-3xl border border-slate-200/90 bg-gradient-to-br from-white via-blue-50/40 to-indigo-50/70 p-6 sm:p-9 shadow-card">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-7 space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 border border-blue-200/80 text-blue-700 text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5" />
              Онлайн-витрина автосалона
            </div>
            <h1 className="text-2xl sm:text-4xl font-bold tracking-tight text-slate-900 leading-tight">
              Выберите автомобиль и контролируйте сделку онлайн
            </h1>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl">
              Прозрачный каталог с уникальными VIN-номерами: бронируйте автомобиль на 24 часа в один клик, отслеживайте этапы сделки и получайте VIP-гарантию до 60 месяцев.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link to={ctaLink} className="btn-primary">
                {ctaLabel}
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          {/* 3 карточки преимуществ */}
          <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-3">
            <div className="bg-white/90 backdrop-blur border border-slate-200/80 rounded-2xl p-4 flex items-center gap-3.5 shadow-sm">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                <Car className="w-5 h-5" />
              </div>
              <div>
                <p className="text-lg font-bold text-slate-900 tabular-nums leading-none">
                  {loading ? '...' : availableCount} авто в наличии
                </p>
                <p className="text-xs text-slate-500 mt-1">Актуальный склад с привязкой к VIN</p>
              </div>
            </div>

            <div className="bg-white/90 backdrop-blur border border-slate-200/80 rounded-2xl p-4 flex items-center gap-3.5 shadow-sm">
              <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                <CalendarClock className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-bold text-slate-900">Бронь VIN на 24 часа</p>
                <p className="text-xs text-slate-500 mt-0.5">Умный таймер автосброса резерва</p>
              </div>
            </div>

            <div className="bg-white/90 backdrop-blur border border-slate-200/80 rounded-2xl p-4 flex items-center gap-3.5 shadow-sm">
              <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                <Award className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-bold text-slate-900">VIP-лояльность и гарантия</p>
                <p className="text-xs text-slate-500 mt-0.5">Бонусы и до 60 мес. защиты после выдачи</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Панель фильтров и быстрые чипы марок */}
      <section className="card-surface p-4 sm:p-5 space-y-4">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <span className="text-xs font-semibold text-slate-500 shrink-0 mr-1">Марка:</span>
          <button
            type="button"
            onClick={() => handleSelectBrandChip('')}
            className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-all shrink-0 ${
              filter.brand === ''
                ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            Все марки
          </button>
          {BRANDS.map((b) => (
            <button
              key={b}
              type="button"
              onClick={() => handleSelectBrandChip(b)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-all shrink-0 ${
                filter.brand === b
                  ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              {b}
            </button>
          ))}
        </div>

        <form
          onSubmit={handleApplyFilters}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3"
        >
          <div className="lg:col-span-4 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              placeholder="Поиск по марке, модели или VIN..."
              className="input-field pl-10"
              value={filter.search}
              onChange={(e) => setFilter((f) => ({ ...f, search: e.target.value }))}
            />
          </div>

          <div className="lg:col-span-2">
            <select
              className="input-field"
              value={filter.status}
              onChange={(e) =>
                setFilter((f) => ({ ...f, status: e.target.value as CatalogFilter['status'] }))
              }
            >
              <option value="">Любой статус</option>
              <option value="available">В наличии</option>
              <option value="reserved">Резерв (24ч)</option>
              <option value="sold">Продан</option>
            </select>
          </div>

          <div className="lg:col-span-2 grid grid-cols-2 gap-2">
            <input
              type="number"
              min={0}
              placeholder="Цена от"
              className="input-field px-2.5 text-xs"
              value={filter.minPrice}
              onChange={(e) => setFilter((f) => ({ ...f, minPrice: e.target.value }))}
            />
            <input
              type="number"
              min={0}
              placeholder="До ₽"
              className="input-field px-2.5 text-xs"
              value={filter.maxPrice}
              onChange={(e) => setFilter((f) => ({ ...f, maxPrice: e.target.value }))}
            />
          </div>

          <div className="lg:col-span-2">
            <select
              className="input-field"
              value={filter.sortBy}
              onChange={(e) =>
                setFilter((f) => ({ ...f, sortBy: e.target.value as CatalogFilter['sortBy'] }))
              }
            >
              <option value="">Сортировка</option>
              <option value="price_asc">Сначала дешевле</option>
              <option value="price_desc">Сначала дороже</option>
              <option value="year_desc">Сначала новее</option>
            </select>
          </div>

          <div className="lg:col-span-2 flex gap-2">
            <button type="submit" className="btn-primary flex-1">
              <Filter className="w-4 h-4" />
              Найти
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="btn-secondary px-3"
              title="Сбросить фильтры"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </form>
      </section>

      {/* Сетка автомобилей */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="card-surface h-80 animate-pulse bg-slate-100" />
          ))}
        </div>
      ) : vehicles.length === 0 ? (
        <div className="card-surface p-12 text-center space-y-3">
          <Car className="w-10 h-10 text-slate-300 mx-auto" />
          <p className="text-lg font-semibold text-slate-900">Автомобили не найдены</p>
          <p className="text-sm text-slate-500">
            Попробуйте изменить марку, ценовой диапазон или сбросить фильтры.
          </p>
          <button onClick={handleReset} className="btn-secondary">
            Сбросить фильтры
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {vehicles.map((v) => (
            <Link
              key={v.vin}
              to={`/vehicles/${v.vin}`}
              className="card-surface overflow-hidden hover:-translate-y-1 hover:shadow-card-hover hover:border-blue-300 transition-all duration-200 group flex flex-col"
            >
              <div className="relative aspect-[16/10] bg-slate-100 overflow-hidden">
                <img
                  src={v.imageUrl}
                  alt={`${v.brand} ${v.model}`}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <div className="absolute top-3 right-3">
                  <StatusBadge status={v.stockStatus} />
                </div>
              </div>

              <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="text-lg font-bold text-slate-900 group-hover:text-blue-600 transition-colors">
                      {v.brand} {v.model}
                    </h2>
                    <span className="text-xs font-semibold px-2.5 py-0.5 rounded-lg bg-slate-100 text-slate-600 border border-slate-200/70 shrink-0">
                      {v.year} г.
                    </span>
                  </div>
                  <p className="text-xs font-medium text-slate-500 mt-1">{v.trim}</p>

                  <div className="flex flex-wrap gap-1.5 mt-3">
                    <span className="text-[11px] px-2 py-0.5 rounded-md bg-slate-50 border border-slate-200/80 text-slate-600">
                      {v.engine}
                    </span>
                    <span className="text-[11px] px-2 py-0.5 rounded-md bg-slate-50 border border-slate-200/80 text-slate-600">
                      {v.transmission}
                    </span>
                    <span className="text-[11px] px-2 py-0.5 rounded-md bg-slate-50 border border-slate-200/80 text-slate-600">
                      {v.color}
                    </span>
                  </div>
                </div>

                <div className="pt-3.5 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-xl font-bold text-slate-900 tabular-nums">
                    {formatPrice(v.price)}
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 group-hover:text-blue-700">
                    Подробнее
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
