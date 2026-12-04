'use client';

import { Loader2 } from 'lucide-react';

interface PushToCampaignModalProps {
  open: boolean;
  clientLabel: string;
  orgId: string;
  clientId: string;
  campaigns: { id: string; name: string }[];
  pushCampaignId: string;
  onChangeCampaignId: (v: string) => void;
  pushing: boolean;
  onSetPushing: (v: boolean) => void;
  onSetBanner: (msg: string) => void;
  onClose: () => void;
  inputCls: string;
}

export function PushToCampaignModal({
  open,
  clientLabel,
  orgId,
  clientId,
  campaigns,
  pushCampaignId,
  onChangeCampaignId,
  pushing,
  onSetPushing,
  onSetBanner,
  onClose,
  inputCls,
}: PushToCampaignModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-white/10 dark:bg-[#0d1017]">
        <h3 className="text-base font-bold text-slate-900 dark:text-white">
          Додати клієнта в кампанію обдзвону
        </h3>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          {clientLabel} буде додано в чергу обдзвону.
        </p>
        <div className="mt-4">
          <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Кампанія
          </label>
          <select
            value={pushCampaignId}
            onChange={(e) => onChangeCampaignId(e.target.value)}
            className={inputCls}
          >
            {campaigns.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            disabled={pushing}
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:text-slate-300"
          >
            Скасувати
          </button>
          <button
            type="button"
            disabled={pushing || !pushCampaignId}
            onClick={async () => {
              onSetPushing(true);
              try {
                const res = await fetch('/api/communications/leads', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    action: 'import_from_clients',
                    orgId,
                    campaignId: pushCampaignId,
                    clientIds: [clientId],
                  }),
                });
                const data = await res.json();
                if (!res.ok) {
                  onSetBanner(data.error || 'Помилка додавання');
                } else {
                  onSetBanner(
                    data.insertedCount > 0
                      ? 'Клієнта додано в кампанію обдзвону!'
                      : 'Цей клієнт уже є в обраній кампанії.'
                  );
                }
                onClose();
              } finally {
                onSetPushing(false);
              }
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {pushing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Додати
          </button>
        </div>
      </div>
    </div>
  );
}
