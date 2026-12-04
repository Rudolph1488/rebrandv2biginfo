'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Search,
  ShoppingCart,
  Factory,
  PackageCheck,
  CalendarDays,
  Users,
  Package,
  Warehouse,
  Wallet,
  Settings,
  LayoutDashboard,
  Plus,
  X,
  ArrowRight,
  PhoneCall,
  Calculator,
  BarChart3,
  CheckSquare,
} from 'lucide-react';

interface CommandItem {
  label: string;
  href: string;
  hint: string;
  icon: React.ComponentType<{ className?: string }>;
  visible: boolean;
}

export function CommandPalette({
  orgSlug,
  primaryColor,
  isAdmin,
  canOrders,
  canProduction,
  canCommunications = false,
  canClients,
  canProducts,
  canWarehouses,
  canCashflow,
  canSettings,
  isProducer,
}: {
  orgSlug: string;
  primaryColor: string;
  isAdmin: boolean;
  canOrders: boolean;
  canProduction: boolean;
  canCommunications?: boolean;
  canClients: boolean;
  canProducts: boolean;
  canWarehouses: boolean;
  canCashflow: boolean;
  canSettings: boolean;
  isProducer: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((v) => !v);
      } else if (e.key === 'Escape') {
        setOpen(false);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const base = `/w/${orgSlug}`;
  const items: CommandItem[] = [
    {
      label: 'Нове замовлення',
      href: `${base}/orders?new=1`,
      hint: 'Створити замовлення',
      icon: Plus,
      visible: isAdmin || canOrders,
    },
    {
      label: 'Огляд (Командний центр)',
      href: base,
      hint: 'Фінанси та KPI',
      icon: LayoutDashboard,
      visible: !isProducer,
    },
    {
      label: 'Замовлення (Канбан)',
      href: `${base}/orders`,
      hint: 'Воронка замовлень',
      icon: ShoppingCart,
      visible: isAdmin || canOrders,
    },
    {
      label: 'Калькулятор прорахунку',
      href: `${base}/calculator`,
      hint: 'Розрахунок DTF, вишивки та маржі',
      icon: Calculator,
      visible: isAdmin || canOrders,
    },
    {
      label: 'Комунікації / Обдзвони',
      href: `${base}/communications`,
      hint: 'Холодні дзвінки та бази Google Maps',
      icon: PhoneCall,
      visible: isAdmin || canCommunications,
    },
    {
      label: 'Виробництво',
      href: `${base}/production`,
      hint: 'Черга цеху та таймер',
      icon: Factory,
      visible: isAdmin || canProduction || isProducer,
    },
    {
      label: 'Пакування та відправка',
      href: `${base}/packing`,
      hint: 'Комплектація посилок',
      icon: PackageCheck,
      visible: isAdmin || canOrders || canProduction || isProducer,
    },
    {
      label: 'Календар відвантажень',
      href: `${base}/calendar`,
      hint: 'Дедлайни по днях',
      icon: CalendarDays,
      visible: isAdmin || canOrders || canProduction || isProducer,
    },
    {
      label: 'Задачі та нагадування',
      href: `${base}/tasks`,
      hint: 'Передзвони, контакти і дедлайни',
      icon: CheckSquare,
      visible: isAdmin || canOrders || canClients || canCommunications,
    },
    {
      label: 'Клієнти',
      href: `${base}/clients`,
      hint: 'База клієнтів і досьє',
      icon: Users,
      visible: isAdmin || canClients,
    },
    {
      label: 'Номенклатура',
      href: `${base}/products`,
      hint: 'Папки, товари, DTF',
      icon: Package,
      visible: isAdmin || canProducts,
    },
    {
      label: 'Склади',
      href: `${base}/warehouses`,
      hint: 'Залишки та рух',
      icon: Warehouse,
      visible: isAdmin || canWarehouses,
    },
    {
      label: 'Каса та фінанси',
      href: `${base}/cashflow`,
      hint: 'Надходження і витрати',
      icon: Wallet,
      visible: isAdmin || canCashflow,
    },
    {
      label: 'Звіти та аналітика',
      href: `${base}/reports`,
      hint: 'P&L, аудиторії, ABC-аналіз, воронка',
      icon: BarChart3,
      visible: isAdmin || canCashflow || canOrders,
    },
    {
      label: 'Налаштування та Аудит',
      href: `${base}/settings`,
      hint: 'Етапи, команда, журнал',
      icon: Settings,
      visible: isAdmin || canSettings,
    },
  ].filter((i) => i.visible);

  const q = query.toLowerCase().trim();
  const filtered = q
    ? items.filter(
        (i) =>
          i.label.toLowerCase().includes(q) || i.hint.toLowerCase().includes(q)
      )
    : items;

  function go(href: string) {
    setOpen(false);
    setQuery('');
    router.push(href);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex items-center gap-2.5 rounded-xl border border-slate-200/90 bg-slate-100/70 px-3 py-1.5 text-xs text-slate-500 transition hover:border-slate-300 hover:bg-white hover:text-slate-800 dark:border-white/10 dark:bg-white/[0.05] dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
      >
        <Search className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">Швидкий перехід...</span>
        <kbd className="rounded-md border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-500 dark:border-white/15 dark:bg-white/10 dark:text-slate-300">
          Ctrl K
        </kbd>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 p-4 pt-20 backdrop-blur-sm"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-lg overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl dark:border-white/10 dark:bg-[#0e1118]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 border-b border-slate-100 px-4 py-3.5 dark:border-white/10">
              <Search className="h-4 w-4 shrink-0 text-slate-400" />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && filtered[0]) {
                    go(filtered[0].href);
                  }
                }}
                placeholder="Перейти в розділ або дію..."
                className="w-full bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400 dark:text-white"
              />
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-80 space-y-1 overflow-y-auto p-2">
              {filtered.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-400">
                  Нічого не знайдено.
                </p>
              ) : (
                filtered.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.href}
                      type="button"
                      onClick={() => go(item.href)}
                      className="group flex w-full items-center justify-between rounded-2xl px-3 py-2.5 text-left transition hover:bg-slate-100/80 dark:hover:bg-white/[0.06]"
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className="flex h-8 w-8 items-center justify-center rounded-xl text-white shadow-xs"
                          style={{ backgroundColor: primaryColor }}
                        >
                          <Icon className="h-4 w-4" />
                        </span>
                        <div>
                          <p className="text-xs font-bold text-slate-900 dark:text-white">
                            {item.label}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            {item.hint}
                          </p>
                        </div>
                      </div>
                      <ArrowRight className="h-3.5 w-3.5 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-slate-700 dark:text-slate-600 dark:group-hover:text-white" />
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
