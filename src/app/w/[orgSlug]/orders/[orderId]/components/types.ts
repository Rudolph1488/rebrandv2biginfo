import type { BrandingMode, PrintZoneRecord } from '@/types/crm';

export interface DtfZoneDraft {
  printZoneId: string | null;
  zone: string;
  widthCm: number;
  heightCm: number;
}

export interface ItemDraft {
  id?: string;
  product_id: string | null;
  name: string;
  qty: number;
  base_price: number;
  base_cost: number;
  unit_price: number;
  unit_cost: number;
  brandingMode: BrandingMode;
  apparelMethod: 'dtf' | 'embroidery';
  dtfZones: DtfZoneDraft[];
  selectedOptionIds: string[];
  draftZoneId: string;
  draftZone: string;
  draftW: number | '';
  draftH: number | '';
  mockupUrl: string;
  mockupUrls: string[];
  attributes?: Record<string, string> | null;
}

export function emptyDetailItem(firstZone?: PrintZoneRecord): ItemDraft {
  return {
    product_id: null,
    name: '',
    qty: 1,
    base_price: 0,
    base_cost: 0,
    unit_price: 0,
    unit_cost: 0,
    brandingMode: 'none',
    apparelMethod: 'dtf',
    dtfZones: [],
    selectedOptionIds: [],
    draftZoneId: firstZone?.id || '',
    draftZone: firstZone?.name || 'Серце',
    draftW: firstZone ? Number(firstZone.default_width_cm) : 10,
    draftH: firstZone ? Number(firstZone.default_height_cm) : 10,
    mockupUrl: '',
    mockupUrls: [],
  };
}
