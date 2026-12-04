'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  CalendarClock,
  Check,
  CheckSquare,
  Clock,
  ExternalLink,
  Phone,
  PhoneCall,
  ShoppingCart,
  User,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import type { Organization } from '@/types/crm';

interface ClientTask {
  id: string;
  contact_person: string;
  company_name: string | null;
  phone: string | null;
  segment: string | null;
  next_follow_up_at: string;
}

interface LeadTask {
  id: string;
  company_name: string;
  contact_person: string | null;
  phone: string | null;
  status: string;
  notes: string | null;
  next_call_at: string;
}

interface DeadlineOrderTask {
  id: string;
  orderNumber: number;
  deadline: string;
  totalAmount: number;
  statusName: string;
  statusColor: string;
  clientName: string;
  clientPhone: string | null;
}

type TaskFilter = 'all' | 'overdue' | 'today' | 'upcoming';

export default function TasksClient({
  org,
  initialClientTasks,
  initialLeadTasks,
  deadlineOrders,
}: {
  org: Organization;
  initialClientTasks: ClientTask[];
  initialLeadTasks: LeadTask[];
  deadlineOrders: DeadlineOrderTask[];
}) {
  const currency =
    org.currency === 'USD' ? '$' : org.currency === 'EUR' ? '€' : '₴';
  const [filter, setFilter] = useState<TaskFilter>('all');
  const [clientTasks, setClientTasks] = useState(initialClientTasks);
  const [leadTasks, setLeadTasks] = useState(initialLeadTasks);
  const [busyId, setBusyId] = useState<string | null>(null);

  const todayKey = useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }, []);

  function classifyDate(isoOrDate: string): 'overdue' | 'today' | 'upcoming' {
    const datePart = isoOrDate.slice(0, 10);
    if (datePart < todayKey) return 'overdue';
    if (datePart === todayKey) return 'today';
    return 'upcoming';
  }

  const unified = useMemo(() => {
    const list = [
      ...clientTasks.map((c) => ({
        uid: `client-${c.id}`,
        kind: 'client' as const,
        id: c.id,
        title: c.company_name || c.contact_person,
        subtitle: c.segment ? `Клієнт • ${c.segment}` : 'Нагадування по клієнту',
        phone: c.phone,
        dueAt: c.next_follow_up_at,
        bucket: classifyDate(c.next_follow_up_at),
        href: `/w/${org.slug}/clients/${c.id}`,
        badge: 'Клієнт',
        badgeCls: 'bg-indigo-500/12 text-indigo-700 dark:text-indigo-300',
      })),
      ...leadTasks.map((l) => ({
        uid: `lead-${l.id}`,
        kind: 'lead' as const,
        id: l.id,
        title: l.company_name,
        subtitle: l.notes || (l.contact_person ? `Контакт: ${l.contact_person}` : 'Передзвонити по обдзвону'),
        phone: l.phone,
        dueAt: l.next_call_at,
        bucket: classifyDate(l.next_call_at),
        href: `/w/${org.slug}/communications`,
        badge: 'Обдзвін',
        badgeCls: 'bg-violet-500/12 text-violet-700 dark:text-violet-300',
      })),
      ...deadlineOrders.map((o) => ({
        uid: `order-${o.id}`,
        kind: 'order' as const,
        id: o.id,
        title: `Замовлення #${o.orderNumber} • ${o.clientName}`,
        subtitle: `${o.statusName} • ${o.totalAmount.toFixed(0)} ${currency}`,
        phone: o.clientPhone,
        dueAt: o.deadline,
        bucket: classifyDate(o.deadline),
        href: `/w/${org.slug}/orders/${o.id}`,
        badge: 'Дедлайн',
        badgeCls: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
      })),
    ];
    return list.sort((a, b) => a.dueAt.localeCompare(b.dueAt));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clientTasks, leadTasks, deadlineOrders, org.slug, currency, todayKey]);

  const counts = useMemo(() => {
    return {
      all: unified.length,
      overdue: unified.filter((t) => t.bucket === 'overdue').length,
      today: unified.filter((t) => t.bucket === 'today').length,
      upcoming: unified.filter((t) => t.bucket === 'upcoming').length,
    };
  }, [unified]);

  const visibleTasks =
    filter === 'all' ? unified : unified.filter((t) => t.bucket === filter);

  async function handleCompleteTask(kind: 'client' | 'lead', id: string) {
    setBusyId(`${kind}-${id}`);
    const supabase = createClient();
    if (kind === 'client') {
      const { error } = await supabase
        .from('clients')
        .update({ next_follow_up_at: null })
        .eq('id', id);
      if (!error) {
        setClientTasks((prev) => prev.filter((c) => c.id !== id));
      }
    } else {
      const { error } = await supabase
        .from('call_leads')
        .update({ next_call_at: null })
        .eq('id', id);
      if (!error) {
        setLeadTasks((prev) => prev.filter((l) => l.id !== id));
      }
    }
    setBusyId(null);
  }

  async function handleSnoozeOneDay(
    kind: 'client' | 'lead',
    id: string,
    currentIso: string
  ) {
    setBusyId(`${kind}-${id}`);
    const nextDate = new Date(currentIso);
    nextDate.setDate(nextDate.getDate() + 1);
    const nextIso = nextDate.toISOString();
    const supabase = createClient();
    if (kind === 'client') {
      const { error } = await supabase
        .from('clients')
        .update({ next_follow_up_at: nextIso })
        .eq('id', id);
      if (!error) {
        setClientTasks((prev) =>
          prev.map((c) =>
            c.id === id ? { ...c, next_follow_up_at: nextIso } : c
          )
        );
      }
    } else {
      const { error } = await supabase
        .from('call_leads')
        .update({ next_call_at: nextIso })
        .eq('id', id);
      if (!error) {
        setLeadTasks((prev) =>
          prev.map((l) => (l.id === id ? { ...l, next_call_at: nextIso } : l))
        );
      }
    }
    setBusyId(null);
  }

  return (
    <div className="mx-auto w-full min-w-0 max-w-5xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            className="flex h-10 w-10 items-center justify-center rounded-2xl text-white shadow-sm"
            style={{ backgroundColor: org.primary_color }}
          >
            <CheckSquare className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-2xl">
              Задачі та нагадування
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Передзвони клієнтам, заплановані контакти та дедлайни відвантаження
            </p>
          </div>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {(
          [
            ['overdue', 'Прострочено', counts.overdue, 'text-rose-600'],
            ['today', 'На сьогодні', counts.today, 'text-amber-600'],
            ['upcoming', 'Найближчі', counts.upcoming, 'text-indigo-600'],
            ['all', 'Усього активних', counts.all, 'text-slate-900 dark:text-white'],
          ] as Array<[TaskFilter, string, number, string]>
        ).map(([key, label, count, cls]) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            className={`ios-glass rounded-[22px] p-4 text-left transition ${
              filter === key ? 'ring-2 ring-indigo-500/60' : ''
            }`}
          >
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              {label}
            </p>
            <p className={`mt-1 font-mono text-2xl font-black ${cls}`}>
              {count}
            </p>
          </button>
        ))}
      </div>

      {/* Task List */}
      {visibleTasks.length === 0 ? (
        <div className="ios-glass rounded-[26px] p-10 text-center text-sm font-medium text-slate-500 dark:text-slate-400">
          У цьому списку задач поки немає.
        </div>
      ) : (
        <div className="space-y-2.5">
          {visibleTasks.map((t) => (
            <div
              key={t.uid}
              className="ios-glass flex flex-col justify-between gap-3 rounded-[24px] p-4 sm:flex-row sm:items-center"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[10px] font-bold ${t.badgeCls}`}
                  >
                    {t.kind === 'client' ? (
                      <User className="h-3 w-3" />
                    ) : t.kind === 'lead' ? (
                      <PhoneCall className="h-3 w-3" />
                    ) : (
                      <ShoppingCart className="h-3 w-3" />
                    )}
                    {t.badge}
                  </span>

                  <span
                    className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 font-mono text-[10px] font-bold ${
                      t.bucket === 'overdue'
                        ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                        : t.bucket === 'today'
                          ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                          : 'bg-slate-500/10 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {t.bucket === 'overdue' ? (
                      <AlertTriangle className="h-3 w-3" />
                    ) : (
                      <Clock className="h-3 w-3" />
                    )}
                    {t.dueAt.length > 10
                      ? new Date(t.dueAt).toLocaleString('uk-UA', {
                          day: '2-digit',
                          month: '2-digit',
                          hour: '2-digit',
                          minute: '2-digit',
                          timeZone: 'Europe/Kyiv',
                        })
                      : t.dueAt.split('-').reverse().join('.')}
                  </span>
                </div>

                <Link
                  href={t.href}
                  className="block truncate text-sm font-bold text-slate-900 hover:underline dark:text-white"
                >
                  {t.title}
                </Link>
                <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                  {t.subtitle}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {t.phone && (
                  <a
                    href={`tel:${t.phone}`}
                    className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    <Phone className="h-3 w-3" /> Подзвонити
                  </a>
                )}

                {t.kind !== 'order' && (
                  <>
                    <button
                      type="button"
                      disabled={busyId === t.uid}
                      onClick={() => handleSnoozeOneDay(t.kind, t.id, t.dueAt)}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white/80 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-white dark:border-white/10 dark:bg-white/10 dark:text-slate-200"
                      title="Перенести на +1 день"
                    >
                      <CalendarClock className="h-3 w-3" /> +1д
                    </button>
                    <button
                      type="button"
                      disabled={busyId === t.uid}
                      onClick={() => handleCompleteTask(t.kind, t.id)}
                      className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                    >
                      <Check className="h-3 w-3" /> Готово
                    </button>
                  </>
                )}

                <Link
                  href={t.href}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white/80 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-white dark:border-white/10 dark:bg-white/10 dark:text-slate-200"
                >
                  <ExternalLink className="h-3 w-3" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
