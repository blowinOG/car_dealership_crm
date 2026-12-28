import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  Briefcase,
  CalendarClock,
  Check,
  ChevronLeft,
  ChevronRight,
  Crown,
  Gift,
  GripVertical,
  History,
  Kanban,
  Mail,
  MessageSquare,
  Phone,
  Plus,
  Save,
  Search,
  Send,
  Sparkles,
  StickyNote,
  TrendingUp,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import { useToast } from '../context/ToastContext';
import { VehicleStubDto } from '../types';

type CrmTab = 'kanban' | 'clients' | 'chats' | 'bookings' | 'pushes';
type ClientHistorySubtab = 'deals' | 'bookings' | 'notifications';

interface DealItem {
  deal_id: string;
  client_id: string;
  vehicle_vin: string;
  stage: string;
  amount: number;
  created_at: string;
  client_name: string;
  client_phone: string;
  client_type: string;
  lead_source: string;
  manager_login: string | null;
  vehicle: VehicleStubDto | null;
}

interface KanbanColumn {
  stage: string;
  title: string;
  items: DealItem[];
}

interface ClientRow {
  client_id: string;
  full_name: string;
  phone: string;
  email: string | null;
  client_type: 'lead' | 'buyer';
  lead_source: 'site' | 'vk' | 'call';
  loyalty_tier: 'Standard' | 'VIP';
  bonus_points: number;
  discount_pct: number;
  total_spent: number;
  deals_count: number;
  active_bookings_count: number;
  created_at: string;
}

interface ClientDetailsResponse {
  client: ClientRow;
  deals: Array<{
    deal_id: string;
    vehicle_vin: string;
    stage: string;
    amount: number;
    created_at: string;
    manager_login: string | null;
    vehicle: VehicleStubDto | null;
  }>;
  bookings: Array<{
    booking_id: string;
    vehicle_vin: string;
    created_at: string;
    expires_at: string;
    status: string;
    vehicle: VehicleStubDto | null;
  }>;
  interactions: InteractionRow[];
  notifications: Array<{
    notification_id: string;
    channel: string;
    message: string;
    delivery_status: string;
    sent_at: string;
  }>;
}

interface InteractionRow {
  interaction_id: string;
  channel: string;
  content: string;
  created_at: string;
  manager_login: string | null;
}

interface BookingItem {
  booking_id: string;
  client_id: string;
  client_name: string;
  client_phone: string;
  vehicle_vin: string;
  expires_at: string;
  status: string;
  vehicle: VehicleStubDto | null;
}

interface PushItem {
  id: string;
  title: string;
  message: string;
  createdAt: string;
  read: boolean;
  clientId?: string;
}

const STAGE_ORDER = [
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
  delivered: 'Выдан / Успешно',
};

const STAGE_TOP_ACCENT: Record<string, string> = {
  new_lead: 'bg-slate-400',
  qualified: 'bg-blue-500',
  test_drive: 'bg-indigo-500',
  booking_payment: 'bg-amber-500',
  preparation: 'bg-violet-500',
  delivered: 'bg-emerald-500',
};

