import { useMemo, useState } from 'react';
import { Box, Layers, Search, Smartphone } from 'lucide-react';
import { PHONE_BRANDS } from '../data/catalogSeed';
import { useApp } from '../context/AppContext';
import { formatInr, formatModelLabel } from '../utils/pricing';
import type { PhoneModel } from '../types/domain';

function CutoutBlueprint({ model }: { model: PhoneModel }) {
  const scale = 1.1;
  const w = model.widthMm * scale;
  const h = model.heightMm * scale;
  const rx = model.cornerRadiusMm * scale;
  const cx = model.cutoutX * scale;
  const cy = model.cutoutY * scale;
  const cw = model.cutoutW * scale;
  const ch = model.cutoutH * scale;
  const cr = (model.cutoutRadius ?? 6) * scale;

  return (
    <svg
      viewBox={`-8 -8 ${w + 16} ${h + 16}`}
      className="w-24 h-44 mx-auto"
      aria-label={`${model.brand} ${model.name} CAD cutout blueprint`}
    >
      <rect
        x={0}
        y={0}
        width={w}
        height={h}
        rx={rx}
        fill="#18181B"
        stroke="#3F3F46"
        strokeWidth={2}
      />
      <rect
        x={cx}
        y={cy}
        width={cw}
        height={ch}
        rx={model.cutoutType === 'circle-island' ? cw / 2 : cr}
        fill="#09090B"
        stroke="#2563EB"
        strokeWidth={2}
      />
    </svg>
  );
}

export function PhoneCatalogPage({ initialTab = 'brands' }: { initialTab?: 'brands' | 'models' }) {
  const {
    t,
    phoneModels,
    selectedBrandFilter,
    setSelectedBrandFilter,
    selectedModel,
    setSelectedModel,
    navigate,
  } = useApp();

  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState<'brands' | 'models'>(initialTab);

  const brandStats = useMemo(() => {
    return PHONE_BRANDS.map((brand) => ({
      brand,
      count: phoneModels.filter((m) => m.brand === brand && m.isActive).length,
    }));
  }, [phoneModels]);

  const filteredModels = useMemo(() => {
    const q = search.trim().toLowerCase();
    return phoneModels.filter((m) => {
      if (!m.isActive) return false;
      const brandMatch = selectedBrandFilter === 'All' || m.brand === selectedBrandFilter;
      const searchMatch =
        !q || m.name.toLowerCase().includes(q) || m.brand.toLowerCase().includes(q);
      return brandMatch && searchMatch;
    });
  }, [phoneModels, selectedBrandFilter, search]);

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-zinc-800 pb-6">
        <div className="space-y-2">
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-white">
            {t.brands.title}
          </h1>
          <p className="text-sm text-zinc-400 max-w-2xl">{t.brands.subtitle}</p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#121216] border border-zinc-800 rounded-lg w-fit">
          <button
            type="button"
            onClick={() => {
              setViewMode('brands');
              navigate('/brands');
            }}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors ${
              viewMode === 'brands' ? 'bg-[#2563EB] text-white' : 'text-zinc-400 hover:text-white'
            }`}
          >
            Brand Selector
          </button>
          <button
            type="button"
            onClick={() => {
              setViewMode('models');
              navigate('/models');
            }}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors ${
              viewMode === 'models' ? 'bg-[#2563EB] text-white' : 'text-zinc-400 hover:text-white'
            }`}
          >
            Model CAD Specs
          </button>
        </div>
      </div>

      {/* Search Bar */}
      <div className="relative max-w-xl">
        <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="search"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            if (e.target.value.trim()) setViewMode('models');
          }}
          placeholder={t.brands.searchPlaceholder}
          aria-label={t.brands.searchPlaceholder}
          className="w-full pl-10 pr-4 py-3 bg-[#121216] border border-zinc-800 rounded-lg text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#2563EB]"
        />
      </div>

      {/* Brand Selector Grid */}
      <section aria-label="Smartphone brands" className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-white">Supported Brands (11)</h2>
          {selectedBrandFilter !== 'All' && (
            <button
              type="button"
              onClick={() => setSelectedBrandFilter('All')}
              className="text-xs font-medium text-[#3B82F6] hover:text-blue-300"
            >
              Show All Brands
            </button>
          )}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
          {brandStats.map(({ brand, count }) => {
            const active = selectedBrandFilter === brand;
            return (
              <button
                key={brand}
                type="button"
                onClick={() => {
                  setSelectedBrandFilter(active ? 'All' : brand);
                  setViewMode('models');
                }}
                className={`p-3.5 rounded-xl border text-left transition-colors ${
                  active
                    ? 'border-[#2563EB] bg-[#2563EB]/15'
                    : 'border-zinc-800 bg-[#121216] hover:border-zinc-700'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <Smartphone className={`w-4 h-4 ${active ? 'text-[#3B82F6]' : 'text-zinc-400'}`} />
                  <span className="font-mono-num text-xs text-zinc-400">{count}</span>
                </div>
                <p className="font-display text-sm font-semibold text-white truncate">{brand}</p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Model Selector Grid with Physical CAD Specs */}
      <section aria-label="Phone models" className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-white">
            {selectedBrandFilter === 'All' ? 'All Models' : `${selectedBrandFilter} Models`} (
            {filteredModels.length})
          </h2>
          <span className="text-xs text-zinc-400">
            Selected: <strong className="text-white">{formatModelLabel(selectedModel.brand, selectedModel.name)}</strong>
          </span>
        </div>

        {filteredModels.length === 0 ? (
          <div className="p-10 text-center bg-[#121216] border border-zinc-800 rounded-xl text-sm text-zinc-400">
            No phone models matched your search. Try another brand or model name.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredModels.map((model) => {
              const isSelected = selectedModel.id === model.id;
              return (
                <div
                  key={model.id}
                  className={`p-5 rounded-xl border flex flex-col justify-between gap-4 transition-colors ${
                    isSelected
                      ? 'border-[#2563EB] bg-[#141724]'
                      : 'border-zinc-800 bg-[#121216] hover:border-zinc-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-1.5">
                      <p className="text-xs text-zinc-400">
                        {model.brand} · {model.year ?? 2024}
                      </p>
                      <h3 className="font-display text-lg font-semibold text-white">
                        {model.name}
                      </h3>
                      <div className="space-y-1 pt-2 text-xs text-zinc-400 font-mono-num">
                        <p>
                          Body: {model.widthMm} × {model.heightMm} × {model.thicknessMm} mm
                        </p>
                        <p>
                          Cutout: {model.cutoutType} ({model.cutoutW} × {model.cutoutH} mm)
                        </p>
                        <p className="text-zinc-200 font-semibold pt-1">
                          Base Case: {formatInr(model.basePriceInr)}
                        </p>
                      </div>
                    </div>
                    <div className="shrink-0">
                      <CutoutBlueprint model={model} />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 pt-3 border-t border-zinc-800/80">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedModel(model);
                        navigate('/studio');
                      }}
                      className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold rounded-lg transition-colors"
                    >
                      <Layers className="w-3.5 h-3.5" />
                      <span>{t.brands.startDesigning}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedModel(model);
                        navigate('/preview-3d');
                      }}
                      className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 bg-[#09090B] hover:bg-zinc-900 border border-zinc-700 text-zinc-200 text-xs font-semibold rounded-lg transition-colors"
                    >
                      <Box className="w-3.5 h-3.5 text-[#3B82F6]" />
                      <span>{t.brands.preview3d}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
