'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Plus, Trash2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import type { ClientSegmentRecord } from '@/types/crm';

interface Props {
  orgId: string;
  primaryColor: string;
  segments: ClientSegmentRecord[];
  onSegmentsChange: (next: ClientSegmentRecord[]) => void;
  segmentsMigrationMissing: boolean;
  inputCls: string;
}

export function DictionariesTab({
  orgId,
  primaryColor,
  segments,
  onSegmentsChange,
  segmentsMigrationMissing,
  inputCls,
}: Props) {
  const router = useRouter();
  const [newSegName, setNewSegName] = useState('');
  const [newSegColor, setNewSegColor] = useState('#6366f1');
  const [savingSeg, setSavingSeg] = useState(false);
  const [segError, setSegError] = useState<string | null>(null);

  async function handleAddSegment(e: React.FormEvent) {
    e.preventDefault();
    const clean = newSegName.trim();
    if (!clean) return;
    setSavingSeg(true);
    setSegError(null);
    const supabase = createClient();
    const { data, error } = await supabase
      .from('client_segments')
      .insert({
        org_id: orgId,
        name: clean,
        color: newSegColor,
        position: segments.length,
      })
      .select('*')
      .single();
    if (error) {
      setSegError(error.message);
    } else if (data) {
      onSegmentsChange([...segments, data as ClientSegmentRecord]);
      setNewSegName('');
      router.refresh();
    }
    setSavingSeg(false);
  }

  async function handleSeedStarterSegments() {
    setSavingSeg(true);
    setSegError(null);
    const starter = [
      { name: 'Бізнес', color: '#6366f1' },
      { name: 'Ресторани / HoReCa', color: '#f59e0b' },
      { name: 'Салони краси', color: '#ec4899' },
      { name: 'Медицина', color: '#10b981' },
      { name: 'ІТ-компанії', color: '#0ea5e9' },
      { name: 'ГО / Фонди', color: '#8b5cf6' },
      { name: 'Роздріб', color: '#64748b' },
    ];
    const supabase = createClient();
    const { data, error } = await supabase
      .from('client_segments')
      .upsert(
        starter.map((s, idx) => ({
          org_id: orgId,
          name: s.name,
          color: s.color,
          position: idx,
        })),
        { onConflict: 'org_id,name', ignoreDuplicates: true }
      )
      .select('*');
    if (error) {
      setSegError(error.message);
    } else if (data) {
      const { data: fresh } = await supabase
        .from('client_segments')
        .select('*')
        .eq('org_id', orgId)
        .order('position', { ascending: true })
        .order('name', { ascending: true });
      if (fresh) onSegmentsChange(fresh as ClientSegmentRecord[]);
      router.refresh();
    }
    setSavingSeg(false);
  }

  async function handleRenameSegment(
    seg: ClientSegmentRecord,
    nextName: string,
    nextColor: string
  ) {
    const clean = nextName.trim();
    if (!clean) return;
    setSegError(null);
    const supabase = createClient();
    const { data, error } = await supabase
      .from('client_segments')
      .update({ name: clean, color: nextColor })
      .eq('id', seg.id)
      .select('*')
      .single();
    if (error) {
      setSegError(error.message);
      return;
    }
    if (clean !== seg.name) {
      await supabase
        .from('clients')
        .update({ segment: clean })
        .eq('org_id', orgId)
        .eq('segment', seg.name);
    }
    if (data) {
      onSegmentsChange(
        segments.map((s) => (s.id === seg.id ? (data as ClientSegmentRecord) : s))
      );
      router.refresh();
    }
  }

  async function handleDeleteSegment(seg: ClientSegmentRecord) {
    setSegError(null);
    const supabase = createClient();
    const { error } = await supabase
      .from('client_segments')
      .delete()
      .eq('id', seg.id);
    if (error) {
      setSegError(error.message);
      return;
    }
    onSegmentsChange(segments.filter((s) => s.id !== seg.id));
    router.refresh();
  }

  return (
    <div className="ios-glass space-y-5 rounded-[28px] p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Сегменти / Напрямки клієнтів
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Єдиний довідник аудиторій для клієнтів, звітів та імпорту в обдзвін. Зміна назви автоматично оновлює прив’язаних клієнтів.
          </p>
        </div>
        {segments.length === 0 && !segmentsMigrationMissing && (
          <button
            type="button"
            disabled={savingSeg}
            onClick={handleSeedStarterSegments}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            <Plus className="h-3.5 w-3.5" /> Додати стартовий набір
          </button>
        )}
      </div>

      {segmentsMigrationMissing && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-800">
          Виконайте SQL-міграцію <code>0023_client_segments_catalog.sql</code> у Supabase → SQL Editor, щоб працювали довідники сегментів.
        </div>
      )}

      {segError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700">
          {segError}
        </div>
      )}

      <form onSubmit={handleAddSegment} className="flex flex-wrap items-center gap-2">
        <input
          type="color"
          value={newSegColor}
          onChange={(e) => setNewSegColor(e.target.value)}
          className="h-10 w-12 cursor-pointer rounded-xl border border-slate-200 bg-white p-1 dark:border-white/10 dark:bg-white/5"
          title="Колір сегмента"
        />
        <input
          required
          value={newSegName}
          onChange={(e) => setNewSegName(e.target.value)}
          placeholder="Назва нового напрямку (напр. Автосалони, Спортклуби)..."
          className={`${inputCls} min-w-[220px] flex-1`}
        />
        <button
          type="submit"
          disabled={savingSeg || segmentsMigrationMissing}
          className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold text-white disabled:opacity-60"
          style={{ backgroundColor: primaryColor }}
        >
          {savingSeg ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Plus className="h-3.5 w-3.5" />
          )}
          Додати сегмент
        </button>
      </form>

      <div className="space-y-2">
        {segments.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-400">
            Поки немає жодного сегмента. Додайте свій або натисніть «Додати стартовий набір».
          </p>
        ) : (
          segments.map((seg) => (
            <div
              key={seg.id}
              className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200/80 bg-white/70 px-3.5 py-2.5 dark:border-white/10 dark:bg-white/[0.03]"
            >
              <input
                type="color"
                defaultValue={seg.color}
                onBlur={(e) => {
                  if (e.target.value !== seg.color) {
                    handleRenameSegment(seg, seg.name, e.target.value);
                  }
                }}
                className="h-7 w-9 cursor-pointer rounded-lg border border-slate-200 bg-transparent dark:border-white/10"
              />
              <input
                defaultValue={seg.name}
                onBlur={(e) => {
                  if (e.target.value.trim() && e.target.value.trim() !== seg.name) {
                    handleRenameSegment(seg, e.target.value, seg.color);
                  }
                }}
                className="min-w-[180px] flex-1 bg-transparent text-sm font-semibold text-slate-900 outline-none focus:underline dark:text-white"
              />
              <button
                type="button"
                onClick={() => handleDeleteSegment(seg)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10"
                title="Видалити сегмент"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
