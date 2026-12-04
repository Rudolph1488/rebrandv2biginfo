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

export const STATUS_META: Record<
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

export const REJECTION_REASONS = [
  'Дорого',
  'Вже є підрядник',
  'Неактуально зараз',
  'Не той профіль',
  'Невірний номер',
];

export function parseDelimitedRows(text: string) {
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
