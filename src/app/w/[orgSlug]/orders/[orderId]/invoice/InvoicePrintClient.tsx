'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  Loader2,
  Printer,
  Settings,
} from 'lucide-react';
import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';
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
      edrpou?: string | null;
      phone: string | null;
      email: string | null;
    } | null;
  };
  items: InvoiceItem[];
  paidAmount: number;
  initialAction?: 'download' | 'print';
}

function amountToUkrainianWords(amount: number): string {
  const onesM = [
    '',
    'одна',
    'дві',
    'три',
    'чотири',
    "п'ять",
    'шість',
    'сім',
    'вісім',
    "дев'ять",
  ];
  const onesMasc = [
    '',
    'один',
    'два',
    'три',
    'чотири',
    "п'ять",
    'шість',
    'сім',
    'вісім',
    "дев'ять",
  ];
  const teens = [
    'десять',
    'одинадцять',
    'дванадцять',
    'тринадцять',
    'чотирнадцять',
    "п'ятнадцять",
    'шістнадцять',
    'сімнадцять',
    'вісімнадцять',
    "дев'ятнадцять",
  ];
  const tens = [
    '',
    '',
    'двадцять',
    'тридцять',
    'сорок',
    "п'ятдесят",
    'шістдесят',
    'сімдесят',
    'вісімдесят',
    "дев'яносто",
  ];
  const hundreds = [
    '',
    'сто',
    'двісті',
    'триста',
    'чотириста',
    "п'ятсот",
    'шістсот',
    'сімсот',
    'вісімсот',
    "дев'ятсот",
  ];

  function plural(n: number, f1: string, f2: string, f5: string) {
    const mod100 = n % 100;
    const mod10 = n % 10;
    if (mod100 >= 11 && mod100 <= 19) return f5;
    if (mod10 === 1) return f1;
    if (mod10 >= 2 && mod10 <= 4) return f2;
    return f5;
  }

  function triadToWords(n: number, feminine: boolean): string {
    const h = Math.floor(n / 100);
    const t = Math.floor((n % 100) / 10);
    const u = n % 10;
    const parts: string[] = [];
    if (h > 0) parts.push(hundreds[h]);
    if (t === 1) {
      parts.push(teens[u]);
    } else {
      if (t > 1) parts.push(tens[t]);
      if (u > 0) parts.push((feminine ? onesM : onesMasc)[u]);
    }
    return parts.join(' ');
  }

  const totalKop = Math.round(Math.max(0, amount) * 100);
  const hryvnias = Math.floor(totalKop / 100);
  const kop = totalKop % 100;

  let words = '';
  if (hryvnias === 0) {
    words = 'нуль';
  } else {
    const millions = Math.floor(hryvnias / 1_000_000);
    const thousands = Math.floor((hryvnias % 1_000_000) / 1000);
    const rest = hryvnias % 1000;
    const parts: string[] = [];
    if (millions > 0) {
      parts.push(
        `${triadToWords(millions, false)} ${plural(millions, 'мільйон', 'мільйони', 'мільйонів')}`
      );
    }
    if (thousands > 0) {
      parts.push(
        `${triadToWords(thousands, true)} ${plural(thousands, 'тисяча', 'тисячі', 'тисяч')}`
      );
    }
    if (rest > 0) {
      parts.push(triadToWords(rest, true));
    }
    words = parts.join(' ');
  }

  const uahWord = plural(hryvnias, 'гривня', 'гривні', 'гривень');
  const kopStr = String(kop).padStart(2, '0');
  const kopWord = plural(kop, 'копійка', 'копійки', 'копійок');
  const full = `${words} ${uahWord} ${kopStr} ${kopWord}`;
  return full.charAt(0).toUpperCase() + full.slice(1);
}

function getShortFopName(fopName: string | undefined): string {
  if (!fopName) return '';
  const cleaned = fopName
    .replace(/^(ФОП|ФІЗИЧНА ОСОБА[\s-]+ПІДПРИЄМЕЦЬ|ТОВ)\s+/i, '')
    .trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length >= 3) {
    return `${parts[0]} ${parts[1][0]}.${parts[2][0]}.`;
  }
  if (parts.length === 2) {
    return `${parts[0]} ${parts[1][0]}.`;
  }
  return cleaned;
}