const SOURCE_BADGE: Record<string, { label: string; cls: string }> = {
  vk: { label: 'VK', cls: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  site: { label: 'Сайт', cls: 'bg-blue-50 text-blue-700 border-blue-200' },
  call: { label: 'Звонок / Салон', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
};

const BOOKING_STATUS_MAP: Record<string, { label: string; cls: string }> = {
  active: { label: 'Активна', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  confirmed: { label: 'Подтверждена', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  expired: { label: 'Истекла (24ч)', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
  cancelled: { label: 'Отменена', cls: 'bg-slate-100 text-slate-600 border-slate-200' },
};

const CHANNEL_LABELS: Record<string, string> = {
  chat: 'Чат',
  vk: 'VK',
  sms: 'SMS',
  email: 'Email',
  call: 'Телефон',
  note: 'Заметка',
};

const VIP_THRESHOLD = 3_000_000;

function getInitials(name: string): string {
  return (
    name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0].toUpperCase())
      .join('') || 'К'
  );
}

function formatPrice(price: number): string {
  return new Intl.NumberFormat('ru-RU', {
    style: 'currency',
    currency: 'RUB',
    maximumFractionDigits: 0,
  }).format(price);
}

function matchesDealSearch(deal: DealItem, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const sourceLabel = SOURCE_BADGE[deal.lead_source]?.label ?? deal.lead_source;
  const haystack = [
    deal.client_name,
    deal.client_phone,
    deal.vehicle_vin,
    deal.lead_source,
    sourceLabel,
    String(deal.amount),
    deal.vehicle?.brand,
    deal.vehicle?.model,
    deal.vehicle ? String(deal.vehicle.year) : '',
    deal.vehicle?.trim,
    deal.vehicle?.color,
    deal.vehicle?.engine,
    deal.vehicle?.transmission,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  return haystack.includes(q);
}

export function ManagerCrmPage() {
  const { showToast } = useToast();
  const [tab, setTab] = useState<CrmTab>('kanban');

  const [columns, setColumns] = useState<KanbanColumn[]>([]);
  const [columnSearches, setColumnSearches] = useState<Record<string, string>>({});
  const [clients, setClients] = useState<ClientRow[]>([]);
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [pushes, setPushes] = useState<PushItem[]>([]);

  // Фильтры раздела "Клиенты"
  const [clientSearch, setClientSearch] = useState('');
  const [clientSource, setClientSource] = useState('');
  const [clientSegment, setClientSegment] = useState<'all' | 'lead' | 'buyer' | 'vip'>('all');

  // Выбранный клиент в разделе "Клиенты"
  const [selectedProfileClient, setSelectedProfileClient] = useState<ClientRow | null>(null);
  const [clientDetails, setClientDetails] = useState<ClientDetailsResponse | null>(null);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [historySubtab, setHistorySubtab] = useState<ClientHistorySubtab>('deals');

  // Форма редактирования контактов в карточке клиента
  const [editFullName, setEditFullName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editClientType, setEditClientType] = useState<'lead' | 'buyer'>('lead');
  const [savingContacts, setSavingContacts] = useState(false);

  // VIP и бонусные рубли в карточке клиента
  const [editBonusPoints, setEditBonusPoints] = useState('0');
  const [savingLoyalty, setSavingLoyalty] = useState(false);

  // Заметки и быстрая отправка в карточке клиента
  const [noteText, setNoteText] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  const [directChannel, setDirectChannel] = useState<'email' | 'sms' | 'call' | 'vk'>('sms');
  const [directText, setDirectText] = useState('');
  const [sendingDirect, setSendingDirect] = useState(false);

  // Раздел "Чаты"
  const [chatListSearch, setChatListSearch] = useState('');
  const [selectedChatClient, setSelectedChatClient] = useState<ClientRow | null>(null);
  const [interactions, setInteractions] = useState<InteractionRow[]>([]);
  const [chatText, setChatText] = useState('');
  const [chatChannel, setChatChannel] = useState<'chat' | 'vk' | 'sms' | 'email' | 'call' | 'note'>(
    'chat',
  );

  const [simulatingVk, setSimulatingVk] = useState(false);

  // Drag-and-Drop состояния Канбана
  const [draggedDealId, setDraggedDealId] = useState<string | null>(null);
  const [dragOverStage, setDragOverStage] = useState<string | null>(null);
  const [pendingMove, setPendingMove] = useState<{
    deal: DealItem;
    targetStage: string;
    fromTitle: string;
    toTitle: string;
  } | null>(null);
  const [movingStage, setMovingStage] = useState(false);

  // Модалка новой сделки
  const [dealModalOpen, setDealModalOpen] = useState(false);
  const [catalogVehicles, setCatalogVehicles] = useState<VehicleStubDto[]>([]);
  const [newDealClientId, setNewDealClientId] = useState('');
  const [newDealVin, setNewDealVin] = useState('');
  const [newDealAmount, setNewDealAmount] = useState('');
  const [creatingDeal, setCreatingDeal] = useState(false);

  // Модалка добавления клиента (вживую в автосалоне)
  const [newClientModalOpen, setNewClientModalOpen] = useState(false);
  const [newClientName, setNewClientName] = useState('');
  const [newClientPhone, setNewClientPhone] = useState('');
  const [newClientEmail, setNewClientEmail] = useState('');
  const [newClientType, setNewClientType] = useState<'lead' | 'buyer'>('lead');
  const [newClientSource, setNewClientSource] = useState<'call' | 'site' | 'vk'>('call');
  const [newClientNote, setNewClientNote] = useState('');
  const [creatingClient, setCreatingClient] = useState(false);

  const loadKanban = useCallback(async () => {
    const data = await apiRequest<{ columns: KanbanColumn[] }>('/deals/kanban');
    setColumns(data.columns);
  }, []);

  const loadClients = useCallback(async () => {
    const params = new URLSearchParams();
    if (clientSearch.trim()) params.set('search', clientSearch.trim());
    if (clientSource) params.set('source', clientSource);
    const qs = params.toString();
    const data = await apiRequest<ClientRow[]>(`/clients${qs ? `?${qs}` : ''}`);
    setClients(data);
  }, [clientSearch, clientSource]);

  const loadBookings = useCallback(async () => {
    const data = await apiRequest<BookingItem[]>('/bookings');
    setBookings(data);
  }, []);

  const loadPushes = useCallback(async () => {
    const data = await apiRequest<PushItem[]>('/notifications/pushes');
    setPushes(data);
  }, []);

  const refreshAll = useCallback(async () => {
    try {
      await Promise.all([loadKanban(), loadClients(), loadBookings(), loadPushes()]);
    } catch (err) {
      showToast('error', (err as Error).message);
    }
  }, [loadBookings, loadClients, loadKanban, loadPushes, showToast]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  const loadClientDetails = useCallback(
    async (clientId: string) => {
      setLoadingDetails(true);
      try {
        const details = await apiRequest<ClientDetailsResponse>(`/clients/${clientId}/details`);
        setClientDetails(details);
        setSelectedProfileClient(details.client);
        setEditFullName(details.client.full_name);
        setEditPhone(details.client.phone);
        setEditEmail(details.client.email ?? '');
        setEditClientType(details.client.client_type);
        setEditBonusPoints(String(details.client.bonus_points ?? 0));
      } catch (err) {
        showToast('error', (err as Error).message);
      } finally {
        setLoadingDetails(false);
      }
    },
    [showToast],
  );

  const handleOpenNewDealModal = async () => {
    setDealModalOpen(true);
    try {
      const data = await apiRequest<{ items: VehicleStubDto[] }>('/catalog', { skipAuth: true });
      setCatalogVehicles(data.items);
      if (!newDealClientId && clients.length > 0) {
        setNewDealClientId(clients[0].client_id);
      }
      if (!newDealVin && data.items.length > 0) {
        const firstAvail = data.items.find((v) => v.stockStatus === 'available') || data.items[0];
        setNewDealVin(firstAvail.vin);
        setNewDealAmount(String(firstAvail.price));
      }
    } catch (err) {
      showToast('error', (err as Error).message);
    }
  };

  const handleCreateDeal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDealClientId || !newDealVin) {
      showToast('error', 'Выберите клиента и автомобиль');
      return;
    }
    setCreatingDeal(true);
    try {
      await apiRequest('/deals', {
        method: 'POST',
        body: JSON.stringify({
          clientId: newDealClientId,
          vehicleVin: newDealVin,
          amount: newDealAmount ? Number(newDealAmount) : undefined,
        }),
      });
      showToast('success', 'Новая сделка создана в воронке');
      setDealModalOpen(false);
      await refreshAll();
    } catch (err) {
      showToast('error', (err as Error).message);
    } finally {
      setCreatingDeal(false);
    }
  };

  const handleCreateClient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClientName.trim() || !/^\+?[0-9]{10,15}$/.test(newClientPhone.trim())) {
      showToast('error', 'Укажите корректные ФИО и телефон (например, +79001234567)');
      return;
    }
    setCreatingClient(true);
    try {
      const created = await apiRequest<{ client_id: string; full_name: string }>('/clients', {
        method: 'POST',
        body: JSON.stringify({
          fullName: newClientName.trim(),
          phone: newClientPhone.trim(),
          email: newClientEmail.trim() || undefined,
          clientType: newClientType,
          leadSource: newClientSource,
          note: newClientNote.trim() || undefined,
        }),
      });
      showToast('success', `Клиент «${created.full_name}» добавлен`);
      setNewClientModalOpen(false);
      setNewClientName('');
      setNewClientPhone('');
      setNewClientEmail('');
      setNewClientNote('');
      await loadClients();
      await loadClientDetails(created.client_id);
    } catch (err) {
      showToast('error', (err as Error).message);
    } finally {
      setCreatingClient(false);
    }
  };

  const handleSimulateVkLead = async () => {
    setSimulatingVk(true);
    try {
      const res = await apiRequest<{ message: string; lead: { fullName: string } }>(
        '/webhooks/vk-stub',
        { method: 'POST', body: JSON.stringify({}) },
      );
      showToast('success', `${res.message}: ${res.lead.fullName}`);
      await refreshAll();
    } catch (err) {
      showToast('error', (err as Error).message);
    } finally {
      setSimulatingVk(false);
    }
  };

  const handleMoveStage = async (dealId: string, nextStage: string) => {
    try {
      const res = await apiRequest<{
        loyaltyResult?: { tier: string; earnedBonusPoints: number; warrantyMonths: number } | null;
      }>(`/deals/${dealId}/stage`, {
        method: 'PATCH',
        body: JSON.stringify({ stage: nextStage }),
      });

      if (nextStage === 'delivered' && res.loyaltyResult) {
        showToast(
          'success',
          `Авто выдано! Уровень: ${res.loyaltyResult.tier}, бонусы: +${res.loyaltyResult.earnedBonusPoints} ₽, гарантия: ${res.loyaltyResult.warrantyMonths} мес.`,
        );
      } else {
        showToast('success', 'Этап сделки обновлён');
      }
      await refreshAll();
      if (selectedProfileClient) {
        await loadClientDetails(selectedProfileClient.client_id);
      }
    } catch (err) {
      showToast('error', (err as Error).message);
    }
  };

  const handleDragStart = (e: React.DragEvent, dealId: string) => {
    setDraggedDealId(dealId);
    e.dataTransfer.setData('text/plain', dealId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragEnd = () => {
    setDraggedDealId(null);
    setDragOverStage(null);
  };

  const requestMoveStage = (deal: DealItem, targetStage: string) => {
    if (!targetStage || deal.stage === targetStage || deal.stage === 'delivered') return;
    const fromTitle = columns.find((c) => c.stage === deal.stage)?.title ?? deal.stage;
    const toTitle = columns.find((c) => c.stage === targetStage)?.title ?? targetStage;
    setPendingMove({ deal, targetStage, fromTitle, toTitle });
  };

  const confirmMoveStage = async () => {
    if (!pendingMove) return;
    setMovingStage(true);
    try {
      await handleMoveStage(pendingMove.deal.deal_id, pendingMove.targetStage);
      setPendingMove(null);
    } finally {
      setMovingStage(false);
    }
  };

  const handleColumnDrop = (e: React.DragEvent, targetStage: string) => {
    e.preventDefault();
    const dealId = e.dataTransfer.getData('text/plain') || draggedDealId;
    setDraggedDealId(null);
    setDragOverStage(null);
    if (!dealId) return;

    const currentDeal = columns.flatMap((c) => c.items).find((d) => d.deal_id === dealId);
    if (!currentDeal || currentDeal.stage === targetStage) return;

    requestMoveStage(currentDeal, targetStage);
  };

  const handleSelectProfileClient = async (client: ClientRow) => {
    setSelectedProfileClient(client);
    await loadClientDetails(client.client_id);
  };

  const handleSelectChatClient = async (client: ClientRow) => {
    setSelectedChatClient(client);
    try {
      const msgs = await apiRequest<InteractionRow[]>(`/clients/${client.client_id}/interactions`);
      setInteractions(msgs);
      await loadPushes();
    } catch (err) {
      showToast('error', (err as Error).message);
    }
  };

  const handleOpenClientChat = async (clientId: string) => {
    let target = clients.find((c) => c.client_id === clientId);
    if (!target) {
      try {
        target = await apiRequest<ClientRow>(`/clients/${clientId}`);
        setClients((prev) =>
          prev.some((c) => c.client_id === target!.client_id) ? prev : [target!, ...prev],
        );
      } catch (err) {
        showToast('error', (err as Error).message);
        return;
      }
    }
    setTab('chats');
    await handleSelectChatClient(target);
  };

  const handleSaveContacts = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProfileClient) return;
    if (!editFullName.trim() || !/^\+?[0-9]{10,15}$/.test(editPhone.trim())) {
      showToast('error', 'Укажите корректные ФИО и телефон');
      return;
    }
    setSavingContacts(true);
    try {
      await apiRequest(`/clients/${selectedProfileClient.client_id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          fullName: editFullName.trim(),
          phone: editPhone.trim(),
          email: editEmail.trim(),
          clientType: editClientType,
        }),
      });
      showToast('success', 'Контактные данные клиента обновлены');
      await Promise.all([loadClients(), loadClientDetails(selectedProfileClient.client_id)]);
    } catch (err) {
      showToast('error', (err as Error).message);
    } finally {
      setSavingContacts(false);
    }
  };

  const handleToggleVip = async () => {
    if (!clientDetails) return;
    const nextTier = clientDetails.client.loyalty_tier === 'VIP' ? 'Standard' : 'VIP';
    setSavingLoyalty(true);
    try {
      await apiRequest(`/clients/${clientDetails.client.client_id}/loyalty`, {
        method: 'PATCH',
        body: JSON.stringify({ tier: nextTier }),
      });
      showToast(
        'success',
        nextTier === 'VIP' ? 'Клиенту присвоен статус VIP' : 'Уровень изменён на Standard',
      );
      await Promise.all([loadClients(), loadClientDetails(clientDetails.client.client_id)]);
    } catch (err) {
      showToast('error', (err as Error).message);
    } finally {
      setSavingLoyalty(false);
    }
  };

  const handleSaveBonusPoints = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientDetails) return;
    const val = Math.max(0, Math.round(Number(editBonusPoints) || 0));
    setSavingLoyalty(true);
    try {
      await apiRequest(`/clients/${clientDetails.client.client_id}/loyalty`, {
        method: 'PATCH',
        body: JSON.stringify({ bonusPoints: val }),
      });
      showToast('success', `Бонусный баланс обновлён: ${val.toLocaleString('ru-RU')} ₽`);
      await Promise.all([loadClients(), loadClientDetails(clientDetails.client.client_id)]);
    } catch (err) {
      showToast('error', (err as Error).message);
    } finally {
      setSavingLoyalty(false);
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProfileClient || !noteText.trim()) return;
    setSavingNote(true);
    try {
      await apiRequest(`/clients/${selectedProfileClient.client_id}/interactions`, {
        method: 'POST',
        body: JSON.stringify({ channel: 'note', content: noteText.trim() }),
      });
      setNoteText('');
      showToast('success', 'Заметка сохранена в карточке клиента');
      await loadClientDetails(selectedProfileClient.client_id);
    } catch (err) {
      showToast('error', (err as Error).message);
    } finally {
      setSavingNote(false);
    }
  };

  const handleSendDirectMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProfileClient || !directText.trim()) return;
    setSendingDirect(true);
    try {
      await apiRequest(`/clients/${selectedProfileClient.client_id}/interactions`, {
        method: 'POST',
        body: JSON.stringify({ channel: directChannel, content: directText.trim() }),
      });
      setDirectText('');
      showToast(
        'success',
        `Сообщение отправлено через канал ${CHANNEL_LABELS[directChannel] ?? directChannel}`,
      );
      await loadClientDetails(selectedProfileClient.client_id);
    } catch (err) {
      showToast('error', (err as Error).message);
    } finally {
      setSendingDirect(false);
    }
  };

  const handleSendChatMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedChatClient || !chatText.trim()) return;
    try {
      await apiRequest(`/clients/${selectedChatClient.client_id}/interactions`, {
        method: 'POST',
        body: JSON.stringify({ channel: chatChannel, content: chatText.trim() }),
      });
      setChatText('');
      const msgs = await apiRequest<InteractionRow[]>(
        `/clients/${selectedChatClient.client_id}/interactions`,
      );
      setInteractions(msgs);
      showToast('success', 'Сообщение отправлено');
    } catch (err) {
      showToast('error', (err as Error).message);
    }
  };

  const handleForceExpireBooking = async (bookingId: string) => {
    try {
      const res = await apiRequest<{ expiredCount: number }>('/bookings/expire-check', {
        method: 'POST',
        body: JSON.stringify({ forceBookingId: bookingId }),
      });
      showToast('info', `Таймер 24ч сработал: аннулировано броней — ${res.expiredCount}`);
      await refreshAll();
    } catch (err) {
      showToast('error', (err as Error).message);
    }
  };

  const handleMarkPushRead = async (id: string) => {
    await apiRequest(`/notifications/pushes/${id}/read`, { method: 'PATCH' });
    await loadPushes();
  };

  const unreadCount = pushes.filter((p) => !p.read).length;
  const unreadClientIds = new Set(
    pushes.filter((p) => !p.read && p.clientId).map((p) => p.clientId as string),
  );
  const allDeals = columns.flatMap((c) => c.items);
  const activeDealsCount = allDeals.filter((d) => d.stage !== 'delivered').length;
  const pipelineAmount = allDeals
    .filter((d) => d.stage !== 'delivered')
    .reduce((sum, d) => sum + Number(d.amount || 0), 0);
  const activeBookingsCount = bookings.filter((b) => b.status === 'active').length;

  const filteredClientsList = clients.filter((c) => {
    if (clientSegment === 'lead' && c.client_type !== 'lead') return false;
    if (clientSegment === 'buyer' && c.client_type !== 'buyer') return false;
    if (clientSegment === 'vip' && c.loyalty_tier !== 'VIP') return false;
    return true;
  });

  const filteredChatClients = clients.filter((c) => {
    const q = chatListSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      c.full_name.toLowerCase().includes(q) ||
      c.phone.toLowerCase().includes(q) ||
      (c.email ?? '').toLowerCase().includes(q)
    );
  });

  const clientNotes = (clientDetails?.interactions ?? []).filter((i) => i.channel === 'note');

  return (
    <div className="space-y-6">
      {/* Шапка CRM */}
      <div className="card-surface p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">CRM-панель менеджера</h1>
          <p className="text-sm text-slate-500 mt-1">
            Воронка сделок (Drag & Drop), база клиентов с VIP/бонусами, омниканальные чаты и бронирования
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5 shrink-0">
          <button onClick={() => setNewClientModalOpen(true)} className="btn-secondary">
            <UserPlus className="w-4 h-4 text-emerald-600" />
            Новый клиент
          </button>
          <button onClick={handleOpenNewDealModal} className="btn-secondary">
            <Plus className="w-4 h-4 text-blue-600" />
            Новая сделка
          </button>
          <button
            onClick={handleSimulateVkLead}
            disabled={simulatingVk}
            className="btn-primary"
          >
            <Sparkles className="w-4 h-4" />
            {simulatingVk ? 'Симуляция...' : 'Симулировать лид из VK'}
          </button>
        </div>
      </div>

      {/* Мини KPI-полоса */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card-surface p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <Briefcase className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-slate-500">Сделок в работе</p>
            <p className="text-xl font-bold text-slate-900 tabular-nums">{activeDealsCount}</p>
          </div>
        </div>

        <div className="card-surface p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-slate-500">Сумма воронки</p>
            <p className="text-lg font-bold text-slate-900 tabular-nums">
              {formatPrice(pipelineAmount)}
            </p>
          </div>
        </div>

        <div className="card-surface p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <CalendarClock className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-slate-500">Активных броней</p>
            <p className="text-xl font-bold text-slate-900 tabular-nums">{activeBookingsCount}</p>
          </div>
        </div>

        <div className="card-surface p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
            <Bell className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-slate-500">Непрочитанных PUSH</p>
            <p className="text-xl font-bold text-slate-900 tabular-nums">{unreadCount}</p>
          </div>
        </div>
      </div>

      {/* Вкладки */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'kanban', label: 'Канбан-доска', count: allDeals.length, icon: Kanban },
          { id: 'clients', label: 'Клиенты', count: clients.length, icon: Users },
          { id: 'chats', label: 'Чаты', count: unreadCount > 0 ? unreadCount : clients.length, icon: MessageSquare },
          { id: 'bookings', label: 'Бронирования', count: bookings.length, icon: CalendarClock },
          { id: 'pushes', label: 'PUSH-оповещения', count: unreadCount, icon: Bell },
        ].map(({ id, label, count, icon: Icon }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              onClick={() => setTab(id as CrmTab)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium border transition-all ${
                active
                  ? 'bg-blue-600 text-white border-blue-600 shadow-sm shadow-blue-600/20'
                  : 'bg-white text-slate-600 border-slate-200 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{label}</span>
              <span
                className={`px-1.5 py-0.2 rounded-md text-xs font-semibold tabular-nums ${
                  active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Вкладка 1: Drag-and-Drop Канбан-доска с поиском над каждым столбиком */}
      {tab === 'kanban' && (
        <div className="overflow-x-auto pb-4">
          <div className="grid grid-cols-6 gap-4 min-w-[1360px]">
            {columns.map((col) => {
              const colIdx = STAGE_ORDER.indexOf(col.stage);
              const searchVal = columnSearches[col.stage] ?? '';
              const filteredItems = col.items.filter((deal) => matchesDealSearch(deal, searchVal));
              const colSum = filteredItems.reduce((sum, item) => sum + Number(item.amount || 0), 0);
              const isDropTarget = dragOverStage === col.stage;
              const topBar = STAGE_TOP_ACCENT[col.stage] ?? 'bg-blue-500';

              return (
                <div
                  key={col.stage}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'move';
                    if (dragOverStage !== col.stage) setDragOverStage(col.stage);
                  }}
                  onDragLeave={() => {
                    if (dragOverStage === col.stage) setDragOverStage(null);
                  }}
                  onDrop={(e) => handleColumnDrop(e, col.stage)}
                  className={`rounded-2xl border overflow-hidden flex flex-col min-h-[520px] transition-all ${
                    isDropTarget
                      ? 'bg-blue-50/70 border-blue-400 ring-2 ring-blue-400/40'
                      : 'bg-slate-100/80 border-slate-200/80'
                  }`}
                >
                  <div className={`h-1.5 w-full ${topBar}`} />
                  <div className="p-3 flex flex-col gap-3 flex-1">
                    <div className="pb-2.5 border-b border-slate-200/80 space-y-2">
                      <div>
                        <div className="flex items-center justify-between gap-1">
                          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                            {col.title}
                          </h2>
                          <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-white text-blue-700 border border-slate-200 tabular-nums shadow-sm">
                            {searchVal.trim()
                              ? `${filteredItems.length}/${col.items.length}`
                              : col.items.length}
                          </span>
                        </div>
                        <p className="text-[11px] font-semibold text-slate-500 tabular-nums mt-0.5">
                          {formatPrice(colSum)}
                        </p>
                      </div>

                      {/* Поиск над столбиком */}
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
                        <input
                          type="text"
                          value={searchVal}
                          onChange={(e) =>
                            setColumnSearches((prev) => ({
                              ...prev,
                              [col.stage]: e.target.value,
                            }))
                          }
                          placeholder="Поиск: авто, ФИО, VIN..."
                          className="w-full bg-white border border-slate-200 rounded-lg pl-7 pr-6 py-1 text-[11px] text-slate-800 placeholder-slate-400 focus:outline-none focus:border-blue-500"
                        />
                        {searchVal && (
                          <button
                            type="button"
                            onClick={() =>
                              setColumnSearches((prev) => ({ ...prev, [col.stage]: '' }))
                            }
                            className="absolute right-1.5 top-1.5 text-slate-400 hover:text-slate-700"
                            title="Очистить"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="space-y-2.5 flex-1">
                      {filteredItems.length === 0 ? (
                        <div className="border border-dashed border-slate-300/80 rounded-xl p-4 text-center text-[11px] text-slate-400">
                          {searchVal.trim() ? 'Ничего не найдено' : 'Перетащите сделку сюда'}
                        </div>
                      ) : (
                        filteredItems.map((deal) => {
                          const canDrag = deal.stage !== 'delivered';
                          const src = SOURCE_BADGE[deal.lead_source] ?? SOURCE_BADGE.site;
                          const isDragging = draggedDealId === deal.deal_id;
                          return (
                            <div
                              key={deal.deal_id}
                              draggable={canDrag}
                              onDragStart={(e) => canDrag && handleDragStart(e, deal.deal_id)}
                              onDragEnd={handleDragEnd}
                              className={`bg-white border border-slate-200 rounded-xl p-3.5 space-y-2.5 shadow-sm hover:shadow-md hover:border-blue-300 transition-all ${
                                canDrag ? 'cursor-grab active:cursor-grabbing' : ''
                              } ${isDragging ? 'opacity-50 scale-[0.98]' : ''}`}
                            >
                              <div className="flex items-start justify-between gap-1.5">
                                <div className="flex items-start gap-1.5 min-w-0">
                                  {canDrag && (
                                    <GripVertical className="w-3.5 h-3.5 text-slate-300 shrink-0 mt-0.5" />
                                  )}
                                  <p className="text-sm font-bold text-slate-900 leading-tight truncate">
                                    {deal.client_name}
                                  </p>
                                </div>
                                <span
                                  className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-md border shrink-0 ${src.cls}`}
                                >
                                  {src.label}
                                </span>
                              </div>

                              <p className="text-xs text-slate-500">{deal.client_phone}</p>

                              <div className="bg-slate-50 border border-slate-200/70 rounded-lg p-2.5 text-xs space-y-0.5">
                                <p className="font-semibold text-slate-800">
                                  {deal.vehicle
                                    ? `${deal.vehicle.brand} ${deal.vehicle.model}`
                                    : 'Автомобиль'}
                                </p>
                                <p className="font-mono text-[10px] text-slate-400">
                                  {deal.vehicle_vin}
                                </p>
                                <p className="font-bold text-blue-600 tabular-nums pt-0.5">
                                  {formatPrice(deal.amount)}
                                </p>
                              </div>

                              {deal.stage !== 'delivered' && (
                                <div className="flex items-center gap-1 pt-0.5 min-w-0">
                                  <button
                                    disabled={colIdx <= 0}
                                    onClick={() =>
                                      requestMoveStage(deal, STAGE_ORDER[colIdx - 1])
                                    }
                                    className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-500 hover:text-slate-900 hover:bg-slate-50 disabled:opacity-30 shrink-0"
                                    title="Назад"
                                  >
                                    <ChevronLeft className="w-3.5 h-3.5" />
                                  </button>
                                  <select
                                    className="bg-slate-50 border border-slate-200 rounded-lg px-1.5 py-1 text-[11px] font-medium text-slate-700 flex-1 min-w-0 w-full focus:outline-none focus:border-blue-500"
                                    value={deal.stage}
                                    onChange={(e) => requestMoveStage(deal, e.target.value)}
                                  >
                                    {columns.map((c) => (
                                      <option key={c.stage} value={c.stage}>
                                        {c.title}
                                      </option>
                                    ))}
                                  </select>
                                  <button
                                    disabled={colIdx >= STAGE_ORDER.length - 1}
                                    onClick={() =>
                                      requestMoveStage(deal, STAGE_ORDER[colIdx + 1])
                                    }
                                    className="p-1.5 rounded-lg bg-blue-50 border border-blue-200 text-blue-600 hover:bg-blue-600 hover:text-white disabled:opacity-30 transition-colors shrink-0"
                                    title="Вперёд"
                                  >
                                    <ChevronRight className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Вкладка 2: Клиенты (отдельный полноценный раздел базы клиентов) */}
      {tab === 'clients' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Список клиентов */}
          <div className="lg:col-span-5 card-surface p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-slate-900">База клиентов</h2>
              <button
                type="button"
                onClick={() => setNewClientModalOpen(true)}
                className="btn-primary py-1.5 px-3 text-xs"
              >
                <UserPlus className="w-3.5 h-3.5" />
                Добавить клиента
              </button>
            </div>

            <div className="space-y-2.5">
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    className="input-field pl-9 py-2 text-xs"
                    placeholder="ФИО, телефон или email..."
                    value={clientSearch}
                    onChange={(e) => setClientSearch(e.target.value)}
                  />
                </div>
                <button onClick={loadClients} className="btn-secondary py-2 px-3 text-xs shrink-0">
                  Найти
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <select
                  className="input-field py-2 text-xs"
                  value={clientSource}
                  onChange={(e) => setClientSource(e.target.value)}
                >
                  <option value="">Все источники</option>
                  <option value="site">Сайт</option>
                  <option value="vk">ВКонтакте</option>
                  <option value="call">Звонок / Салон</option>
                </select>
                <select
                  className="input-field py-2 text-xs"
                  value={clientSegment}
                  onChange={(e) => setClientSegment(e.target.value as typeof clientSegment)}
                >
                  <option value="all">Все статусы</option>
                  <option value="lead">Только лиды</option>
                  <option value="buyer">Покупатели</option>
                  <option value="vip">Только VIP</option>
                </select>
              </div>
            </div>

            <div className="space-y-2.5 max-h-[650px] overflow-y-auto pr-1">
              {filteredClientsList.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-8">
                  По заданным фильтрам клиенты не найдены
                </p>
              ) : (
                filteredClientsList.map((c) => {
                  const src = SOURCE_BADGE[c.lead_source] ?? SOURCE_BADGE.site;
                  const isSelected = selectedProfileClient?.client_id === c.client_id;
                  const isVip = c.loyalty_tier === 'VIP';
                  return (
                    <div
                      key={c.client_id}
                      onClick={() => handleSelectProfileClient(c)}
                      className={`p-3.5 rounded-2xl border cursor-pointer transition-all space-y-2 ${
                        isSelected
                          ? 'bg-blue-50/70 border-blue-300 ring-2 ring-blue-500/10'
                          : 'bg-white border-slate-200 hover:bg-slate-50 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-9 h-9 rounded-xl bg-slate-100 border border-slate-200 text-slate-700 font-bold text-xs flex items-center justify-center shrink-0">
                            {getInitials(c.full_name)}
                          </div>
                          <div className="min-w-0">
                            <p className="font-bold text-sm text-slate-900 truncate">{c.full_name}</p>
                            <p className="text-xs text-slate-500 truncate">{c.phone}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          {isVip && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                              <Crown className="w-3 h-3 text-amber-500" />
                              VIP
                            </span>
                          )}
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                              c.client_type === 'buyer'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-slate-100 text-slate-600 border-slate-200'
                            }`}
                          >
                            {c.client_type === 'buyer' ? 'Покупатель' : 'Лид'}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1 border-t border-slate-100">
                        <div className="flex items-center gap-2">
                          <span
                            className={`font-semibold px-1.5 py-0.5 rounded border text-[10px] ${src.cls}`}
                          >
                            {src.label}
                          </span>
                          {unreadClientIds.has(c.client_id) && (
                            <span className="inline-flex items-center gap-1 font-semibold px-1.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-[10px]">
                              <span className="w-1.5 h-1.5 rounded-full bg-blue-600" />
                              Новое
                            </span>
                          )}
                        </div>
                        <span className="font-semibold text-emerald-700 tabular-nums">
                          Бонусы: {(c.bonus_points ?? 0).toLocaleString('ru-RU')} ₽
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Расширенная карточка клиента */}
          <div className="lg:col-span-7 space-y-5">
            {!selectedProfileClient ? (
              <div className="card-surface p-12 text-center space-y-3">
                <Users className="w-10 h-10 text-slate-300 mx-auto" />
                <p className="text-base font-bold text-slate-900">Выберите клиента из списка</p>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  Здесь можно редактировать контакты, управлять VIP-статусом и бонусными рублями на ТО и доп. оборудование, писать заметки, отправлять сообщения по Email/SMS/телефону и смотреть всю историю заявок.
                </p>
              </div>
            ) : loadingDetails && !clientDetails ? (
              <div className="card-surface h-96 animate-pulse bg-slate-100" />
            ) : (
              clientDetails && (
                <>
                  {/* Шапка карточки и быстрый переход в чат */}
                  <div className="card-surface p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-3.5">
                      <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white font-bold text-base flex items-center justify-center shrink-0">
                        {getInitials(clientDetails.client.full_name)}
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-lg font-bold text-slate-900">
                            {clientDetails.client.full_name}
                          </h3>
                          {clientDetails.client.loyalty_tier === 'VIP' && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200">
                              <Crown className="w-3.5 h-3.5 text-amber-500" />
                              VIP-клиент
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {clientDetails.client.phone}
                          {clientDetails.client.email ? ` • ${clientDetails.client.email}` : ''}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleOpenClientChat(clientDetails.client.client_id)}
                      className="btn-primary shrink-0"
                    >
                      <MessageSquare className="w-4 h-4" />
                      Перейти в чат
                    </button>
                  </div>

                  {/* VIP-статус и бонусные рубли на ТО и допы */}
                  <div className="card-surface p-5 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <Gift className="w-5 h-5 text-emerald-600" />
                        <h4 className="text-sm font-bold text-slate-900">
                          VIP-статус и бонусные рубли на ТО и доп. оборудование
                        </h4>
                      </div>
                      <button
                        type="button"
                        disabled={savingLoyalty}
                        onClick={handleToggleVip}
                        className={
                          clientDetails.client.loyalty_tier === 'VIP'
                            ? 'btn-secondary py-1.5 px-3 text-xs'
                            : 'btn-primary py-1.5 px-3 text-xs'
                        }
                      >
                        <Crown className="w-3.5 h-3.5" />
                        {clientDetails.client.loyalty_tier === 'VIP'
                          ? 'Снять VIP-статус'
                          : 'Выдать VIP-статус'}
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3.5">
                        <p className="text-[11px] font-medium text-emerald-800">
                          Бонусы на ТО и допы
                        </p>
                        <p className="text-xl font-bold text-emerald-700 tabular-nums mt-0.5">
                          {(clientDetails.client.bonus_points ?? 0).toLocaleString('ru-RU')} ₽
                        </p>
                      </div>
                      <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5">
                        <p className="text-[11px] font-medium text-slate-500">
                          Сумма выкупленных авто
                        </p>
                        <p className="text-lg font-bold text-slate-900 tabular-nums mt-0.5">
                          {formatPrice(clientDetails.client.total_spent ?? 0)}
                        </p>
                      </div>
                      <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5">
                        <p className="text-[11px] font-medium text-slate-500">Скидка на сервис</p>
                        <p className="text-lg font-bold text-blue-600 tabular-nums mt-0.5">
                          {clientDetails.client.discount_pct ?? 0}%
                        </p>
                      </div>
                    </div>

                    {/* Прогресс авто-VIP от 3 млн ₽ */}
                    <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3 space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-600">
                          Автоматический VIP при сумме покупок от {formatPrice(VIP_THRESHOLD)}
                        </span>
                        <span className="font-bold text-slate-900 tabular-nums">
                          {Math.min(
                            100,
                            Math.round(
                              ((clientDetails.client.total_spent ?? 0) / VIP_THRESHOLD) * 100,
                            ),
                          )}
                          %
                        </span>
                      </div>
                      <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-amber-500 rounded-full transition-all"
                          style={{
                            width: `${Math.min(
                              100,
                              Math.round(
                                ((clientDetails.client.total_spent ?? 0) / VIP_THRESHOLD) * 100,
                              ),
                            )}%`,
                          }}
                        />
                      </div>
                    </div>

                    <form onSubmit={handleSaveBonusPoints} className="flex flex-wrap gap-2 items-end">
                      <div className="flex-1 min-w-[180px]">
                        <label className="block text-[11px] font-medium text-slate-600 mb-1">
                          Начислить / скорректировать бонусные рубли (₽)
                        </label>
                        <input
                          type="number"
                          min={0}
                          className="input-field py-2 tabular-nums"
                          value={editBonusPoints}
                          onChange={(e) => setEditBonusPoints(e.target.value)}
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={savingLoyalty}
                        className="btn-secondary py-2 px-4 text-xs"
                      >
                        <Save className="w-3.5 h-3.5" />
                        Сохранить бонусы
                      </button>
                    </form>
                  </div>

                  {/* Контактные данные */}
                  <form onSubmit={handleSaveContacts} className="card-surface p-5 space-y-3.5">
                    <h4 className="text-sm font-bold text-slate-900">Контактные данные</h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-medium text-slate-600 mb-1">
                          ФИО *
                        </label>
                        <input
                          type="text"
                          required
                          className="input-field py-2 text-xs"
                          value={editFullName}
                          onChange={(e) => setEditFullName(e.target.value)}
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-slate-600 mb-1">
                          Телефон *
                        </label>
                        <input
                          type="tel"
                          required
                          className="input-field py-2 text-xs"
                          value={editPhone}
                          onChange={(e) => setEditPhone(e.target.value)}
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-slate-600 mb-1">
                          Email
                        </label>
                        <input
                          type="email"
                          placeholder="client@example.com"
                          className="input-field py-2 text-xs"
                          value={editEmail}
                          onChange={(e) => setEditEmail(e.target.value)}
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-slate-600 mb-1">
                          Статус клиента
                        </label>
                        <select
                          className="input-field py-2 text-xs"
                          value={editClientType}
                          onChange={(e) =>
                            setEditClientType(e.target.value as 'lead' | 'buyer')
                          }
                        >
                          <option value="lead">Лид (потенциальный)</option>
                          <option value="buyer">Покупатель</option>
                        </select>
                      </div>
                    </div>
                    <button
                      type="submit"
                      disabled={savingContacts}
                      className="btn-primary py-2 px-4 text-xs"
                    >
                      <Save className="w-3.5 h-3.5" />
                      {savingContacts ? 'Сохранение...' : 'Сохранить контакты'}
                    </button>
                  </form>

                  {/* Отправка сообщения в выбранном сервисе и заметки */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {/* Быстрая отправка через Email / SMS / Телефон / VK */}
                    <form onSubmit={handleSendDirectMessage} className="card-surface p-5 space-y-3">
                      <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                        <Mail className="w-4 h-4 text-blue-600" />
                        Отправить сообщение клиенту
                      </h4>
                      <div>
                        <label className="block text-[11px] font-medium text-slate-600 mb-1">
                          Сервис / канал связи
                        </label>
                        <select
                          className="input-field py-2 text-xs"
                          value={directChannel}
                          onChange={(e) =>
                            setDirectChannel(e.target.value as typeof directChannel)
                          }
                        >
                          <option value="sms">SMS на {clientDetails.client.phone}</option>
                          <option value="email">
                            Email ({clientDetails.client.email || 'почта не указана'})
                          </option>
                          <option value="call">
                            По номеру телефона ({clientDetails.client.phone})
                          </option>
                          <option value="vk">ВКонтакте (VK)</option>
                        </select>
                      </div>
                      <textarea
                        rows={3}
                        required
                        placeholder="Текст сообщения или уведомления клиенту..."
                        className="input-field resize-none text-xs"
                        value={directText}
                        onChange={(e) => setDirectText(e.target.value)}
                      />
                      <button
                        type="submit"
                        disabled={sendingDirect}
                        className="btn-primary w-full py-2 text-xs"
                      >
                        <Send className="w-3.5 h-3.5" />
                        {sendingDirect ? 'Отправка...' : 'Отправить сообщение'}
                      </button>
                    </form>

                    {/* Заметки менеджера */}
                    <div className="card-surface p-5 space-y-3 flex flex-col">
                      <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                        <StickyNote className="w-4 h-4 text-amber-500" />
                        Заметки по клиенту ({clientNotes.length})
                      </h4>
                      <div className="flex-1 max-h-36 overflow-y-auto space-y-2 pr-1">
                        {clientNotes.length === 0 ? (
                          <p className="text-xs text-slate-400">
                            Заметок пока нет. Добавьте детали визита или предпочтения клиента.
                          </p>
                        ) : (
                          clientNotes.map((n) => (
                            <div
                              key={n.interaction_id}
                              className="bg-amber-50/70 border border-amber-200/80 rounded-xl p-2.5 text-xs space-y-1"
                            >
                              <p className="text-slate-800">{n.content}</p>
                              <p className="text-[10px] text-slate-500">
                                {n.manager_login || 'Система'} •{' '}
                                {new Date(n.created_at).toLocaleString('ru-RU')}
                              </p>
                            </div>
                          ))
                        )}
                      </div>
                      <form onSubmit={handleAddNote} className="flex gap-2 pt-1">
                        <input
                          type="text"
                          required
                          placeholder="Добавить заметку..."
                          className="input-field py-2 text-xs"
                          value={noteText}
                          onChange={(e) => setNoteText(e.target.value)}
                        />
                        <button
                          type="submit"
                          disabled={savingNote}
                          className="btn-secondary py-2 px-3 text-xs shrink-0"
                        >
                          Добавить
                        </button>
                      </form>
                    </div>
                  </div>

                  {/* История заявок, сделок и обращений */}
                  <div className="card-surface p-5 space-y-4">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                        <History className="w-4 h-4 text-blue-600" />
                        История обращений, заявок и сделок
                      </h4>
                      <div className="flex gap-1 bg-slate-100 p-1 rounded-xl">
                        {[
                          { id: 'deals', label: `Заявки/Сделки (${clientDetails.deals.length})` },
                          { id: 'bookings', label: `Брони (${clientDetails.bookings.length})` },
                          {
                            id: 'notifications',
                            label: `Уведомления (${clientDetails.notifications.length})`,
                          },
                        ].map((st) => (
                          <button
                            key={st.id}
                            type="button"
                            onClick={() => setHistorySubtab(st.id as ClientHistorySubtab)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all ${
                              historySubtab === st.id
                                ? 'bg-white text-slate-900 shadow-sm'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            {st.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {historySubtab === 'deals' && (
                      <div className="space-y-2">
                        {clientDetails.deals.length === 0 ? (
                          <p className="text-xs text-slate-400">Сделок и заявок пока нет.</p>
                        ) : (
                          clientDetails.deals.map((d) => (
                            <div
                              key={d.deal_id}
                              className="bg-slate-50 border border-slate-200/80 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                            >
                              <div>
                                <p className="font-bold text-slate-900">
                                  {d.vehicle
                                    ? `${d.vehicle.brand} ${d.vehicle.model}`
                                    : d.vehicle_vin}
                                </p>
                                <p className="text-[11px] font-mono text-slate-400">
                                  VIN: {d.vehicle_vin} •{' '}
                                  {new Date(d.created_at).toLocaleDateString('ru-RU')}
                                </p>
                              </div>
                              <div className="text-right">
                                <p className="font-bold text-blue-600 tabular-nums">
                                  {formatPrice(d.amount)}
                                </p>
                                <span className="inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-white border border-slate-200 text-slate-700">
                                  {DEAL_STAGE_LABELS[d.stage] ?? d.stage}
                                </span>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    )}

                    {historySubtab === 'bookings' && (
                      <div className="space-y-2">
                        {clientDetails.bookings.length === 0 ? (
                          <p className="text-xs text-slate-400">Бронирований нет.</p>
                        ) : (
                          clientDetails.bookings.map((b) => {
                            const st = BOOKING_STATUS_MAP[b.status] ?? {
                              label: b.status,
                              cls: 'bg-slate-100 text-slate-600 border-slate-200',
                            };
                            return (
                              <div
                                key={b.booking_id}
                                className="bg-slate-50 border border-slate-200/80 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                              >
                                <div>
                                  <p className="font-bold text-slate-900">
                                    {b.vehicle
                                      ? `${b.vehicle.brand} ${b.vehicle.model}`
                                      : b.vehicle_vin}
                                  </p>
                                  <p className="text-[11px] text-slate-500">
                                    До: {new Date(b.expires_at).toLocaleString('ru-RU')}
                                  </p>
                                </div>
                                <span
                                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${st.cls}`}
                                >
                                  {st.label}
                                </span>
                              </div>
                            );
                          })
                        )}
                      </div>
                    )}

                    {historySubtab === 'notifications' && (
                      <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                        {clientDetails.notifications.length === 0 ? (
                          <p className="text-xs text-slate-400">Отправленных уведомлений нет.</p>
                        ) : (
                          clientDetails.notifications.map((n) => (
                            <div
                              key={n.notification_id}
                              className="bg-slate-50 border border-slate-200/80 rounded-xl p-3 text-xs space-y-1"
                            >
                              <div className="flex justify-between text-slate-500">
                                <span className="uppercase font-bold text-blue-600">
                                  {n.channel}
                                </span>
                                <span>{new Date(n.sent_at).toLocaleString('ru-RU')}</span>
                              </div>
                              <p className="text-slate-800">{n.message}</p>
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                </>
              )
            )}
          </div>
        </div>
      )}

      {/* Вкладка 3: Чаты (отдельный омниканальный мессенджер) */}
      {tab === 'chats' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 card-surface p-4 space-y-3 flex flex-col h-[640px]">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                className="input-field pl-9 py-2 text-xs"
                placeholder="Поиск диалога..."
                value={chatListSearch}
                onChange={(e) => setChatListSearch(e.target.value)}
              />
            </div>

            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {filteredChatClients.map((c) => {
                const isSelected = selectedChatClient?.client_id === c.client_id;
                const hasUnread = unreadClientIds.has(c.client_id);
                const src = SOURCE_BADGE[c.lead_source] ?? SOURCE_BADGE.site;
                return (
                  <button
                    key={c.client_id}
                    type="button"
                    onClick={() => handleSelectChatClient(c)}
                    className={`w-full text-left p-3 rounded-2xl border transition-all flex items-center justify-between gap-2 ${
                      isSelected
                        ? 'bg-blue-50 border-blue-300 ring-2 ring-blue-500/10'
                        : 'bg-white border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-slate-100 border border-slate-200 text-slate-700 text-xs font-bold flex items-center justify-center shrink-0">
                        {getInitials(c.full_name)}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 truncate">{c.full_name}</p>
                        <p className="text-[11px] text-slate-500 truncate">{c.phone}</p>
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${src.cls}`}>
                        {src.label}
                      </span>
                      {hasUnread && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-blue-600 text-white">
                          Новое
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-8 card-surface p-5 flex flex-col h-[640px]">
            <div className="flex items-center justify-between gap-3 pb-3.5 border-b border-slate-100">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                  <MessageSquare className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-slate-900 truncate">
                    {selectedChatClient ? selectedChatClient.full_name : 'Выберите диалог слева'}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {selectedChatClient
                      ? `${selectedChatClient.phone}${selectedChatClient.email ? ` • ${selectedChatClient.email}` : ''}`
                      : 'Омниканальный мессенджер (Чат, VK, SMS, Email, Телефон)'}
                  </p>
                </div>
              </div>

              {selectedChatClient && (
                <button
                  type="button"
                  onClick={() => {
                    setTab('clients');
                    handleSelectProfileClient(selectedChatClient);
                  }}
                  className="btn-secondary py-1.5 px-3 text-xs shrink-0"
                >
                  <Users className="w-3.5 h-3.5" />
                  Карточка клиента
                </button>
              )}
            </div>

            {!selectedChatClient ? (
              <div className="flex-1 flex items-center justify-center text-sm text-slate-400 text-center px-6">
                Выберите клиента в списке слева, чтобы открыть историю переписки (связанные PUSH-уведомления сразу отметятся прочитанными).
              </div>
            ) : (
              <>
                <div className="flex-1 overflow-y-auto py-4 space-y-2.5 flex flex-col">
                  {interactions.length === 0 ? (
                    <p className="text-xs text-slate-400 text-center my-auto">
                      Сообщений пока нет. Напишите клиенту!
                    </p>
                  ) : (
                    interactions.map((m) => {
                      const isManager = Boolean(m.manager_login);
                      const isNote = m.channel === 'note';
                      return (
                        <div
                          key={m.interaction_id}
                          className={`rounded-2xl p-3 text-xs space-y-1 max-w-[85%] shadow-sm ${
                            isNote
                              ? 'bg-amber-50 border border-amber-200 text-amber-950 self-center w-full max-w-md'
                              : isManager
                                ? 'bg-blue-600 text-white self-end ml-auto rounded-tr-sm'
                                : 'bg-slate-50 border border-slate-200 text-slate-800 self-start rounded-tl-sm'
                          }`}
                        >
                          <div
                            className={`flex justify-between gap-4 text-[10px] ${
                              isNote
                                ? 'text-amber-700'
                                : isManager
                                  ? 'text-blue-100'
                                  : 'text-slate-500'
                            }`}
                          >
                            <span className="uppercase font-bold">
                              {CHANNEL_LABELS[m.channel] ?? m.channel}
                            </span>
                            <span>{new Date(m.created_at).toLocaleString('ru-RU')}</span>
                          </div>
                          <p className="text-sm leading-relaxed">{m.content}</p>
                        </div>
                      );
                    })
                  )}
                </div>

                <form
                  onSubmit={handleSendChatMessage}
                  className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row gap-2"
                >
                  <select
                    className="input-field sm:w-36 text-xs py-2"
                    value={chatChannel}
                    onChange={(e) => setChatChannel(e.target.value as typeof chatChannel)}
                  >
                    <option value="chat">Чат ЛК</option>
                    <option value="vk">ВКонтакте</option>
                    <option value="sms">SMS</option>
                    <option value="email">Email</option>
                    <option value="call">По телефону</option>
                    <option value="note">Заметка</option>
                  </select>
                  <input
                    type="text"
                    className="input-field py-2 flex-1"
                    placeholder="Введите сообщение клиенту..."
                    value={chatText}
                    onChange={(e) => setChatText(e.target.value)}
                  />
                  <button type="submit" className="btn-primary py-2 px-4 shrink-0">
                    <Send className="w-4 h-4" />
                    Отправить
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      )}

      {/* Вкладка 4: Бронирования (24ч) */}
      {tab === 'bookings' && (
        <div className="card-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="py-3.5 px-5">Клиент</th>
                  <th className="py-3.5 px-5">Авто / VIN</th>
                  <th className="py-3.5 px-5">Истекает</th>
                  <th className="py-3.5 px-5">Статус</th>
                  <th className="py-3.5 px-5 text-right">Действие</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {bookings.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-sm text-slate-400">
                      Бронирований пока нет
                    </td>
                  </tr>
                ) : (
                  bookings.map((b) => {
                    const st = BOOKING_STATUS_MAP[b.status] ?? {
                      label: b.status,
                      cls: 'bg-slate-100 text-slate-600 border-slate-200',
                    };
                    return (
                      <tr key={b.booking_id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3.5 px-5">
                          <p className="font-semibold text-slate-900">{b.client_name}</p>
                          <p className="text-xs text-slate-500">{b.client_phone}</p>
                        </td>
                        <td className="py-3.5 px-5">
                          <p className="font-medium text-slate-800">
                            {b.vehicle ? `${b.vehicle.brand} ${b.vehicle.model}` : 'Авто'}
                          </p>
                          <p className="text-xs font-mono text-slate-400">{b.vehicle_vin}</p>
                        </td>
                        <td className="py-3.5 px-5 text-xs text-slate-600">
                          {new Date(b.expires_at).toLocaleString('ru-RU')}
                        </td>
                        <td className="py-3.5 px-5">
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold border ${st.cls}`}
                          >
                            {st.label}
                          </span>
                        </td>
                        <td className="py-3.5 px-5 text-right">
                          {b.status === 'active' && (
                            <button
                              onClick={() => handleForceExpireBooking(b.booking_id)}
                              className="btn-secondary py-1.5 px-3 text-xs"
                            >
                              Демо: истечь 24ч
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Вкладка 5: PUSH-оповещения */}
      {tab === 'pushes' && (
        <div className="card-surface p-5 space-y-3">
          {!pushes.length ? (
            <p className="text-sm text-slate-500 text-center py-8">Новых оповещений нет.</p>
          ) : (
            pushes.map((p) => (
              <div
                key={p.id}
                className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-all ${
                  p.read
                    ? 'bg-slate-50/70 border-slate-200/80 opacity-75'
                    : 'bg-blue-50/70 border-blue-200 shadow-sm'
                }`}
              >
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    {!p.read && <span className="w-2 h-2 rounded-full bg-blue-600 shrink-0" />}
                    <p className="text-sm font-bold text-slate-900">{p.title}</p>
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                        p.read
                          ? 'bg-slate-100 text-slate-600 border-slate-200'
                          : 'bg-blue-100 text-blue-700 border-blue-200'
                      }`}
                    >
                      {p.read ? 'Прочитано' : 'Не прочитано'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1">{p.message}</p>
                  <p className="text-[11px] text-slate-400 mt-1.5">
                    {new Date(p.createdAt).toLocaleString('ru-RU')}
                  </p>
                </div>
                {p.clientId ? (
                  <button
                    onClick={() => handleOpenClientChat(p.clientId!)}
                    className="btn-primary py-1.5 px-3.5 text-xs shrink-0"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    Открыть чат
                  </button>
                ) : (
                  !p.read && (
                    <button
                      onClick={() => handleMarkPushRead(p.id)}
                      className="btn-secondary py-1.5 px-3 text-xs shrink-0"
                    >
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      Прочитано
                    </button>
                  )
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* Модальное окно добавления клиента вживую */}
      {newClientModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-3xl max-w-md w-full p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">Добавить клиента (визит в салон)</h2>
              <button
                onClick={() => setNewClientModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateClient} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">ФИО *</label>
                <input
                  type="text"
                  required
                  placeholder="Кузнецов Алексей Викторович"
                  className="input-field"
                  value={newClientName}
                  onChange={(e) => setNewClientName(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Телефон *</label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="tel"
                    required
                    placeholder="+79001112233"
                    className="input-field pl-9"
                    value={newClientPhone}
                    onChange={(e) => setNewClientPhone(e.target.value)}
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Email (необязательно)
                </label>
                <input
                  type="email"
                  placeholder="client@example.com"
                  className="input-field"
                  value={newClientEmail}
                  onChange={(e) => setNewClientEmail(e.target.value)}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Статус</label>
                  <select
                    className="input-field"
                    value={newClientType}
                    onChange={(e) => setNewClientType(e.target.value as 'lead' | 'buyer')}
                  >
                    <option value="lead">Лид</option>
                    <option value="buyer">Покупатель</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Источник</label>
                  <select
                    className="input-field"
                    value={newClientSource}
                    onChange={(e) => setNewClientSource(e.target.value as 'call' | 'site' | 'vk')}
                  >
                    <option value="call">Визит / Звонок</option>
                    <option value="site">Сайт</option>
                    <option value="vk">ВКонтакте</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Первичная заметка менеджера
                </label>
                <textarea
                  rows={2}
                  placeholder="Пришёл в салон, интересуется кроссовером..."
                  className="input-field resize-none"
                  value={newClientNote}
                  onChange={(e) => setNewClientNote(e.target.value)}
                />
              </div>

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setNewClientModalOpen(false)}
                  className="btn-secondary flex-1"
                >
                  Отмена
                </button>
                <button type="submit" disabled={creatingClient} className="btn-primary flex-1">
                  {creatingClient ? 'Сохранение...' : 'Создать клиента'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Модальное окно создания новой сделки */}
      {dealModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-3xl max-w-md w-full p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">Создать новую сделку</h2>
              <button
                onClick={() => setDealModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateDeal} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Клиент *</label>
                <select
                  className="input-field"
                  value={newDealClientId}
                  onChange={(e) => setNewDealClientId(e.target.value)}
                  required
                >
                  <option value="">Выберите клиента...</option>
                  {clients.map((c) => (
                    <option key={c.client_id} value={c.client_id}>
                      {c.full_name} ({c.phone})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Автомобиль (VIN) *
                </label>
                <select
                  className="input-field"
                  value={newDealVin}
                  onChange={(e) => {
                    const vin = e.target.value;
                    setNewDealVin(vin);
                    const found = catalogVehicles.find((v) => v.vin === vin);
                    if (found) setNewDealAmount(String(found.price));
                  }}
                  required
                >
                  <option value="">Выберите авто...</option>
                  {catalogVehicles.map((v) => (
                    <option key={v.vin} value={v.vin}>
                      {v.brand} {v.model} ({v.year}) — {formatPrice(v.price)} [{v.stockStatus}]
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Сумма сделки (₽)
                </label>
                <input
                  type="number"
                  min={0}
                  className="input-field tabular-nums"
                  value={newDealAmount}
                  onChange={(e) => setNewDealAmount(e.target.value)}
                />
              </div>

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setDealModalOpen(false)}
                  className="btn-secondary flex-1"
                >
                  Отмена
                </button>
                <button type="submit" disabled={creatingDeal} className="btn-primary flex-1">
                  {creatingDeal ? 'Создание...' : 'Создать сделку'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Модальное окно подтверждения перемещения сделки в Канбане */}
      {pendingMove && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-3xl max-w-md w-full p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">Подтвердите перемещение сделки</h2>
              <button
                type="button"
                disabled={movingStage}
                onClick={() => setPendingMove(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <p className="text-sm text-slate-600 leading-relaxed">
                Вы точно хотите переместить сделку клиента{' '}
                <span className="font-semibold text-slate-900">
                  «{pendingMove.deal.client_name}»
                </span>{' '}
                на другой этап воронки?
              </p>

              <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-slate-800">
                    {pendingMove.deal.vehicle
                      ? `${pendingMove.deal.vehicle.brand} ${pendingMove.deal.vehicle.model}`
                      : pendingMove.deal.vehicle_vin}
                  </span>
                  <span className="font-bold text-blue-600 tabular-nums">
                    {formatPrice(pendingMove.deal.amount)}
                  </span>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700">
                    {pendingMove.fromTitle}
                  </span>
                  <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
                  <span className="px-2.5 py-1 rounded-lg bg-blue-50 border border-blue-200 text-xs font-semibold text-blue-700">
                    {pendingMove.toTitle}
                  </span>
                </div>
              </div>

              {pendingMove.targetStage === 'delivered' && (
                <div className="flex items-start gap-2.5 bg-amber-50 border border-amber-200 text-amber-900 rounded-2xl p-3.5 text-xs leading-relaxed">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>
                    После переноса в «Выдан / Успешно» автомобиль перейдёт в статус «Продан»,
                    клиенту начислятся бонусы и гарантия. Откатить этот этап будет нельзя.
                  </span>
                </div>
              )}
            </div>

            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                disabled={movingStage}
                onClick={() => setPendingMove(null)}
                className="btn-secondary flex-1"
              >
                Отмена
              </button>
              <button
                type="button"
                disabled={movingStage}
                onClick={confirmMoveStage}
                className="btn-primary flex-1"
              >
                {movingStage ? 'Перемещение...' : 'Да, переместить'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
