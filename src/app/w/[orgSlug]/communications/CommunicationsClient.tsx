'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { formatE164Phone, normalizePhoneDigits } from '@/lib/phone';
import type { Organization } from '@/types/crm';
import {
  Phone,
  PhoneCall,
  Plus,
  Search,
  MapPin,
  Globe,
  Star,
  Copy,
  Check,
  Send,
  MessageCircle,
  Upload,
  Users,
  Building2,
  Sparkles,
  Clock,
  CheckCircle2,
  XCircle,
  PhoneMissed,
  ArrowRight,
  BarChart3,
  List,
  Target,
  X,
  Loader2,
  ExternalLink,
  FileText,
  Trash2,
} from 'lucide-react';

export interface CallCampaignRow {
  id: string;
  org_id: string;
  name: string;
  category?: string | null;
  script: string | null;
  kp_template: string | null;
  source_type: string;
  deadline?: string | null;
  assigned_user_ids?: string[];
  created_at: string;
}

export type LeadStatus =
  | 'new'
  | 'no_answer'
  | 'callback'
  | 'interested'
  | 'rejected'
  | 'converted';

export interface CallLeadRow {
  id: string;
  org_id: string;
  campaign_id: string;
  category?: string | null;
  company_name: string;
  contact_person: string | null;
  phone: string | null;
  phone_normalized: string | null;
  address: string | null;
  city: string | null;
  website: string | null;
  google_place_id: string | null;
  rating: number | null;
  reviews_count: number | null;
  status: LeadStatus;
  rejection_reason: string | null;
  notes: string | null;
  assigned_to: string | null;
  next_call_at: string | null;
  last_called_at: string | null;
  last_called_by: string | null;
  attempts_count: number;
  converted_client_id: string | null;
  created_at: string;
}

export interface TeamMemberOption {
  userId: string;
  name: string;
  role: string;
  canCommunications: boolean;
}

const STATUS_META: Record<
  LeadStatus,
  { label: string; badgeCls: string }
> = {
  new: {
    label: 'Новий',
    badgeCls: 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
  },
  no_answer: {
    label: 'Недодзвон',
    badgeCls: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
  },
  callback: {
    label: 'Передзвонити',
    badgeCls: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300',
  },
  interested: {
    label: 'Цікавить / КП',
    badgeCls: 'bg-teal-500/15 text-teal-700 dark:text-teal-300',
  },
  rejected: {
    label: 'Відмова',
    badgeCls: 'bg-rose-500/15 text-rose-700 dark:text-rose-300',
  },
  converted: {
    label: 'Клієнт ✓',
    badgeCls: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  },
};

