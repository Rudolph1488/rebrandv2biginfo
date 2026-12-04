'use client';

import { useEffect, useRef, useState } from 'react';
import { Loader2, MapPin } from 'lucide-react';

interface NpCityOption {
  Present: string;
  MainDescription: string;
  DeliveryCity: string;
}

interface NpWarehouseOption {
  Ref: string;
  Description: string;
  Number: string;
}

interface NovaPoshtaPickerProps {
  orgId: string;
  city: string;
  warehouse: string;
  onCityChange: (val: string) => void;
  onWarehouseChange: (val: string) => void;
  cityLabel?: string;
  warehouseLabel?: string;
  cityPlaceholder?: string;
  warehousePlaceholder?: string;
  inputClassName?: string;
  showLabels?: boolean;
}

export default function NovaPoshtaPicker({
  orgId,
  city,
  warehouse,
  onCityChange,
  onWarehouseChange,
  cityLabel = 'Місто (Нова Пошта)',
  warehouseLabel = 'Відділення / Поштомат',
  cityPlaceholder = 'Почніть вводити місто...',
  warehousePlaceholder = 'Почніть вводити № або вулицю...',
  inputClassName = 'w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-slate-900 dark:border-white/10 dark:bg-white/5 dark:text-white dark:focus:border-white/40',
  showLabels = true,
}: NovaPoshtaPickerProps) {
  const [cityRef, setCityRef] = useState('');
  const [cities, setCities] = useState<NpCityOption[]>([]);
  const [citiesOpen, setCitiesOpen] = useState(false);
  const [loadingCities, setLoadingCities] = useState(false);

  const [warehouses, setWarehouses] = useState<NpWarehouseOption[]>([]);
  const [warehousesOpen, setWarehousesOpen] = useState(false);
  const [loadingWarehouses, setLoadingWarehouses] = useState(false);

  const cityTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const whTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (cityTimer.current) clearTimeout(cityTimer.current);
      if (whTimer.current) clearTimeout(whTimer.current);
    };
  }, []);

  async function fetchCities(query: string): Promise<NpCityOption[]> {
    setLoadingCities(true);
    try {
      const res = await fetch('/api/integrations/novaposhta', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orgId, action: 'cities', cityName: query }),
      });
      if (!res.ok) return [];
      const data = await res.json();
      return (data.data?.[0]?.Addresses || []) as NpCityOption[];
    } catch {
      return [];
    } finally {
      setLoadingCities(false);
    }
  }

  async function fetchWarehouses(
    targetCityRef: string,
    query: string
  ): Promise<NpWarehouseOption[]> {
    if (!targetCityRef) return [];
    setLoadingWarehouses(true);
    try {
      const res = await fetch('/api/integrations/novaposhta', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orgId,
          action: 'warehouses',
          cityRef: targetCityRef,
          searchString: query,
        }),
      });
      if (!res.ok) return [];
      const data = await res.json();
      return (data.data || []) as NpWarehouseOption[];
    } catch {
      return [];
    } finally {
      setLoadingWarehouses(false);
    }
  }

  function handleCityInput(val: string) {
    onCityChange(val);
    setCityRef('');
    if (cityTimer.current) clearTimeout(cityTimer.current);
    const trimmed = val.trim();
    if (trimmed.length < 2) {
      setCities([]);
      setCitiesOpen(false);
      return;
    }
    cityTimer.current = setTimeout(async () => {
      const list = await fetchCities(trimmed);
      setCities(list);
      setCitiesOpen(list.length > 0);
    }, 280);
  }

  async function handleSelectCity(c: NpCityOption) {
    const label = c.MainDescription || c.Present;
    onCityChange(label);
    setCityRef(c.DeliveryCity);
    setCitiesOpen(false);
    const wh = await fetchWarehouses(c.DeliveryCity, '');
    setWarehouses(wh);
    if (wh.length > 0) setWarehousesOpen(true);
  }

  async function ensureCityRef(): Promise<string> {
    if (cityRef) return cityRef;
    const trimmed = city.trim();
    if (trimmed.length < 2) return '';
    const list = await fetchCities(trimmed);
    const first = list[0];
    if (first?.DeliveryCity) {
      setCityRef(first.DeliveryCity);
      return first.DeliveryCity;
    }
    return '';
  }

  function handleWarehouseInput(val: string) {
    onWarehouseChange(val);
    if (whTimer.current) clearTimeout(whTimer.current);
    whTimer.current = setTimeout(async () => {
      const ref = await ensureCityRef();
      if (!ref) return;
      const list = await fetchWarehouses(ref, val.trim());
      setWarehouses(list);
      setWarehousesOpen(list.length > 0);
    }, 280);
  }

  async function handleWarehouseFocus() {
    if (warehouses.length > 0) {
      setWarehousesOpen(true);
      return;
    }
    const ref = await ensureCityRef();
    if (!ref) return;
    const list = await fetchWarehouses(ref, warehouse.trim());
    setWarehouses(list);
    setWarehousesOpen(list.length > 0);
  }

  return (
    <>
      <div className="relative">
        {showLabels && (
          <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
            {cityLabel}
          </label>
        )}
        <div className="relative">
          <input
            value={city}
            onChange={(e) => handleCityInput(e.target.value)}
            onFocus={() => {
              if (cities.length > 0) setCitiesOpen(true);
            }}
            onBlur={() => setTimeout(() => setCitiesOpen(false), 180)}
            placeholder={cityPlaceholder}
            className={inputClassName}
          />
          {loadingCities && (
            <Loader2 className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 animate-spin text-slate-400" />
          )}
        </div>
        {citiesOpen && cities.length > 0 && (
          <div className="absolute left-0 right-0 top-full z-40 mt-1 max-h-52 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-xl dark:border-white/10 dark:bg-[#131722]">
            {cities.map((c) => (
              <button
                key={c.DeliveryCity}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  handleSelectCity(c);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs text-slate-800 hover:bg-indigo-50 dark:text-slate-100 dark:hover:bg-white/10"
              >
                <MapPin className="h-3.5 w-3.5 shrink-0 text-rose-500" />
                <span className="truncate">{c.Present}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="relative">
        {showLabels && (
          <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
            {warehouseLabel}
          </label>
        )}
        <div className="relative">
          <input
            value={warehouse}
            onChange={(e) => handleWarehouseInput(e.target.value)}
            onFocus={handleWarehouseFocus}
            onBlur={() => setTimeout(() => setWarehousesOpen(false), 180)}
            placeholder={warehousePlaceholder}
            className={inputClassName}
          />
          {loadingWarehouses && (
            <Loader2 className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 animate-spin text-slate-400" />
          )}
        </div>
        {warehousesOpen && warehouses.length > 0 && (
          <div className="absolute left-0 right-0 top-full z-40 mt-1 max-h-56 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-xl dark:border-white/10 dark:bg-[#131722]">
            {warehouses.map((w) => (
              <button
                key={w.Ref}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  onWarehouseChange(w.Description);
                  setWarehousesOpen(false);
                }}
                className="block w-full rounded-lg px-2.5 py-2 text-left text-xs text-slate-800 hover:bg-indigo-50 dark:text-slate-100 dark:hover:bg-white/10"
              >
                {w.Description}
              </button>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