const A4_WIDTH_PX = 794;
const A4_HEIGHT_PX = 1120;

interface InvoiceSheetProps {
  org: Organization;
  order: Props['order'];
  items: InvoiceItem[];
  paidAmount: number;
  remaining: number;
  issueDateLong: string;
  currencyWord: string;
  amountWords: string;
  shortSigner: string;
  hasRequisites: boolean;
  rootRef?: React.Ref<HTMLDivElement>;
}

/**
 * Fixed-size A4 invoice sheet (794x1120 px ≈ 210x297 mm @ 96dpi).
 * Intentionally uses NO responsive breakpoints so the layout is identical
 * on phone, desktop, PDF export and print.
 */
function InvoiceSheet({
  org,
  order,
  items,
  paidAmount,
  remaining,
  issueDateLong,
  currencyWord,
  amountWords,
  shortSigner,
  hasRequisites,
  rootRef,
}: InvoiceSheetProps) {
  const req = org.invoice_settings || {};

  return (
    <div
      ref={rootRef}
      className="invoice-sheet bg-white text-slate-900"
      style={{
        width: A4_WIDTH_PX,
        minHeight: A4_HEIGHT_PX,
        padding: '48px 56px',
        boxSizing: 'border-box',
      }}
    >
      {/* Title */}
      <div className="border-b-2 border-slate-900 pb-4 text-center">
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-950">
          Рахунок-фактура № {order.order_number}
        </h1>
        <p className="mt-1 text-sm text-slate-700">від {issueDateLong}</p>
      </div>

      {/* Supplier & Payer */}
      <div className="mt-5 space-y-4 border-b border-slate-200 pb-5 text-sm">
        <div className="grid gap-4" style={{ gridTemplateColumns: '150px 1fr' }}>
          <div className="font-bold text-slate-900">Постачальник:</div>
          <div className="space-y-0.5 text-slate-900">
            <p className="font-bold uppercase">{req.fop_name || org.name}</p>
            {req.edrpou && <p>Код отримувача: {req.edrpou}</p>}
            {req.iban && <p className="break-all">Рахунок IBAN: {req.iban}</p>}
            {req.bank_name && <p>Назва банку: {req.bank_name}</p>}
            {req.address && <p>Адреса: {req.address}</p>}
            {req.phone && <p>Тел.: {req.phone}</p>}
            {!hasRequisites && (
              <p className="invoice-no-export text-xs text-amber-700 print:hidden">
                Заповніть ФОП, ЄДРПОУ, IBAN та банк у Налаштуваннях компанії.
              </p>
            )}
          </div>
        </div>

        <div className="grid gap-4" style={{ gridTemplateColumns: '150px 1fr' }}>
          <div className="font-bold text-slate-900">Платник:</div>
          <div className="space-y-0.5 text-slate-900">
            <p className="font-bold">
              {order.client?.company_name ||
                order.client?.contact_person ||
                'Кінцевий споживач'}
              {order.client?.edrpou ? ` (${order.client.edrpou})` : ''}
            </p>
            {order.client?.company_name &&
              order.client?.contact_person &&
              order.client.contact_person !== order.client.company_name && (
                <p>{order.client.contact_person}</p>
              )}
            {order.client?.phone && <p>Тел.: {order.client.phone}</p>}
          </div>
        </div>
      </div>

      {/* Items Table */}
      <div className="mt-5">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="bg-slate-100 text-slate-900">
              <th className="border border-slate-300 px-3 py-2 text-center font-bold">
                №
              </th>
              <th className="border border-slate-300 px-3 py-2 font-bold">
                Назва товару/послуги
              </th>
              <th className="border border-slate-300 px-3 py-2 text-center font-bold">
                К-сть
              </th>
              <th className="border border-slate-300 px-3 py-2 text-right font-bold">
                Ціна
              </th>
              <th className="border border-slate-300 px-3 py-2 text-right font-bold">
                Сума
              </th>
            </tr>
          </thead>
          <tbody>
            {items.map((item, idx) => {
              const lineTotal = item.qty * item.unit_price;
              const attrText = item.attributes
                ? Object.entries(item.attributes)
                    .filter(([, v]) => Boolean(v))
                    .map(([, v]) => v)
                    .join(', ')
                : '';
              return (
                <tr key={item.id}>
                  <td className="border border-slate-300 px-3 py-2 text-center">
                    {idx + 1}
                  </td>
                  <td className="border border-slate-300 px-3 py-2">
                    {item.name}
                    {attrText ? `, ${attrText}` : ''}
                  </td>
                  <td className="border border-slate-300 px-3 py-2 text-center">
                    {item.qty}
                  </td>
                  <td className="border border-slate-300 px-3 py-2 text-right font-mono">
                    {item.unit_price.toFixed(2)}
                  </td>
                  <td className="border border-slate-300 px-3 py-2 text-right font-mono">
                    {lineTotal.toFixed(2)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Totals */}
      <div className="mt-4 border-b-2 border-slate-900 pb-4 text-right text-sm">
        <p className="font-extrabold text-slate-950">
          Всього до сплати: {order.total_amount.toFixed(2)} {currencyWord}
        </p>
        <p className="mt-0.5 font-bold text-slate-900">
          В тому числі ПДВ: 0.00 {currencyWord}
        </p>
        {paidAmount > 0 && (
          <p className="mt-1 text-xs font-semibold text-slate-700">
            Сплачено: {paidAmount.toFixed(2)} {currencyWord} • Залишок до сплати:{' '}
            {remaining.toFixed(2)} {currencyWord}
          </p>
        )}
      </div>

      {/* Summary in words */}
      <div className="mt-4 space-y-1 text-sm">
        <p className="font-bold text-slate-900">
          Всього позицій {items.length}, на суму {order.total_amount.toFixed(2)}{' '}
          {currencyWord}.
        </p>
        {amountWords && <p className="font-bold text-slate-900">{amountWords}</p>}
        {req.tax_note && (
          <p className="pt-1 text-xs text-slate-600">{req.tax_note}</p>
        )}
      </div>

      {/* Signatures */}
      <div className="mt-10 flex items-center justify-between gap-6 text-sm">
        <p>
          Відпустив ________________________
          {shortSigner ? ` (${shortSigner})` : ''}
        </p>
        <p>Отримав ________________________</p>
      </div>
    </div>
  );
}

export default function InvoicePrintClient({
  org,
  order,
  items,
  paidAmount,
  initialAction,
}: Props) {
  const [copied, setCopied] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const exportRef = useRef<HTMLDivElement | null>(null);
  const previewWrapRef = useRef<HTMLDivElement | null>(null);
  const previewInnerRef = useRef<HTMLDivElement | null>(null);
  const [previewScale, setPreviewScale] = useState(1);
  const [previewHeight, setPreviewHeight] = useState(0);
  const autoRanRef = useRef(false);
  const currencyWord =
    org.currency === 'USD' ? 'USD' : org.currency === 'EUR' ? 'EUR' : 'грн';
  const req = org.invoice_settings || {};
  const hasRequisites = Boolean(req.fop_name || req.edrpou || req.iban);
  const remaining = Math.max(0, order.total_amount - paidAmount);
  const issueDateLong = new Date(order.created_at).toLocaleDateString('uk-UA', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Europe/Kyiv',
  });
  const shortSigner = getShortFopName(req.fop_name);
  const amountWords =
    org.currency === 'UAH' || !org.currency
      ? amountToUkrainianWords(order.total_amount)
      : '';

  const sheetProps = {
    org,
    order,
    items,
    paidAmount,
    remaining,
    issueDateLong,
    currencyWord,
    amountWords,
    shortSigner,
    hasRequisites,
  };

  useEffect(() => {
    const wrap = previewWrapRef.current;
    const inner = previewInnerRef.current;
    if (!wrap || !inner) return;
    const update = () => {
      setPreviewScale(Math.min(1, wrap.clientWidth / A4_WIDTH_PX));
      setPreviewHeight(inner.offsetHeight);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(wrap);
    ro.observe(inner);
    return () => ro.disconnect();
  }, []);

  const handleDownloadPdf = useCallback(async () => {
    const node = exportRef.current;
    if (!node || downloadingPdf) return;
    setDownloadingPdf(true);
    try {
      if (document.fonts?.ready) await document.fonts.ready;

      const dataUrl = await toPng(node, {
        pixelRatio: 2,
        backgroundColor: '#ffffff',
        width: A4_WIDTH_PX,
        height: node.offsetHeight,
        cacheBust: true,
      });

      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
        compress: true,
      });
      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();
      const imgProps = pdf.getImageProperties(dataUrl);
      const imgH = (imgProps.height * pageW) / imgProps.width;

      // Full-bleed A4 page; long invoices continue on following pages
      let offsetY = 0;
      let remainingH = imgH;
      pdf.addImage(dataUrl, 'PNG', 0, offsetY, pageW, imgH);
      remainingH -= pageH;
      while (remainingH > 1) {
        offsetY -= pageH;
        pdf.addPage();
        pdf.addImage(dataUrl, 'PNG', 0, offsetY, pageW, imgH);
        remainingH -= pageH;
      }

      pdf.save(`rahunok-${order.order_number}.pdf`);
    } finally {
      setDownloadingPdf(false);
    }
  }, [downloadingPdf, order.order_number]);

  useEffect(() => {
    if (autoRanRef.current || !initialAction) return;
    autoRanRef.current = true;
    const timer = setTimeout(() => {
      if (initialAction === 'download') {
        handleDownloadPdf();
      } else if (initialAction === 'print') {
        window.print();
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [initialAction, handleDownloadPdf]);

  async function handleCopyRequisites() {
    const lines = [
      `Рахунок-фактура № ${order.order_number} від ${issueDateLong}`,
      `Всього до сплати: ${order.total_amount.toFixed(2)} ${currencyWord}`,
      req.fop_name ? `Постачальник: ${req.fop_name}` : '',
      req.edrpou ? `Код отримувача: ${req.edrpou}` : '',
      req.iban ? `Рахунок IBAN: ${req.iban}` : '',
      req.bank_name ? `Назва банку: ${req.bank_name}` : '',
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
      <div className="no-print flex flex-wrap items-center justify-between gap-2 print:hidden">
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
            disabled={downloadingPdf}
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-1.5 rounded-2xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-md hover:bg-emerald-700 disabled:opacity-60"
          >
            {downloadingPdf ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Download className="h-3.5 w-3.5" />
            )}
            Завантажити PDF
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-2xl px-4 py-2 text-xs font-bold text-white shadow-md hover:brightness-110"
            style={{ backgroundColor: org.primary_color }}
          >
            <Printer className="h-3.5 w-3.5" />
            Друкувати
          </button>
        </div>
      </div>

      {/* Visible A4 preview (fixed A4 layout, scaled down to fit the screen) */}
      <div
        ref={previewWrapRef}
        className="invoice-preview-wrap w-full overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl print:rounded-none print:border-0 print:shadow-none"
        style={{
          height: previewHeight ? previewHeight * previewScale : undefined,
        }}
      >
        <div
          ref={previewInnerRef}
          className="invoice-scale"
          style={{
            width: A4_WIDTH_PX,
            transform: `scale(${previewScale})`,
            transformOrigin: 'top left',
          }}
        >
          <InvoiceSheet {...sheetProps} />
        </div>
      </div>

      {/* Off-screen fixed-size A4 copy used ONLY for PDF export (same on every device) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed top-0 print:hidden"
        style={{ left: -10000, width: A4_WIDTH_PX }}
      >
        <InvoiceSheet {...sheetProps} rootRef={exportRef} />
      </div>
    </div>
  );
}