function ScriptRenderer({ script }: { script: string | null | undefined }) {
  if (!script || !script.trim()) {
    return (
      <div className="rounded-2xl border border-white/75 bg-white/55 p-4 text-xs leading-relaxed text-slate-500 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-400">
        Скрипт для цієї кампанії ще не задано.
      </div>
    );
  }

  // Insert line breaks before glued markers like "Мета:", "Менеджер:", "(Чекаємо", and numbered steps "2. "
  const normalized = script
    .replace(/\r\n/g, '\n')
    .replace(/([^\n])((?:\d{1,2})\.\s+[А-ЯІЇЄҐA-Z])/g, '$1\n\n$2')
    .replace(
      /([^\n])((?:Мета|Менеджер|Клієнт|Важливо|Заперечення|Підказка)\s*:)/gi,
      '$1\n$2'
    )
    .replace(/([^\n])(\(Чекаємо[^)]*\))/gi, '$1\n$2');

  const blocks = normalized
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);

  return (
    <div className="max-h-[460px] space-y-3 overflow-y-auto pr-1">
      {blocks.map((block, bIdx) => {
        const lines = block
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean);
        const firstLine = lines[0] || '';
        const stepMatch = firstLine.match(/^(\d{1,2})\.\s+(.+)$/);
        const restLines = stepMatch ? lines.slice(1) : lines;

        return (
          <div
            key={bIdx}
            className="space-y-2 rounded-2xl border border-white/75 bg-white/60 p-3.5 dark:border-white/10 dark:bg-white/[0.05]"
          >
            {stepMatch && (
              <div className="flex items-center gap-2">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-lg bg-indigo-600 font-mono text-[11px] font-extrabold text-white">
                  {stepMatch[1]}
                </span>
                <h4 className="text-xs font-extrabold text-slate-900 dark:text-white">
                  {stepMatch[2]}
                </h4>
              </div>
            )}

            <div className="space-y-1.5">
              {restLines.map((line, lIdx) => {
                if (/^Мета\s*:/i.test(line)) {
                  return (
                    <div
                      key={lIdx}
                      className="rounded-xl bg-teal-500/12 px-3 py-1.5 text-[11px] font-semibold text-teal-800 dark:text-teal-200"
                    >
                      🎯 {line}
                    </div>
                  );
                }
                if (/^Менеджер\s*:/i.test(line)) {
                  const speech = line.replace(/^Менеджер\s*:\s*/i, '');
                  return (
                    <div
                      key={lIdx}
                      className="rounded-xl border-l-2 border-indigo-500 bg-white/80 px-3 py-2 text-xs font-medium leading-relaxed text-slate-800 dark:bg-white/[0.06] dark:text-slate-100"
                    >
                      <span className="mr-1.5 text-[10px] font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                        Менеджер:
                      </span>
                      {speech}
                    </div>
                  );
                }
                if (/^\(Чекаємо|^Заперечення|^Підказка|^Важливо/i.test(line)) {
                  return (
                    <p
                      key={lIdx}
                      className="rounded-xl bg-amber-500/10 px-2.5 py-1.5 text-[11px] font-medium italic text-amber-800 dark:text-amber-200"
                    >
                      {line}
                    </p>
                  );
                }
                return (
                  <p
                    key={lIdx}
                    className="text-xs leading-relaxed text-slate-700 dark:text-slate-200"
                  >
                    {line}
                  </p>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

const REJECTION_REASONS = [
  'Дорого',
  'Вже є підрядник',
  'Неактуально зараз',
  'Не той профіль',
  'Невірний номер',
];

function parseDelimitedRows(text: string) {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return [];

  const first = lines[0];
  const delimiter = first.includes('\t')
    ? '\t'
    : first.includes(';')
      ? ';'
      : ',';

  const splitLine = (line: string) =>
    line
      .split(delimiter)
      .map((cell) => cell.trim().replace(/^"|"$/g, ''));

  const headerCells = splitLine(first).map((h) => h.toLowerCase());
  const hasHeader = headerCells.some((h) =>
    /назва|компан|company|name|телефон|phone|місто|city/i.test(h)
  );

  const dataLines = hasHeader ? lines.slice(1) : lines;
  const idxOf = (re: RegExp, fallback: number) => {
    if (!hasHeader) return fallback;
    const found = headerCells.findIndex((h) => re.test(h));
    return found >= 0 ? found : fallback;
  };

  const nameIdx = idxOf(/назва|компан|company|name/i, 0);
  const phoneIdx = idxOf(/тел|phone|номер/i, 1);
  const contactIdx = idxOf(/контакт|піб|contact|person/i, -1);
  const cityIdx = idxOf(/місто|city/i, 2);
  const addrIdx = idxOf(/адрес|address/i, 3);
  const webIdx = idxOf(/сайт|web|url/i, 4);

  return dataLines
    .map((line) => {
      const cols = splitLine(line);
      return {
        company_name: cols[nameIdx] || '',
        phone: cols[phoneIdx] || '',
        contact_person: contactIdx >= 0 ? cols[contactIdx] || '' : '',
        city: cols[cityIdx] || '',
        address: cols[addrIdx] || '',
        website: cols[webIdx] || '',
      };
    })
    .filter((r) => r.company_name.trim() !== '');
}

export default function CommunicationsClient({
  org,
  currentUserId,
  isAdmin,
  initialCampaigns,
  initialLeads,
  teamMembers,
  clientSegments = [],
  migrationMissing = false,
}: {
  org: Organization;
  currentUserId: string;
  isAdmin: boolean;
  initialCampaigns: CallCampaignRow[];
  initialLeads: CallLeadRow[];
  teamMembers: TeamMemberOption[];
  clientSegments?: string[];
  migrationMissing?: boolean;
}) {
  const [campaigns, setCampaigns] =
    useState<CallCampaignRow[]>(initialCampaigns);
  const [leads, setLeads] = useState<CallLeadRow[]>(initialLeads);
  const [selectedCampaignId, setSelectedCampaignId] = useState<string>(
    initialCampaigns[0]?.id || 'all'
  );
  const [activeTab, setActiveTab] = useState<
    'campaigns' | 'dialer' | 'list' | 'analytics'
  >(initialCampaigns.length > 0 && initialLeads.length === 0 ? 'campaigns' : 'dialer');
  const [queueScope, setQueueScope] = useState<'mine' | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | LeadStatus>('all');
  const [search, setSearch] = useState('');
  const [activeLeadId, setActiveLeadId] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  // Dialer working state
  const [callNotes, setCallNotes] = useState('');
  const [contactDraft, setContactDraft] = useState('');
  const [callbackDateTime, setCallbackDateTime] = useState('');
  const [showCallbackPicker, setShowCallbackPicker] = useState(false);
  const [showRejectPicker, setShowRejectPicker] = useState(false);
  const [savingOutcome, setSavingOutcome] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Modals
  const [campaignModalOpen, setCampaignModalOpen] = useState(false);
  const [campName, setCampName] = useState('');
  const [campCategory, setCampCategory] = useState('');
  const [campScript, setCampScript] = useState('');
  const [campKp, setCampKp] = useState('');
  const [campDeadline, setCampDeadline] = useState('');
  const [campAssignedUsers, setCampAssignedUsers] = useState<string[]>(() =>
    teamMembers.filter((m) => m.canCommunications).map((m) => m.userId)
  );
  const [savingCampaign, setSavingCampaign] = useState(false);

  const [placesModalOpen, setPlacesModalOpen] = useState(false);
  const [placesCampaignId, setPlacesCampaignId] = useState(
    initialCampaigns[0]?.id || ''
  );
  const [placesQuery, setPlacesQuery] = useState('');
  const [placesCity, setPlacesCity] = useState('');
  const [placesCategory, setPlacesCategory] = useState('');
  const [searchingPlaces, setSearchingPlaces] = useState(false);

  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importCampaignId, setImportCampaignId] = useState(
    initialCampaigns[0]?.id || ''
  );
  const [importCategory, setImportCategory] = useState('');
  const [importText, setImportText] = useState('');
  const [importing, setImporting] = useState(false);

  const [clientsModalOpen, setClientsModalOpen] = useState(false);
  const [clientsCampaignId, setClientsCampaignId] = useState(
    initialCampaigns[0]?.id || ''
  );
  const [clientsSegment, setClientsSegment] = useState('__all__');
  const [importingClients, setImportingClients] = useState(false);

  const [distributeModalOpen, setDistributeModalOpen] = useState(false);
  const [distCampaignId, setDistCampaignId] = useState(
    initialCampaigns[0]?.id || ''
  );
  const [distSelectedUsers, setDistSelectedUsers] = useState<string[]>(() =>
    teamMembers.filter((m) => m.canCommunications).map((m) => m.userId)
  );
  const [distLimitPerManager, setDistLimitPerManager] = useState('100');
  const [distributing, setDistributing] = useState(false);

  const [deletingCampaign, setDeletingCampaign] =
    useState<CallCampaignRow | null>(null);
  const [deletingInProgress, setDeletingInProgress] = useState(false);

  const memberNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const m of teamMembers) map.set(m.userId, m.name);
    return map;
  }, [teamMembers]);

  const campaignMap = useMemo(() => {
    const map = new Map<string, CallCampaignRow>();
    for (const c of campaigns) map.set(c.id, c);
    return map;
  }, [campaigns]);

  const scopedLeads = useMemo(() => {
    return selectedCampaignId === 'all'
      ? leads
      : leads.filter((l) => l.campaign_id === selectedCampaignId);
  }, [leads, selectedCampaignId]);

  const kpis = useMemo(() => {
    let queue = 0;
    let interested = 0;
    let converted = 0;
    for (const l of scopedLeads) {
      if (l.status === 'new' || l.status === 'no_answer' || l.status === 'callback') {
        queue++;
      }
      if (l.status === 'interested') interested++;
      if (l.status === 'converted') converted++;
    }
    return {
      total: scopedLeads.length,
      queue,
      interested,
      converted,
    };
  }, [scopedLeads]);

  const dialerQueue = useMemo(() => {
    return scopedLeads.filter((l) => {
      if (
        l.status !== 'new' &&
        l.status !== 'no_answer' &&
        l.status !== 'callback'
      ) {
        return false;
      }
      if (queueScope === 'mine') {
        return l.assigned_to === currentUserId;
      }
      return true;
    });
  }, [scopedLeads, queueScope, currentUserId]);

  const currentLead = useMemo(() => {
    if (activeLeadId) {
      const exact = leads.find((l) => l.id === activeLeadId);
      if (exact) return exact;
    }
    return dialerQueue[0] || null;
  }, [activeLeadId, leads, dialerQueue]);

  const currentCampaign = currentLead
    ? campaignMap.get(currentLead.campaign_id) || null
    : null;

  const filteredListLeads = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scopedLeads.filter((l) => {
      if (statusFilter !== 'all' && l.status !== statusFilter) return false;
      if (queueScope === 'mine' && l.assigned_to !== currentUserId) {
        return false;
      }
      if (!q) return true;
      return (
        l.company_name.toLowerCase().includes(q) ||
        (l.phone || '').toLowerCase().includes(q) ||
        (l.city || '').toLowerCase().includes(q) ||
        (l.contact_person || '').toLowerCase().includes(q)
      );
    });
  }, [scopedLeads, statusFilter, queueScope, currentUserId, search]);

  function selectLeadForDialer(lead: CallLeadRow) {
    setActiveLeadId(lead.id);
    setCallNotes(lead.notes || '');
    setContactDraft(lead.contact_person || '');
    setShowCallbackPicker(false);
    setShowRejectPicker(false);
    setActiveTab('dialer');
  }

  function copyText(key: string, value: string) {
    navigator.clipboard.writeText(value).catch(() => { });
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1500);
  }

  async function handleCreateCampaign(e: React.FormEvent) {
    e.preventDefault();
    if (!campName.trim()) return;
    setSavingCampaign(true);
    setFeedbackMsg(null);
    const supabase = createClient();
    const { data, error } = await supabase
      .from('call_campaigns')
      .insert({
        org_id: org.id,
        name: campName.trim(),
        category: campCategory.trim() || null,
        script: campScript.trim() || null,
        kp_template: campKp.trim() || null,
        deadline: campDeadline.trim() || null,
        assigned_user_ids: campAssignedUsers,
        source_type: 'manual',
        created_by: currentUserId,
      })
      .select('*')
      .single();

    setSavingCampaign(false);
    if (error || !data) {
      setFeedbackMsg({
        type: 'err',
        text: error?.message || 'Не вдалося створити кампанію',
      });
      return;
    }

    const created = data as CallCampaignRow;
    setCampaigns((prev) => [created, ...prev]);
    setSelectedCampaignId(created.id);
    setPlacesCampaignId(created.id);
    setImportCampaignId(created.id);
    setDistCampaignId(created.id);
    setCampName('');
    setCampCategory('');
    setCampScript('');
    setCampKp('');
    setCampDeadline('');
    setCampaignModalOpen(false);
    setFeedbackMsg({
      type: 'ok',
      text: `Кампанію «${created.name}» створено! Тепер додайте контакти з Google Maps або Excel/CSV.`,
    });
  }

  async function handleGooglePlacesSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!placesCampaignId || !placesQuery.trim()) return;
    setSearchingPlaces(true);
    setFeedbackMsg(null);

    const res = await fetch('/api/communications/places-search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        orgId: org.id,
        campaignId: placesCampaignId,
        query: placesQuery.trim(),
        city: placesCity.trim() || undefined,
        category: placesCategory.trim() || placesQuery.trim(),
      }),
    });
    const data = await res.json();
    setSearchingPlaces(false);

    if (!res.ok) {
      setFeedbackMsg({
        type: 'err',
        text: data.error || 'Помилка пошуку в Google Maps',
      });
      return;
    }

    if (Array.isArray(data.leads) && data.leads.length > 0) {
      setLeads((prev) => [...(data.leads as CallLeadRow[]), ...prev]);
      setSelectedCampaignId(placesCampaignId);
    }
    setPlacesModalOpen(false);
    setPlacesQuery('');
    setPlacesCategory('');
    setFeedbackMsg({
      type: 'ok',
      text: `Знайдено ${data.foundCount}: додано ${data.insertedCount} нових контактів, пропущено дублів: ${data.skippedDuplicates}.`,
    });
  }

  async function handleImportCsv(e: React.FormEvent) {
    e.preventDefault();
    const rows = parseDelimitedRows(importText);
    if (!importCampaignId || rows.length === 0) {
      setFeedbackMsg({
        type: 'err',
        text: 'Вставте хоча б один рядок або завантажте CSV-файл.',
      });
      return;
    }

    setImporting(true);
    setFeedbackMsg(null);
    const res = await fetch('/api/communications/leads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'import',
        orgId: org.id,
        campaignId: importCampaignId,
        category: importCategory.trim() || undefined,
        rows,
      }),
    });
    const data = await res.json();
    setImporting(false);

    if (!res.ok) {
      setFeedbackMsg({ type: 'err', text: data.error || 'Помилка імпорту' });
      return;
    }

    if (Array.isArray(data.leads) && data.leads.length > 0) {
      setLeads((prev) => [...(data.leads as CallLeadRow[]), ...prev]);
      setSelectedCampaignId(importCampaignId);
    }
    setImportModalOpen(false);
    setImportText('');
    setImportCategory('');
    setFeedbackMsg({
      type: 'ok',
      text: `Імпортовано ${data.insertedCount} контактів (пропущено дублів: ${data.skippedDuplicates}).`,
    });
  }

  async function handleImportFromClients(e: React.FormEvent) {
    e.preventDefault();
    if (!clientsCampaignId) return;
    setImportingClients(true);
    setFeedbackMsg(null);

    const res = await fetch('/api/communications/leads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'import_from_clients',
        orgId: org.id,
        campaignId: clientsCampaignId,
        segment: clientsSegment,
      }),
    });
    const data = await res.json();
    setImportingClients(false);

    if (!res.ok) {
      setFeedbackMsg({
        type: 'err',
        text: data.error || 'Помилка додавання клієнтів',
      });
      return;
    }

    if (Array.isArray(data.leads) && data.leads.length > 0) {
      setLeads((prev) => [...(data.leads as CallLeadRow[]), ...prev]);
      setSelectedCampaignId(clientsCampaignId);
    }
    setClientsModalOpen(false);
    setFeedbackMsg({
      type: 'ok',
      text: `Додано з бази клієнтів: ${data.insertedCount} (пропущено дублів: ${data.skippedDuplicates}).`,
    });
  }

  async function handleDistribute(e: React.FormEvent) {
    e.preventDefault();
    if (!distCampaignId || distSelectedUsers.length === 0) return;
    setDistributing(true);
    setFeedbackMsg(null);

    const parsedLimit = Number(distLimitPerManager);
    const limitPerManager =
      Number.isFinite(parsedLimit) && parsedLimit > 0 ? parsedLimit : null;

    const res = await fetch('/api/communications/leads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'distribute',
        orgId: org.id,
        campaignId: distCampaignId,
        memberUserIds: distSelectedUsers,
        limitPerManager,
      }),
    });
    const data = await res.json();
    setDistributing(false);

    if (!res.ok) {
      setFeedbackMsg({ type: 'err', text: data.error || 'Помилка розподілу' });
      return;
    }

    if (Array.isArray(data.assignedUserIds)) {
      setCampaigns((prev) =>
        prev.map((c) =>
          c.id === distCampaignId
            ? { ...c, assigned_user_ids: data.assignedUserIds }
            : c
        )
      );
    }

    // Optimistically reflect round-robin assignment locally up to maxTotal
    const maxTotal =
      limitPerManager !== null
        ? limitPerManager * distSelectedUsers.length
        : Infinity;
    let idx = 0;
    setLeads((prev) =>
      prev.map((l) => {
        if (
          idx < maxTotal &&
          l.campaign_id === distCampaignId &&
          !l.assigned_to &&
          (l.status === 'new' || l.status === 'no_answer' || l.status === 'callback')
        ) {
          const assignee = distSelectedUsers[idx % distSelectedUsers.length];
          idx++;
          return { ...l, assigned_to: assignee };
        }
        return l;
      })
    );
    setDistributeModalOpen(false);
    setFeedbackMsg({
      type: 'ok',
      text: `Розподілено ${data.assignedCount} контактів між обраними менеджерами.`,
    });
  }

  async function handleDeleteCampaign() {
    if (!deletingCampaign) return;
    setDeletingInProgress(true);
    setFeedbackMsg(null);

    const supabase = createClient();
    const { error } = await supabase
      .from('call_campaigns')
      .delete()
      .eq('id', deletingCampaign.id)
      .eq('org_id', org.id);

    setDeletingInProgress(false);
    if (error) {
      setFeedbackMsg({
        type: 'err',
        text: `Не вдалося видалити кампанію: ${error.message}`,
      });
      return;
    }

    const removedId = deletingCampaign.id;
    const removedName = deletingCampaign.name;
    const nextCampaigns = campaigns.filter((c) => c.id !== removedId);
    setCampaigns(nextCampaigns);
    setLeads((prev) => prev.filter((l) => l.campaign_id !== removedId));
    if (selectedCampaignId === removedId) {
      setSelectedCampaignId('all');
      setActiveLeadId(null);
    }
    if (placesCampaignId === removedId) {
      setPlacesCampaignId(nextCampaigns[0]?.id || '');
    }
    if (importCampaignId === removedId) {
      setImportCampaignId(nextCampaigns[0]?.id || '');
    }
    if (distCampaignId === removedId) {
      setDistCampaignId(nextCampaigns[0]?.id || '');
    }
    setDeletingCampaign(null);
    setFeedbackMsg({
      type: 'ok',
      text: `Кампанію «${removedName}» видалено.`,
    });
  }

  async function handleOutcome(
    status: LeadStatus,
    options?: { rejectionReason?: string; nextCallAt?: string | null }
  ) {
    if (!currentLead) return;
    setSavingOutcome(true);
    setFeedbackMsg(null);

    const res = await fetch('/api/communications/leads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'update_outcome',
        orgId: org.id,
        leadId: currentLead.id,
        status,
        notes: callNotes.trim() || null,
        contact_person: contactDraft.trim() || null,
        rejection_reason: options?.rejectionReason || null,
        next_call_at: options?.nextCallAt || null,
      }),
    });
    const data = await res.json();
    setSavingOutcome(false);

    if (!res.ok || !data.lead) {
      setFeedbackMsg({
        type: 'err',
        text: data.error || 'Не вдалося зберегти результат дзвінка',
      });
      return;
    }

    const updated = data.lead as CallLeadRow;
    setLeads((prev) =>
      prev.map((l) => (l.id === updated.id ? updated : l))
    );

    setShowCallbackPicker(false);
    setShowRejectPicker(false);
    setCallbackDateTime('');

    // Auto-advance to next lead in dialer queue
    const remainingQueue = dialerQueue.filter((l) => l.id !== updated.id);
    const nextLead = remainingQueue[0] || null;
    setActiveLeadId(nextLead ? nextLead.id : null);
    setCallNotes(nextLead?.notes || '');
    setContactDraft(nextLead?.contact_person || '');

    if (status === 'converted' && updated.converted_client_id) {
      setFeedbackMsg({
        type: 'ok',
        text: `Контакт «${updated.company_name}» перенесено в Клієнти!`,
      });
    }
  }

  const inputCls =
    'w-full rounded-2xl border border-white/80 bg-white/75 px-3.5 py-2.5 text-sm text-slate-900 outline-none backdrop-blur-md focus:border-indigo-500 focus:bg-white dark:border-white/10 dark:bg-white/[0.06] dark:text-white dark:focus:bg-white/10';

  const e164Phone = currentLead ? formatE164Phone(currentLead.phone) : null;
  const normDigits = currentLead ? normalizePhoneDigits(currentLead.phone) : null;

  return (
    <div className="mx-auto w-full min-w-0 max-w-7xl space-y-5">
      {/* Header */}
      <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
        <div>
          <h1 className="flex items-center gap-2.5 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            <PhoneCall className="h-6 w-6 text-indigo-500" />
            Комунікації та обдзвони
          </h1>
          <p className="mt-0.5 text-xs font-medium text-slate-500 dark:text-slate-400">
            Збір баз з Google Maps / Excel, скрипти розмови та конвеєр дзвінків для менеджерів
          </p>
        </div>

        {isAdmin && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setCampaignModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-2xl px-4 py-2.5 text-xs font-bold text-white shadow-lg transition hover:-translate-y-0.5"
              style={{
                backgroundColor: org.primary_color,
                boxShadow: `0 8px 20px -6px ${org.primary_color}88`,
              }}
            >
              <Plus className="h-4 w-4" />
              Нова кампанія
            </button>

            <button
              type="button"
              disabled={campaigns.length === 0}
              onClick={() => setPlacesModalOpen(true)}
              className="ios-glass inline-flex items-center gap-1.5 rounded-2xl px-3.5 py-2.5 text-xs font-semibold text-slate-800 transition hover:-translate-y-0.5 disabled:opacity-45 dark:text-slate-100"
            >
              <Sparkles className="h-3.5 w-3.5 text-indigo-500" />
              Google Maps
            </button>

            <button
              type="button"
              disabled={campaigns.length === 0}
              onClick={() => setImportModalOpen(true)}
              className="ios-glass inline-flex items-center gap-1.5 rounded-2xl px-3.5 py-2.5 text-xs font-semibold text-slate-800 transition hover:-translate-y-0.5 disabled:opacity-45 dark:text-slate-100"
            >
              <Upload className="h-3.5 w-3.5 text-teal-500" />
              Імпорт CSV/Excel
            </button>

            <button
              type="button"
              disabled={campaigns.length === 0}
              onClick={() => {
                if (!clientsCampaignId && campaigns[0]?.id) {
                  setClientsCampaignId(campaigns[0].id);
                }
                setClientsModalOpen(true);
              }}
              className="ios-glass inline-flex items-center gap-1.5 rounded-2xl px-3.5 py-2.5 text-xs font-semibold text-slate-800 transition hover:-translate-y-0.5 disabled:opacity-45 dark:text-slate-100"
            >
              <Building2 className="h-3.5 w-3.5 text-violet-500" />
              З бази клієнтів
            </button>

            <button
              type="button"
              disabled={campaigns.length === 0}
              onClick={() => setDistributeModalOpen(true)}
              className="ios-glass inline-flex items-center gap-1.5 rounded-2xl px-3.5 py-2.5 text-xs font-semibold text-slate-800 transition hover:-translate-y-0.5 disabled:opacity-45 dark:text-slate-100"
            >
              <Users className="h-3.5 w-3.5 text-amber-500" />
              Розподілити
            </button>
          </div>
        )}
      </div>

      {migrationMissing && (
        <div className="rounded-2xl border border-amber-200/80 bg-amber-50/90 px-4 py-3 text-sm text-amber-800 backdrop-blur-md dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
          Щоб модуль Комунікації запрацював, виконай SQL-міграцію{' '}
          <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-xs dark:bg-amber-500/20">
            0017_communications_cold_calling.sql
          </code>{' '}
          у Supabase → SQL Editor.
        </div>
      )}

      {feedbackMsg && (
        <div
          className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs font-semibold backdrop-blur-md ${feedbackMsg.type === 'ok'
              ? 'border-emerald-200/80 bg-emerald-50/90 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-200'
              : 'border-red-200/80 bg-red-50/90 text-red-700 dark:border-red-500/30 dark:bg-red-500/15 dark:text-red-300'
            }`}
        >
          <span>{feedbackMsg.text}</span>
          <button
            type="button"
            onClick={() => setFeedbackMsg(null)}
            className="shrink-0 rounded p-0.5 opacity-70 hover:opacity-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Campaign Filter Pills */}
      {campaigns.length > 0 && (
        <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => {
              setSelectedCampaignId('all');
              setActiveLeadId(null);
              setActiveTab('campaigns');
            }}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${selectedCampaignId === 'all'
                ? 'bg-slate-900 text-white shadow-sm dark:bg-white dark:text-slate-900'
                : 'ios-glass text-slate-700 dark:text-slate-200'
              }`}
          >
            Усі кампанії ({campaigns.length})
          </button>
          {campaigns.map((c) => {
            const count = leads.filter((l) => l.campaign_id === c.id).length;
            const active = selectedCampaignId === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  setSelectedCampaignId(c.id);
                  setActiveLeadId(null);
                }}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${active
                    ? 'bg-slate-900 text-white shadow-sm dark:bg-white dark:text-slate-900'
                    : 'ios-glass text-slate-700 dark:text-slate-200'
                  }`}
              >
                {c.name} ({count})
              </button>
            );
          })}
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
        <div className="ios-glass rounded-[24px] p-4">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Усього в базі
          </p>
          <p className="mt-1 font-mono text-2xl font-extrabold text-slate-900 dark:text-white">
            {kpis.total}
          </p>
        </div>
        <div className="ios-glass rounded-[24px] p-4">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            У черзі на дзвінок
          </p>
          <p className="mt-1 font-mono text-2xl font-extrabold text-indigo-600 dark:text-indigo-400">
            {kpis.queue}
          </p>
        </div>
        <div className="ios-glass rounded-[24px] p-4">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Зацікавлені / КП
          </p>
          <p className="mt-1 font-mono text-2xl font-extrabold text-teal-600 dark:text-teal-400">
            {kpis.interested}
          </p>
        </div>
        <div className="ios-glass rounded-[24px] p-4">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Передано в Клієнти
          </p>
          <p className="mt-1 font-mono text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">
            {kpis.converted}
          </p>
        </div>
      </div>

      {/* Mode Tabs + Scope Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="ios-glass no-scrollbar flex gap-1 overflow-x-auto rounded-2xl p-1">
          <button
            type="button"
            onClick={() => setActiveTab('campaigns')}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${activeTab === 'campaigns'
                ? 'bg-white text-slate-900 shadow-2xs dark:bg-white/15 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
          >
            <FileText className="h-3.5 w-3.5" /> Кампанії ({campaigns.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('dialer')}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${activeTab === 'dialer'
                ? 'bg-white text-slate-900 shadow-2xs dark:bg-white/15 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
          >
            <Target className="h-3.5 w-3.5" /> Конвеєр дзвінків ({dialerQueue.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('list')}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${activeTab === 'list'
                ? 'bg-white text-slate-900 shadow-2xs dark:bg-white/15 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
          >
            <List className="h-3.5 w-3.5" /> База контактів ({scopedLeads.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('analytics')}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${activeTab === 'analytics'
                ? 'bg-white text-slate-900 shadow-2xs dark:bg-white/15 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
          >
            <BarChart3 className="h-3.5 w-3.5" /> Аналітика команди
          </button>
        </div>

        <div className="ios-glass flex gap-1 rounded-2xl p-1">
          <button
            type="button"
            onClick={() => {
              setQueueScope('all');
              setActiveLeadId(null);
            }}
            className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${queueScope === 'all'
                ? 'bg-white text-slate-900 shadow-2xs dark:bg-white/15 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
          >
            Усі контакти
          </button>
          <button
            type="button"
            onClick={() => {
              setQueueScope('mine');
              setActiveLeadId(null);
            }}
            className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${queueScope === 'mine'
                ? 'bg-white text-slate-900 shadow-2xs dark:bg-white/15 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
          >
            Тільки мої
          </button>
        </div>
      </div>

      {/* TAB 0: CAMPAIGNS OVERVIEW */}
      {activeTab === 'campaigns' && (
        <>
          {campaigns.length === 0 ? (
            <div className="ios-glass rounded-[28px] p-12 text-center">
              <PhoneCall className="mx-auto h-10 w-10 text-indigo-400/60" />
              <p className="mt-3 text-base font-bold text-slate-900 dark:text-white">
                Ще немає жодної кампанії обдзвону
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Натисніть «Нова кампанія», щоб створити базу під конкретну нішу та скрипт.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {campaigns.map((c) => {
                const cLeads = leads.filter((l) => l.campaign_id === c.id);
                const total = cLeads.length;
                const processed = cLeads.filter(
                  (l) => l.attempts_count > 0 || l.status !== 'new'
                ).length;
                const queueCount = cLeads.filter(
                  (l) =>
                    l.status === 'new' ||
                    l.status === 'no_answer' ||
                    l.status === 'callback'
                ).length;
                const warmCount = cLeads.filter(
                  (l) => l.status === 'interested' || l.status === 'converted'
                ).length;
                const progressPct =
                  total > 0 ? Math.round((processed / total) * 100) : 0;
                const todayStr = new Date().toISOString().slice(0, 10);
                const isOverdue = Boolean(
                  c.deadline && c.deadline < todayStr && queueCount > 0
                );

                return (
                  <div
                    key={c.id}
                    onClick={() => {
                      setSelectedCampaignId(c.id);
                      setActiveLeadId(null);
                      setActiveTab('list');
                    }}
                    className="ios-glass flex cursor-pointer flex-col justify-between rounded-[28px] p-5 transition hover:-translate-y-0.5 active:scale-[0.99]"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="truncate text-base font-extrabold text-slate-900 dark:text-white">
                              {c.name}
                            </h3>
                            {c.category && (
                              <span className="rounded-full bg-teal-500/15 px-2.5 py-0.5 text-[10px] font-bold text-teal-700 dark:text-teal-300">
                                {c.category}
                              </span>
                            )}
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] font-medium">
                            <span className="text-slate-500 dark:text-slate-400">
                              Створено{' '}
                              {new Date(c.created_at).toLocaleDateString(
                                'uk-UA',
                                { timeZone: 'Europe/Kyiv' }
                              )}
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-mono font-bold ${isOverdue
                                  ? 'bg-red-500/15 text-red-700 dark:text-red-300'
                                  : c.deadline
                                    ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                                    : 'bg-slate-900/[0.06] text-slate-500 dark:bg-white/10 dark:text-slate-400'
                                }`}
                            >
                              <Clock className="h-3 w-3" />
                              {c.deadline
                                ? `До ${c.deadline.split('-').reverse().join('.')}`
                                : 'Без дедлайну'}
                            </span>
                          </div>
                        </div>
                        <div
                          className="flex shrink-0 items-center gap-1.5"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <span className="rounded-full bg-indigo-500/15 px-2.5 py-0.5 font-mono text-xs font-bold text-indigo-700 dark:text-indigo-300">
                            {progressPct}%
                          </span>
                          {isAdmin && (
                            <button
                              type="button"
                              title="Видалити кампанію"
                              onClick={() => setDeletingCampaign(c)}
                              className="rounded-xl p-1.5 text-slate-400 transition hover:bg-red-500/10 hover:text-red-600 dark:hover:text-red-400"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Progress bar */}
                      <div className="mt-3.5">
                        <div className="mb-1 flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          <span>Опрацьовано: {processed} з {total}</span>
                          <span>В черзі: {queueCount}</span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-900/[0.07] dark:bg-white/10">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-emerald-500 transition-all duration-500"
                            style={{ width: `${progressPct}%` }}
                          />
                        </div>
                      </div>

                      {/* Mini KPI grid */}
                      <div className="mt-3.5 grid grid-cols-4 gap-2 text-center">
                        <div className="rounded-xl bg-white/55 py-2 dark:bg-white/[0.04]">
                          <p className="font-mono text-sm font-extrabold text-slate-900 dark:text-white">
                            {total}
                          </p>
                          <p className="text-[10px] font-semibold text-slate-500">
                            Дзвінків
                          </p>
                        </div>
                        <div className="rounded-xl bg-white/55 py-2 dark:bg-white/[0.04]">
                          <p className="font-mono text-sm font-extrabold text-indigo-600 dark:text-indigo-400">
                            {processed}
                          </p>
                          <p className="text-[10px] font-semibold text-slate-500">
                            Опрацьов.
                          </p>
                        </div>
                        <div className="rounded-xl bg-white/55 py-2 dark:bg-white/[0.04]">
                          <p className="font-mono text-sm font-extrabold text-amber-600 dark:text-amber-400">
                            {queueCount}
                          </p>
                          <p className="text-[10px] font-semibold text-slate-500">
                            Залиш.
                          </p>
                        </div>
                        <div className="rounded-xl bg-white/55 py-2 dark:bg-white/[0.04]">
                          <p className="font-mono text-sm font-extrabold text-emerald-600 dark:text-emerald-400">
                            {warmCount}
                          </p>
                          <p className="text-[10px] font-semibold text-slate-500">
                            Теплі
                          </p>
                        </div>
                      </div>
                    </div>

                    <div
                      className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-900/[0.06] pt-3 dark:border-white/10"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex flex-wrap items-center gap-1.5">
                        {isAdmin && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setPlacesCampaignId(c.id);
                                setPlacesModalOpen(true);
                              }}
                              className="rounded-xl border border-slate-900/10 bg-white/75 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-white dark:border-white/10 dark:bg-white/10 dark:text-slate-200"
                            >
                              + Google Maps
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setImportCampaignId(c.id);
                                setImportModalOpen(true);
                              }}
                              className="rounded-xl border border-slate-900/10 bg-white/75 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-white dark:border-white/10 dark:bg-white/10 dark:text-slate-200"
                            >
                              + Імпорт CSV
                            </button>
                          </>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setSelectedCampaignId(c.id);
                          setActiveLeadId(null);
                          setActiveTab('list');
                        }}
                        className="inline-flex items-center gap-1 rounded-xl px-3.5 py-1.5 text-xs font-bold text-white shadow-sm transition hover:brightness-110"
                        style={{ backgroundColor: org.primary_color }}
                      >
                        Відкрити <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* TAB 1: FOCUS DIALER */}
      {activeTab === 'dialer' && (
        <>
          {!currentLead ? (
            <div className="ios-glass rounded-[28px] p-12 text-center">
              <PhoneCall className="mx-auto h-10 w-10 text-indigo-400/60" />
              <p className="mt-3 text-base font-bold text-slate-900 dark:text-white">
                {campaigns.length === 0
                  ? 'Створіть першу кампанію обдзвону'
                  : 'Черга дзвінків порожня'}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {campaigns.length === 0
                  ? 'Натисніть «Нова кампанія», а потім завантажте базу з Google Maps або Excel/CSV.'
                  : 'Зберіть нові контакти з Google Maps, імпортуйте CSV або перемкніть фільтр на «Усі контакти».'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              {/* Main Lead Call Card */}
              <div className="ios-glass space-y-5 rounded-[28px] p-5 sm:p-6 lg:col-span-7">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${STATUS_META[currentLead.status].badgeCls
                          }`}
                      >
                        {STATUS_META[currentLead.status].label}
                      </span>
                      {currentCampaign && (
                        <span className="rounded-full bg-slate-900/[0.06] px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 dark:bg-white/10 dark:text-slate-300">
                          {currentCampaign.name}
                        </span>
                      )}
                      {currentLead.attempts_count > 0 && (
                        <span className="font-mono text-[11px] font-semibold text-slate-400">
                          Спроб: {currentLead.attempts_count}
                        </span>
                      )}
                    </div>

                    <h2 className="mt-2.5 text-xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-2xl">
                      {currentLead.company_name}
                    </h2>

                    <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-300">
                      {(currentLead.city || currentLead.address) && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 text-indigo-500" />
                          {currentLead.address || currentLead.city}
                        </span>
                      )}
                      {currentLead.rating && (
                        <span className="inline-flex items-center gap-1 font-semibold text-amber-600 dark:text-amber-400">
                          <Star className="h-3.5 w-3.5 fill-current" />
                          {currentLead.rating}
                          {currentLead.reviews_count
                            ? ` (${currentLead.reviews_count})`
                            : ''}
                        </span>
                      )}
                      {currentLead.website && (
                        <a
                          href={currentLead.website}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                        >
                          <Globe className="h-3.5 w-3.5" />
                          Сайт
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  </div>
                </div>

                {/* Phone & Instant Messenger Actions */}
                <div className="rounded-2xl border border-white/75 bg-white/60 p-4 dark:border-white/10 dark:bg-white/[0.05]">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Телефон
                      </p>
                      <p className="mt-0.5 font-mono text-lg font-extrabold text-slate-900 dark:text-white">
                        {currentLead.phone || 'Не вказано'}
                      </p>
                    </div>

                    {currentLead.phone && (
                      <div className="flex flex-wrap items-center gap-2">
                        <a
                          href={`tel:${e164Phone || currentLead.phone}`}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-700"
                        >
                          <Phone className="h-3.5 w-3.5" />
                          Подзвонити
                        </a>
                        {e164Phone && (
                          <a
                            href={`https://t.me/${e164Phone}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-sky-600"
                          >
                            <Send className="h-3.5 w-3.5" />
                            Telegram
                          </a>
                        )}
                        {normDigits && (
                          <a
                            href={`viber://chat?number=%2B${normDigits}`}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-violet-700"
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                            Viber
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            copyText('phone', currentLead.phone || '')
                          }
                          className="rounded-xl border border-slate-900/10 bg-white/80 p-2 text-slate-600 hover:bg-white dark:border-white/10 dark:bg-white/10 dark:text-slate-200"
                          title="Копіювати номер"
                        >
                          {copiedKey === 'phone' ? (
                            <Check className="h-4 w-4 text-emerald-500" />
                          ) : (
                            <Copy className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Contact Person & Notes */}
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Контактна особа (хто приймає рішення)
                    </label>
                    <input
                      type="text"
                      value={contactDraft}
                      onChange={(e) => setContactDraft(e.target.value)}
                      placeholder="Ім'я / посада..."
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Коментар після дзвінка
                    </label>
                    <input
                      type="text"
                      value={callNotes}
                      onChange={(e) => setCallNotes(e.target.value)}
                      placeholder="Домовились скинути прайс..."
                      className={inputCls}
                    />
                  </div>
                </div>

                {/* Outcome Action Buttons */}
                <div className="space-y-3 border-t border-slate-900/[0.06] pt-4 dark:border-white/10">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Зафіксувати результат і перейти до наступного →
                  </p>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                    <button
                      type="button"
                      disabled={savingOutcome}
                      onClick={() => handleOutcome('no_answer')}
                      className="inline-flex items-center justify-center gap-1.5 rounded-2xl border border-amber-300/70 bg-amber-500/15 px-3 py-2.5 text-xs font-bold text-amber-800 transition hover:bg-amber-500/25 disabled:opacity-50 dark:text-amber-300"
                    >
                      <PhoneMissed className="h-3.5 w-3.5" />
                      Недодзвон
                    </button>

                    <button
                      type="button"
                      disabled={savingOutcome}
                      onClick={() => {
                        setShowCallbackPicker((v) => !v);
                        setShowRejectPicker(false);
                      }}
                      className="inline-flex items-center justify-center gap-1.5 rounded-2xl border border-indigo-300/70 bg-indigo-500/15 px-3 py-2.5 text-xs font-bold text-indigo-800 transition hover:bg-indigo-500/25 disabled:opacity-50 dark:text-indigo-300"
                    >
                      <Clock className="h-3.5 w-3.5" />
                      Передзвонити
                    </button>

                    <button
                      type="button"
                      disabled={savingOutcome}
                      onClick={() => handleOutcome('interested')}
                      className="inline-flex items-center justify-center gap-1.5 rounded-2xl border border-teal-300/70 bg-teal-500/15 px-3 py-2.5 text-xs font-bold text-teal-800 transition hover:bg-teal-500/25 disabled:opacity-50 dark:text-teal-300"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      Цікавить / КП
                    </button>

                    <button
                      type="button"
                      disabled={savingOutcome}
                      onClick={() => {
                        setShowRejectPicker((v) => !v);
                        setShowCallbackPicker(false);
                      }}
                      className="inline-flex items-center justify-center gap-1.5 rounded-2xl border border-rose-300/70 bg-rose-500/15 px-3 py-2.5 text-xs font-bold text-rose-800 transition hover:bg-rose-500/25 disabled:opacity-50 dark:text-rose-300"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Відмова
                    </button>

                    <button
                      type="button"
                      disabled={savingOutcome}
                      onClick={() => handleOutcome('converted')}
                      className="col-span-2 inline-flex items-center justify-center gap-1.5 rounded-2xl bg-emerald-600 px-3 py-2.5 text-xs font-bold text-white shadow-lg shadow-emerald-500/25 transition hover:bg-emerald-700 disabled:opacity-50 sm:col-span-1"
                    >
                      {savingOutcome ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      )}
                      В клієнти
                    </button>
                  </div>

                  {showCallbackPicker && (
                    <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-indigo-200/80 bg-indigo-50/70 p-3 dark:border-indigo-500/30 dark:bg-indigo-500/10">
                      <input
                        type="datetime-local"
                        value={callbackDateTime}
                        onChange={(e) => setCallbackDateTime(e.target.value)}
                        className="rounded-xl border border-indigo-200 bg-white px-3 py-1.5 text-xs text-slate-900 dark:border-white/10 dark:bg-[#131722] dark:text-white"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          handleOutcome('callback', {
                            nextCallAt: callbackDateTime
                              ? new Date(callbackDateTime).toISOString()
                              : null,
                          })
                        }
                        className="rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-indigo-700"
                      >
                        Зберегти передзвін
                      </button>
                    </div>
                  )}

                  {showRejectPicker && (
                    <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-rose-200/80 bg-rose-50/70 p-3 dark:border-rose-500/30 dark:bg-rose-500/10">
                      <span className="mr-1 text-xs font-bold text-rose-700 dark:text-rose-300">
                        Причина:
                      </span>
                      {REJECTION_REASONS.map((reason) => (
                        <button
                          key={reason}
                          type="button"
                          onClick={() =>
                            handleOutcome('rejected', {
                              rejectionReason: reason,
                            })
                          }
                          className="rounded-xl border border-rose-200 bg-white px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-500/30 dark:bg-white/10 dark:text-rose-200"
                        >
                          {reason}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Right Column: Talk Script + KP Template + Upcoming Queue */}
              <div className="space-y-4 lg:col-span-5">
                <div className="ios-glass space-y-3 rounded-[28px] p-5">
                  <div className="flex items-center justify-between">
                    <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                      <FileText className="h-4 w-4 text-indigo-500" />
                      Скрипт розмови
                    </h3>
                    {currentCampaign?.kp_template && (
                      <button
                        type="button"
                        onClick={() =>
                          copyText('kp', currentCampaign.kp_template || '')
                        }
                        className="inline-flex items-center gap-1 rounded-xl bg-indigo-500/15 px-2.5 py-1 text-[11px] font-bold text-indigo-700 hover:bg-indigo-500/25 dark:text-indigo-300"
                      >
                        {copiedKey === 'kp' ? (
                          <>
                            <Check className="h-3 w-3" /> КП скопійовано
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" /> Копіювати КП
                          </>
                        )}
                      </button>
                    )}
                  </div>

                  <ScriptRenderer script={currentCampaign?.script} />
                </div>

                {/* Next in queue */}
                <div className="ios-glass space-y-2.5 rounded-[28px] p-5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Далі в черзі ({dialerQueue.length})
                  </h3>
                  <div className="max-h-60 space-y-1.5 overflow-y-auto pr-1">
                    {dialerQueue.slice(0, 8).map((l) => (
                      <button
                        key={l.id}
                        type="button"
                        onClick={() => selectLeadForDialer(l)}
                        className={`flex w-full items-center justify-between gap-2 rounded-2xl px-3 py-2 text-left text-xs transition ${l.id === currentLead.id
                            ? 'bg-indigo-500/15 font-bold text-indigo-900 dark:text-white'
                            : 'hover:bg-white/60 dark:hover:bg-white/[0.05]'
                          }`}
                      >
                        <span className="truncate font-semibold text-slate-800 dark:text-slate-200">
                          {l.company_name}
                        </span>
                        <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* TAB 2: CONTACTS LIST */}
      {activeTab === 'list' && (
        <div className="space-y-4">
          {selectedCampaignId !== 'all' && (() => {
            const activeCamp = campaignMap.get(selectedCampaignId);
            if (!activeCamp) return null;
            return (
              <div className="ios-glass space-y-3 rounded-[26px] p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-white">
                      <FileText className="h-4 w-4 text-indigo-500" />
                      Скрипт кампанії «{activeCamp.name}»
                    </h3>
                    {activeCamp.deadline && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 font-mono text-[11px] font-bold text-amber-800 dark:text-amber-300">
                        <Clock className="h-3 w-3" />
                        Дедлайн: {activeCamp.deadline.split('-').reverse().join('.')}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {activeCamp.kp_template && (
                      <button
                        type="button"
                        onClick={() =>
                          copyText('camp-kp', activeCamp.kp_template || '')
                        }
                        className="inline-flex items-center gap-1 rounded-xl bg-indigo-500/15 px-3 py-1.5 text-xs font-bold text-indigo-700 hover:bg-indigo-500/25 dark:text-indigo-300"
                      >
                        {copiedKey === 'camp-kp' ? (
                          <>
                            <Check className="h-3.5 w-3.5" /> КП скопійовано
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" /> Копіювати КП
                          </>
                        )}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setActiveTab('dialer')}
                      className="inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold text-white"
                      style={{ backgroundColor: org.primary_color }}
                    >
                      Конвеєр дзвінків <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <ScriptRenderer script={activeCamp.script} />
              </div>
            );
          })()}

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full max-w-md">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Пошук за компанією, телефоном, містом..."
                className="ios-glass w-full rounded-2xl py-2.5 pl-10 pr-4 text-sm text-slate-900 outline-none dark:text-white"
              />
            </div>

            <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
              {(
                [
                  ['all', 'Усі'],
                  ['new', 'Нові'],
                  ['no_answer', 'Недодзвон'],
                  ['callback', 'Передзвонити'],
                  ['interested', 'Цікавить'],
                  ['rejected', 'Відмова'],
                  ['converted', 'Клієнти'],
                ] as Array<['all' | LeadStatus, string]>
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setStatusFilter(key)}
                  className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition ${statusFilter === key
                      ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                      : 'ios-glass text-slate-700 dark:text-slate-200'
                    }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="ios-glass overflow-hidden rounded-[26px]">
            {filteredListLeads.length === 0 ? (
              <div className="p-10 text-center text-sm font-medium text-slate-500 dark:text-slate-400">
                Контактів за цим фільтром не знайдено.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-900/[0.06] bg-white/40 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-400">
                    <tr>
                      <th className="px-4 py-3">Компанія</th>
                      <th className="px-4 py-3">Телефон</th>
                      <th className="px-4 py-3">Місто / Адреса</th>
                      <th className="px-4 py-3">Статус</th>
                      <th className="px-4 py-3">Менеджер</th>
                      <th className="px-4 py-3 text-right">Дія</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-900/[0.05] dark:divide-white/10">
                    {filteredListLeads.map((l) => (
                      <tr
                        key={l.id}
                        className="transition hover:bg-white/60 dark:hover:bg-white/[0.04]"
                      >
                        <td className="px-4 py-3">
                          <p className="font-bold text-slate-900 dark:text-white">
                            {l.company_name}
                          </p>
                          {l.notes && (
                            <p className="mt-0.5 max-w-xs truncate text-xs text-slate-500 dark:text-slate-400">
                              {l.notes}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-700 dark:text-slate-200">
                          {l.phone || '—'}
                        </td>
                        <td className="max-w-xs truncate px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
                          {l.city || l.address || '—'}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${STATUS_META[l.status].badgeCls
                              }`}
                          >
                            {STATUS_META[l.status].label}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                          {l.assigned_to
                            ? memberNameMap.get(l.assigned_to) || 'Менеджер'
                            : 'Не призначено'}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {l.converted_client_id && (
                              <Link
                                href={`/w/${org.slug}/clients/${l.converted_client_id}`}
                                className="rounded-xl bg-emerald-500/15 px-2.5 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-300"
                              >
                                Досьє
                              </Link>
                            )}
                            <button
                              type="button"
                              onClick={() => selectLeadForDialer(l)}
                              className="rounded-xl bg-slate-900 px-3 py-1 text-xs font-semibold text-white dark:bg-white/15"
                            >
                              Подзвонити
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: TEAM ANALYTICS */}
      {activeTab === 'analytics' && (
        <div className="space-y-5">
          <div className="ios-glass overflow-hidden rounded-[26px]">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-900/[0.06] bg-white/40 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-400">
                  <tr>
                    <th className="px-5 py-3.5">Менеджер</th>
                    <th className="px-5 py-3.5 text-right">Призначено</th>
                    <th className="px-5 py-3.5 text-right">Опрацьовано</th>
                    <th className="px-5 py-3.5 text-right">Цікавить</th>
                    <th className="px-5 py-3.5 text-right">Конвертовано</th>
                    <th className="px-5 py-3.5 text-right">Конверсія</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-900/[0.05] dark:divide-white/10">
                  {teamMembers.map((m) => {
                    const assigned = scopedLeads.filter(
                      (l) => l.assigned_to === m.userId
                    );
                    const called = scopedLeads.filter(
                      (l) => l.last_called_by === m.userId
                    );
                    const interested = called.filter(
                      (l) => l.status === 'interested'
                    ).length;
                    const converted = called.filter(
                      (l) => l.status === 'converted'
                    ).length;
                    const convPct =
                      called.length > 0
                        ? Math.round(
                          ((interested + converted) / called.length) * 100
                        )
                        : 0;
                    return (
                      <tr key={m.userId}>
                        <td className="px-5 py-3.5 font-bold text-slate-900 dark:text-white">
                          {m.name}
                        </td>
                        <td className="px-5 py-3.5 text-right font-mono">
                          {assigned.length}
                        </td>
                        <td className="px-5 py-3.5 text-right font-mono font-bold">
                          {called.length}
                        </td>
                        <td className="px-5 py-3.5 text-right font-mono text-teal-600 dark:text-teal-400">
                          {interested}
                        </td>
                        <td className="px-5 py-3.5 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                          {converted}
                        </td>
                        <td className="px-5 py-3.5 text-right font-mono font-bold">
                          {convPct}%
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="mt-5 overflow-hidden rounded-3xl border border-white/60 bg-white/75 p-5 shadow-sm backdrop-blur-xl dark:border-white/10 dark:bg-slate-900/65">
            <h3 className="mb-4 text-sm font-black text-slate-900 dark:text-white">
              Аналітика по категоріях / нішах
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200/70 text-[10px] font-black tracking-wider text-slate-400 uppercase dark:border-white/10">
                    <th className="py-2 pr-3">Категорія / Ніша</th>
                    <th className="py-2 px-3">Усього</th>
                    <th className="py-2 px-3">Опрацьовано</th>
                    <th className="py-2 px-3">Цікавить / КП</th>
                    <th className="py-2 px-3">Конвертовано</th>
                    <th className="py-2 pl-3">Конверсія %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/50 dark:divide-white/5">
                  {Array.from(
                    scopedLeads.reduce((acc, l) => {
                      const cat =
                        l.category?.trim() ||
                        campaignMap.get(l.campaign_id)?.category?.trim() ||
                        'Без категорії';
                      const cur = acc.get(cat) ?? { total: 0, processed: 0, interested: 0, converted: 0 };
                      cur.total += 1;
                      if (l.status !== 'new') cur.processed += 1;
                      if (l.status === 'interested') cur.interested += 1;
                      if (l.status === 'converted') cur.converted += 1;
                      acc.set(cat, cur);
                      return acc;
                    }, new Map<string, { total: number; processed: number; interested: number; converted: number }>()),
                  )
                    .sort((a, b) => b[1].total - a[1].total)
                    .map(([cat, s]) => {
                      const conv =
                        s.processed > 0
                          ? Math.round(((s.interested + s.converted) / s.processed) * 100)
                          : 0;
                      return (
                        <tr key={cat}>
                          <td className="py-3 pr-3 font-bold text-slate-900 dark:text-white">{cat}</td>
                          <td className="py-3 px-3 text-slate-600 dark:text-slate-300">{s.total}</td>
                          <td className="py-3 px-3 text-slate-600 dark:text-slate-300">{s.processed}</td>
                          <td className="py-3 px-3 font-bold text-emerald-600 dark:text-emerald-400">
                            {s.interested}
                          </td>
                          <td className="py-3 px-3 font-bold text-emerald-700 dark:text-emerald-300">
                            {s.converted}
                          </td>
                          <td className="py-3 pl-3 font-black text-slate-900 dark:text-white">{conv}%</td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: NEW CAMPAIGN */}
      {campaignModalOpen && (
        <div
          onClick={() => setCampaignModalOpen(false)}
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/70 p-0 backdrop-blur-md sm:items-center sm:p-4"
        >
          <form
            onSubmit={handleCreateCampaign}
            onClick={(e) => e.stopPropagation()}
            className="ios-glass w-full max-w-lg space-y-4 rounded-t-[28px] !bg-white/95 p-6 shadow-2xl dark:!bg-[#0d1220]/95 sm:rounded-[28px]"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                Нова кампанія обдзвону
              </h2>
              <button
                type="button"
                onClick={() => setCampaignModalOpen(false)}
                className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-900/5"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
                  Назва кампанії *
                </label>
                <input
                  required
                  value={campName}
                  onChange={(e) => setCampName(e.target.value)}
                  placeholder="Напр. Стоматології Київ"
                  className={inputCls}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
                  Дедлайн (доки дзвонимо)
                </label>
                <input
                  type="date"
                  value={campDeadline}
                  onChange={(e) => setCampDeadline(e.target.value)}
                  className={inputCls}
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
                Категорія / Ніша (для аналітики)
              </label>
              <input
                value={campCategory}
                onChange={(e) => setCampCategory(e.target.value)}
                placeholder="Напр. Стоматології, Готелі, HoReCa, ІТ-компанії"
                className={inputCls}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
                Скрипт розмови для менеджерів
              </label>
              <textarea
                rows={4}
                value={campScript}
                onChange={(e) => setCampScript(e.target.value)}
                placeholder="Привітання, суть пропозиції, ключові питання..."
                className={inputCls}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
                Шаблон КП для Telegram / Viber (кнопка «Копіювати КП»)
              </label>
              <textarea
                rows={3}
                value={campKp}
                onChange={(e) => setCampKp(e.target.value)}
                placeholder="Добрий день! Надсилаємо пропозицію по брендованому одягу..."
                className={inputCls}
              />
            </div>

            {teamMembers.length > 0 && (
              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-600 dark:text-slate-300">
                  Хто має доступ (менеджери)
                </label>
                <div className="grid max-h-36 gap-1.5 overflow-y-auto rounded-2xl border border-slate-200/70 bg-white/50 p-2.5 dark:border-white/10 dark:bg-slate-900/40 sm:grid-cols-2">
                  {teamMembers.map((m) => {
                    const checked = campAssignedUsers.includes(m.userId);
                    return (
                      <label
                        key={m.userId}
                        className="flex cursor-pointer items-center gap-2 rounded-xl px-2 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-900/5 dark:text-slate-200 dark:hover:bg-white/5"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setCampAssignedUsers((prev) =>
                              checked
                                ? prev.filter((id) => id !== m.userId)
                                : [...prev, m.userId],
                            )
                          }
                          className="h-3.5 w-3.5 rounded accent-indigo-600"
                        />
                        <span className="truncate">{m.name}</span>
                      </label>
                    );
                  })}
                </div>
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  Менеджери бачать лише кампанії, до яких їх додано (адмін бачить усі).
                </p>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCampaignModalOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 dark:border-white/10 dark:text-slate-300"
              >
                Скасувати
              </button>
              <button
                type="submit"
                disabled={savingCampaign}
                className="inline-flex items-center gap-1.5 rounded-xl px-5 py-2 text-xs font-bold text-white"
                style={{ backgroundColor: org.primary_color }}
              >
                {savingCampaign && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Створити кампанію
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: GOOGLE MAPS SEARCH */}
      {placesModalOpen && (
        <div
          onClick={() => setPlacesModalOpen(false)}
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/70 p-0 backdrop-blur-md sm:items-center sm:p-4"
        >
          <form
            onSubmit={handleGooglePlacesSearch}
            onClick={(e) => e.stopPropagation()}
            className="ios-glass w-full max-w-lg space-y-4 rounded-t-[28px] !bg-white/95 p-6 shadow-2xl dark:!bg-[#0d1220]/95 sm:rounded-[28px]"
          >
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900 dark:text-white">
                <Sparkles className="h-5 w-5 text-indigo-500" />
                Збір бази з Google Maps
              </h2>
              <button
                type="button"
                onClick={() => setPlacesModalOpen(false)}
                className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-900/5"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
                Кампанія
              </label>
              <select
                value={placesCampaignId}
                onChange={(e) => setPlacesCampaignId(e.target.value)}
                className={inputCls}
              >
                {campaigns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
                  Ніша / запит *
                </label>
                <input
                  required
                  value={placesQuery}
                  onChange={(e) => setPlacesQuery(e.target.value)}
                  placeholder="Напр. стоматологія"
                  className={inputCls}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
                  Місто
                </label>
                <input
                  value={placesCity}
                  onChange={(e) => setPlacesCity(e.target.value)}
                  placeholder="Напр. Київ"
                  className={inputCls}
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
                Категорія для аналітики
              </label>
              <input
                value={placesCategory}
                onChange={(e) => setPlacesCategory(e.target.value)}
                placeholder="Автоматично з запиту, напр. Стоматології"
                className={inputCls}
              />
            </div>

            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Система автоматично витягне назву, телефон, адресу, сайт, рейтинг і відфільтрує дублікати за номером.
            </p>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPlacesModalOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 dark:border-white/10 dark:text-slate-300"
              >
                Скасувати
              </button>
              <button
                type="submit"
                disabled={searchingPlaces}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2 text-xs font-bold text-white hover:bg-indigo-700"
              >
                {searchingPlaces && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Знайти та зберегти
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: CSV / EXCEL IMPORT */}
      {importModalOpen && (
        <div
          onClick={() => setImportModalOpen(false)}
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/70 p-0 backdrop-blur-md sm:items-center sm:p-4"
        >
          <form
            onSubmit={handleImportCsv}
            onClick={(e) => e.stopPropagation()}
            className="ios-glass w-full max-w-xl space-y-4 rounded-t-[28px] !bg-white/95 p-6 shadow-2xl dark:!bg-[#0d1220]/95 sm:rounded-[28px]"
          >
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900 dark:text-white">
                <Upload className="h-5 w-5 text-teal-500" />
                Імпорт бази (CSV / Excel)
              </h2>
              <button
                type="button"
                onClick={() => setImportModalOpen(false)}
                className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-900/5"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
                Кампанія
              </label>
              <select
                value={importCampaignId}
                onChange={(e) => setImportCampaignId(e.target.value)}
                className={inputCls}
              >
                {campaigns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
                Категорія для аналітики
              </label>
              <input
                value={importCategory}
                onChange={(e) => setImportCategory(e.target.value)}
                placeholder="Напр. Стоматології (порожньо = з кампанії)"
                className={inputCls}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
                Завантажити CSV-файл або вставте рядки з Excel / Google Таблиць
              </label>
              <input
                type="file"
                accept=".csv,.txt,.tsv"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    setImportText(await file.text());
                  }
                }}
                className="mb-2 block text-xs text-slate-600 dark:text-slate-300"
              />
              <textarea
                rows={6}
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                placeholder={'Назва;Телефон;Місто\nКлініка Смайл;0671234567;Київ\nДентал Про;+380509876543;Львів'}
                className={inputCls}
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setImportModalOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 dark:border-white/10 dark:text-slate-300"
              >
                Скасувати
              </button>
              <button
                type="submit"
                disabled={importing}
                className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-5 py-2 text-xs font-bold text-white hover:bg-teal-700"
              >
                {importing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Імпортувати ({parseDelimitedRows(importText).length})
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: IMPORT FROM CLIENTS */}
      {clientsModalOpen && (
        <div
          onClick={() => setClientsModalOpen(false)}
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/70 p-0 backdrop-blur-md sm:items-center sm:p-4"
        >
          <form
            onSubmit={handleImportFromClients}
            onClick={(e) => e.stopPropagation()}
            className="ios-glass w-full max-w-md space-y-4 rounded-t-[28px] !bg-white/95 p-6 shadow-2xl dark:!bg-[#0d1220]/95 sm:rounded-[28px]"
          >
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900 dark:text-white">
                <Building2 className="h-5 w-5 text-violet-500" />
                Додати з бази клієнтів
              </h2>
              <button
                type="button"
                onClick={() => setClientsModalOpen(false)}
                className="rounded-xl p-1 text-slate-400 hover:bg-slate-900/5"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
                Кампанія
              </label>
              <select
                value={clientsCampaignId}
                onChange={(e) => setClientsCampaignId(e.target.value)}
                className={inputCls}
              >
                {campaigns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
                Аудиторія / Група клієнтів
              </label>
              <select
                value={clientsSegment}
                onChange={(e) => setClientsSegment(e.target.value)}
                className={inputCls}
              >
                <option value="__all__">Усі клієнти з бази</option>
                {Array.from(
                  new Set([
                    'Бізнес',
                    'Ресторани',
                    'Салони краси',
                    ...clientSegments,
                  ])
                ).map((seg) => (
                  <option key={seg} value={seg}>
                    {seg}
                  </option>
                ))}
                <option value="__empty__">Без групи</option>
              </select>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                Дублікати за номером телефону автоматично пропускаються.
              </p>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setClientsModalOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 dark:border-white/10 dark:text-slate-300"
              >
                Скасувати
              </button>
              <button
                type="submit"
                disabled={importingClients}
                className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-5 py-2 text-xs font-bold text-white hover:bg-violet-700"
              >
                {importingClients && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                )}
                Додати в обдзвін
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: DISTRIBUTE LEADS */}
      {distributeModalOpen && (
        <div
          onClick={() => setDistributeModalOpen(false)}
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/70 p-0 backdrop-blur-md sm:items-center sm:p-4"
        >
          <form
            onSubmit={handleDistribute}
            onClick={(e) => e.stopPropagation()}
            className="ios-glass w-full max-w-md space-y-4 rounded-t-[28px] !bg-white/95 p-6 shadow-2xl dark:!bg-[#0d1220]/95 sm:rounded-[28px]"
          >
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900 dark:text-white">
                <Users className="h-5 w-5 text-amber-500" />
                Розподілити нерозібрані ліди
              </h2>
              <button
                type="button"
                onClick={() => setDistributeModalOpen(false)}
                className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-900/5"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
                Кампанія
              </label>
              <select
                value={distCampaignId}
                onChange={(e) => setDistCampaignId(e.target.value)}
                className={inputCls}
              >
                {campaigns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
                Ліміт контактів на 1 менеджера
              </label>
              <input
                type="number"
                min={1}
                value={distLimitPerManager}
                onChange={(e) => setDistLimitPerManager(e.target.value)}
                placeholder="Напр. 100 (порожньо = усі)"
                className={inputCls}
              />
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold text-slate-600 dark:text-slate-300">
                Менеджери:
              </p>
              {teamMembers.map((m) => {
                const checked = distSelectedUsers.includes(m.userId);
                return (
                  <label
                    key={m.userId}
                    className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200/80 px-3 py-2 text-xs font-semibold dark:border-white/10"
                  >
                    <span>{m.name}</span>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setDistSelectedUsers((prev) =>
                          checked
                            ? prev.filter((id) => id !== m.userId)
                            : [...prev, m.userId]
                        )
                      }
                    />
                  </label>
                );
              })}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDistributeModalOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 dark:border-white/10 dark:text-slate-300"
              >
                Скасувати
              </button>
              <button
                type="submit"
                disabled={distributing || distSelectedUsers.length === 0}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-5 py-2 text-xs font-bold text-white hover:bg-amber-700 disabled:opacity-50"
              >
                {distributing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Розподілити порівну
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: DELETE CAMPAIGN CONFIRMATION */}
      {deletingCampaign && (
        <div
          onClick={() => !deletingInProgress && setDeletingCampaign(null)}
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/70 p-0 backdrop-blur-md sm:items-center sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="ios-glass w-full max-w-md space-y-4 rounded-t-[28px] !bg-white/95 p-6 shadow-2xl dark:!bg-[#0d1220]/95 sm:rounded-[28px]"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                  Видалити кампанію?
                </h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Кампанія{' '}
                  <strong className="text-slate-900 dark:text-white">
                    «{deletingCampaign.name}»
                  </strong>{' '}
                  та всі неконвертовані контакти в ній (
                  {leads.filter((l) => l.campaign_id === deletingCampaign.id).length}
                  ) будуть видалені безповоротно.
                </p>
              </div>
              <button
                type="button"
                disabled={deletingInProgress}
                onClick={() => setDeletingCampaign(null)}
                className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-900/5"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={deletingInProgress}
                onClick={() => setDeletingCampaign(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 dark:border-white/10 dark:text-slate-300"
              >
                Скасувати
              </button>
              <button
                type="button"
                disabled={deletingInProgress}
                onClick={handleDeleteCampaign}
                className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-5 py-2 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-50"
              >
                {deletingInProgress && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                )}
                Видалити кампанію
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
