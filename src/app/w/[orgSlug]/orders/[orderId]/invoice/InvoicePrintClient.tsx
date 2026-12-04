'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Check, Copy, Printer, Settings } from 'lucide-react';
import type { Organization } from '@/types/crm';

interface InvoiceItem {
  id: string;
  name: string;
  qty: number;
  unit_price: number;
  attributes: Record<string, string> | null;
}

interface Props {
  org: Organization;
  order: {
    id: string;
    order_number: number;
    total_amount: number;
    delivery_city: string | null;
    notes: string | null;
    created_at: string;
    client: {
      contact_person: string;
      company_name: string | null;
      phone: string | null;
      email: string | null;
    } | null;
  };
  items: InvoiceItem[];
  paidAmount: number;
}

export default function InvoicePrintClient({
  org,
  order,
  items,
  paidAmount,
}: Props) {
  const [copied, setCopied] = useState(false);
  const currency =
    org.currency === 'USD' ? '$' : org.currency === 'EUR' ? '€' : '₴';
  const req = org.invoice_settings || {};
  const hasRequisites = Boolean(req.fop_name || req.edrpou || req.iban);
  const remaining = Math.max(0, order.total_amount - paidAmount);
  const issueDate = new Date(order.created_at).toLocaleDateString('uk-UA', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'Europe/Kyiv',
  });

  async function handleCopyRequisites() {
    const lines = [
      `Рахунок №${order.order_number} від ${issueDate}`,
      `Сума до сплати: ${order.total_amount.toFixed(2)} ${currency}`,
      req.fop_name ? `Отримувач: ${req.fop_name}` : '',
      req.edrpou ? `ЄДРПОУ / ІПН: ${req.edrpou}` : '',
      req.iban ? `IBAN: ${req.iban}` : '',
      req.bank_name ? `Банк: ${req.bank_name}` : '',
      `Призначення платежу: Оплата за замовлення №${order.order_number}`,
    ].filter(Boolean);

    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  }

  return (
    <div className="mx-auto w-full max-w-4xl space-y-4">
      {/* Top Toolbar (hidden when printing) */}
      <div className="no-print flex flex-wrap items-center justify-between gap-2">
        <Link
          href={`/w/${org.slug}/orders/${order.id}`}
          className="ios-glass inline-flex items-center gap-1.5 rounded-2xl px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-white dark:text-slate-200"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Назад до замовлення #{order.order_number}
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          {!hasRequisites && (
            <Link
              href={`/w/${org.slug}/settings`}
              className="inline-flex items-center gap-1.5 rounded-2xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-bold text-amber-800 hover:bg-amber-100"
            >
              <Settings className="h-3.5 w-3.5" />
              Заповнити ФОП / IBAN у Налаштуваннях
            </Link>
          )}

          <button
            type="button"
            onClick={handleCopyRequisites}
            className="ios-glass inline-flex items-center gap-1.5 rounded-2xl px-4 py-2 text-xs font-bold text-slate-700 hover:bg-white dark:text-slate-200"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-500" />
                Скопійовано!
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Скопіювати реквізити
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-2xl px-4 py-2 text-xs font-bold text-white shadow-md hover:brightness-110"
            style={{ backgroundColor: org.primary_color }}
          >
            <Printer className="h-3.5 w-3.5" />
            Друкувати / Зберегти PDF
          </button>
        </div>
      </div>

      {/* Printable A4 Letterhead Sheet */}
      <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white text-slate-900 shadow-xl print:rounded-none print:border-0 print:shadow-none">
        {/* Top brand accent bar */}
        <div
          className="h-2.5 w-full"
          style={{ backgroundColor: org.primary_color }}
        />

        <div className="space-y-6 p-6 sm:p-10 print:p-6">
          {/* Header: Brand + Invoice Number */}
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-6">
            <div className="flex items-center gap-4">
              {org.logo_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={org.logo_url}
                  alt={org.name}
                  className="h-14 w-14 rounded-2xl object-cover"
                />
              ) : (
                <div
                  className="flex h-14 w-14 items-center justify-center rounded-2xl text-xl font-black text-white"
                  style={{ backgroundColor: org.primary_color }}
                >
                  {org.name.slice(0, 1).toUpperCase()}
                </div>
              )}
              <div>
                <h2 className="text-xl font-black tracking-tight text-slate-900">
                  {org.name}
                </h2>
                {req.address && (
                  <p className="text-xs text-slate-500">{req.address}</p>
                )}
                {req.phone && (
                  <p className="text-xs text-slate-500">Тел.: {req.phone}</p>
                )}
              </div>
            </div>

            <div className="text-left sm:text-right">
              <p
                className="text-xs font-extrabold uppercase tracking-widest"
                style={{ color: org.primary_color }}
              >
                Рахунок на оплату
              </p>
              <h1 className="mt-1 text-2xl font-black tracking-tight text-slate-900">
                № {order.order_number}
              </h1>
              <p className="mt-0.5 text-xs font-medium text-slate-500">
                від {issueDate} р.
              </p>
            </div>
          </div>

          {/* Supplier & Payer Requisites */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 text-xs">
              <p className="mb-2 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                Постачальник (Отримувач)
              </p>
              <p className="text-sm font-bold text-slate-900">
                {req.fop_name || org.name}
              </p>
              <div className="mt-2 space-y-1 text-slate-700">
                {req.edrpou && (
                  <p>
                    <span className="text-slate-500">ЄДРПОУ / ІПН: </span>
                    <span className="font-mono font-semibold">{req.edrpou}</span>
                  </p>
                )}
                {req.iban && (
                  <p className="break-all">
                    <span className="text-slate-500">IBAN: </span>
                    <span className="font-mono font-semibold">{req.iban}</span>
                  </p>
                )}
                {req.bank_name && (
                  <p>
                    <span className="text-slate-500">Банк: </span>
                    {req.bank_name}
                  </p>
                )}
                {!req.fop_name && !req.edrpou && !req.iban && (
                  <p className="text-amber-700">
                    Реквізити ФОП/IBAN не заповнені в Налаштуваннях компанії.
                  </p>
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 text-xs">
              <p className="mb-2 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                Платник (Замовник)
              </p>
              <p className="text-sm font-bold text-slate-900">
                {order.client?.company_name ||
                  order.client?.contact_person ||
                  'Кінцевий споживач'}
              </p>
              <div className="mt-2 space-y-1 text-slate-700">
                {order.client?.company_name && order.client?.contact_person && (
                  <p>
                    <span className="text-slate-500">Контакт: </span>
                    {order.client.contact_person}
                  </p>
                )}
                {order.client?.phone && (
                  <p>
                    <span className="text-slate-500">Телефон: </span>
                    <span className="font-mono">{order.client.phone}</span>
                  </p>
                )}
                {order.client?.email && (
                  <p>
                    <span className="text-slate-500">Email: </span>
                    {order.client.email}
                  </p>
                )}
                {order.delivery_city && (
                  <p>
                    <span className="text-slate-500">Місто: </span>
                    {order.delivery_city}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Items Table */}
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-y-2 border-slate-200 bg-slate-50 text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                  <th className="px-3 py-2.5">№</th>
                  <th className="px-3 py-2.5">Найменування товару / послуги</th>
                  <th className="px-3 py-2.5 text-right">К-сть</th>
                  <th className="px-3 py-2.5 text-right">Ціна ({currency})</th>
                  <th className="px-3 py-2.5 text-right">Сума ({currency})</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {items.map((item, idx) => {
                  const lineTotal = item.qty * item.unit_price;
                  const attrText = item.attributes
                    ? Object.entries(item.attributes)
                        .filter(([, v]) => Boolean(v))
                        .map(([k, v]) => `${k}: ${v}`)
                        .join(' • ')
                    : '';
                  return (
                    <tr key={item.id}>
                      <td className="px-3 py-3 font-mono text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="px-3 py-3">
                        <p className="font-bold text-slate-900">{item.name}</p>
                        {attrText && (
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            {attrText}
                          </p>
                        )}
                      </td>
                      <td className="px-3 py-3 text-right font-mono">
                        {item.qty}
                      </td>
                      <td className="px-3 py-3 text-right font-mono">
                        {item.unit_price.toFixed(2)}
                      </td>
                      <td className="px-3 py-3 text-right font-mono font-bold text-slate-900">
                        {lineTotal.toFixed(2)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Totals & Payment Purpose */}
          <div className="flex flex-col justify-between gap-4 border-t border-slate-200 pt-5 sm:flex-row sm:items-end">
            <div className="space-y-1.5 text-xs text-slate-600">
              <p>
                <span className="font-semibold text-slate-800">
                  Призначення платежу:{' '}
                </span>
                Оплата за замовлення №{order.order_number} від {issueDate} р.
              </p>
              {req.tax_note && (
                <p className="text-[11px] text-slate-500">{req.tax_note}</p>
              )}
              {order.notes && (
                <p className="text-[11px] text-slate-500">
                  Коментар: {order.notes}
                </p>
              )}
            </div>

            <div className="min-w-[230px] space-y-1.5 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Загальна сума:</span>
                <span className="font-mono text-base font-black text-slate-900">
                  {order.total_amount.toFixed(2)} {currency}
                </span>
              </div>
              {paidAmount > 0 && (
                <>
                  <div className="flex items-center justify-between text-emerald-700">
                    <span>Вже сплачено:</span>
                    <span className="font-mono font-bold">
                      {paidAmount.toFixed(2)} {currency}
                    </span>
                  </div>
                  <div className="flex items-center justify-between border-t border-slate-200 pt-1.5 font-bold text-slate-900">
                    <span>До сплати:</span>
                    <span className="font-mono text-sm">
                      {remaining.toFixed(2)} {currency}
                    </span>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Signature footer */}
          <div className="flex items-center justify-between border-t border-dashed border-slate-200 pt-6 text-[11px] text-slate-400">
            <span>Виписано в системі {org.name}</span>
            <span>Рахунок дійсний протягом 3 банківських днів</span>
          </div>
        </div>
      </div>
    </div>
  );
}
