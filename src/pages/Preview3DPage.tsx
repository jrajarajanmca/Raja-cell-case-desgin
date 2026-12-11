import { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Layers, RotateCcw, ShoppingBag } from 'lucide-react';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { useApp } from '../context/AppContext';
import { Case3DViewport, type LightingPreset } from '../components/Case3DViewport';
import { renderStudioToCanvas } from '../utils/canvasRenderer';
import { calculateCaseUnitPrice, formatInr, formatModelLabel } from '../utils/pricing';
import type { CaseFinish } from '../types/domain';

export function Preview3DPage() {
  const {
    t,
    phoneModels,
    selectedModel,
    setSelectedModel,
    selectedFinish,
    setSelectedFinish,
    studioBgColor,
    studioLayers,
    studioExportDataUrl,
    setStudioExportDataUrl,
    pricingConfig,
    addToCart,
    navigate,
  } = useApp();

  const [lighting, setLighting] = useState<LightingPreset>('studio');
  const [controlsCollapsed, setControlsCollapsed] = useState(false);
  const controlsRef = useRef<OrbitControlsImpl | null>(null);

  // Ensure a crisp artwork texture is generated from active studio layers if none exported yet
  useEffect(() => {
    if (studioExportDataUrl) return;
    const canvas = document.createElement('canvas');
    void renderStudioToCanvas(canvas, selectedModel, studioBgColor, studioLayers, 960).then(
      (url) => {
        if (url) setStudioExportDataUrl(url);
      },
    );
  }, [studioExportDataUrl, selectedModel, studioBgColor, studioLayers, setStudioExportDataUrl]);

  const unitPrice = calculateCaseUnitPrice(selectedFinish, selectedModel.basePriceInr, pricingConfig);

  const handleResetCamera = () => {
    controlsRef.current?.reset();
  };

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
      <div className="relative h-[calc(100vh-8rem)] min-h-[580px]">
        {/* Top Minimal Header Badge */}
        <div className="absolute top-4 left-4 right-4 z-10 flex flex-wrap items-center justify-between gap-3 pointer-events-none">
          <div className="bg-[#09090B]/90 border border-zinc-800 rounded-xl px-4 py-2.5 pointer-events-auto">
            <h1 className="font-display text-base sm:text-lg font-bold text-white">
              {formatModelLabel(selectedModel.brand, selectedModel.name)} — 3D Inspection
            </h1>
            <p className="text-xs text-zinc-400 font-mono-num">
              {selectedModel.widthMm} × {selectedModel.heightMm} × {selectedModel.thicknessMm} mm ·{' '}
              {selectedModel.cutoutType} cutout
            </p>
          </div>

          <div className="flex items-center gap-2 pointer-events-auto">
            <button
              type="button"
              onClick={() => navigate('/studio')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#09090B]/90 hover:bg-zinc-900 border border-zinc-700 text-xs font-semibold text-white rounded-lg"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>{t.preview3d.backToStudio}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                addToCart({
                  title: `Custom ${selectedModel.name} Case`,
                  brand: selectedModel.brand,
                  modelId: selectedModel.id,
                  modelName: selectedModel.name,
                  finish: selectedFinish,
                  unitPriceInr: unitPrice,
                  quantity: 1,
                  previewImage: studioExportDataUrl || undefined,
                });
                navigate('/cart');
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#2563EB] hover:bg-[#1D4ED8] text-xs font-semibold text-white rounded-lg"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>
                {t.preview3d.orderThisCase} · {formatInr(unitPrice)}
              </span>
            </button>
          </div>
        </div>

        {/* Unobstructed Central 3D Canvas */}
        <Case3DViewport
          model={selectedModel}
          finish={selectedFinish}
          artworkUrl={studioExportDataUrl}
          lightingPreset={lighting}
          controlsRef={controlsRef}
        />

        {/* Collapsible Bottom Dock */}
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10 w-[min(880px,94%)] flex flex-col items-center">
          <button
            type="button"
            onClick={() => setControlsCollapsed((c) => !c)}
            className="mb-1.5 inline-flex items-center gap-1.5 px-3 py-1 bg-[#121216] border border-zinc-800 rounded-t-lg text-[11px] font-medium text-zinc-300 hover:text-white"
          >
            {controlsCollapsed ? (
              <>
                <ChevronUp className="w-3.5 h-3.5" />
                <span>Show 3D Controls</span>
              </>
            ) : (
              <>
                <ChevronDown className="w-3.5 h-3.5" />
                <span>Hide Controls</span>
              </>
            )}
          </button>

          {!controlsCollapsed && (
            <div className="w-full bg-[#121216]/95 border border-zinc-800 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <label htmlFor="preview3d-model" className="text-xs text-zinc-400">
                  Phone
                </label>
                <select
                  id="preview3d-model"
                  value={selectedModel.id}
                  onChange={(e) => {
                    const found = phoneModels.find((m) => m.id === e.target.value);
                    if (found) setSelectedModel(found);
                  }}
                  className="px-2.5 py-1.5 bg-[#09090B] border border-zinc-700 rounded-md text-xs text-white"
                >
                  {phoneModels.map((m) => (
                    <option key={m.id} value={m.id}>
                      {formatModelLabel(m.brand, m.name)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-1.5">
                {(['matte', 'glossy', 'tempered-glass', 'magsafe-armor'] as CaseFinish[]).map(
                  (f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setSelectedFinish(f)}
                      className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                        selectedFinish === f
                          ? 'bg-[#2563EB] text-white'
                          : 'bg-[#09090B] text-zinc-400 hover:text-white border border-zinc-800'
                      }`}
                    >
                      {f === 'tempered-glass'
                        ? '9H Glass'
                        : f === 'magsafe-armor'
                          ? 'MagSafe'
                          : f.charAt(0).toUpperCase() + f.slice(1)}
                    </button>
                  ),
                )}
              </div>

              <div className="flex items-center gap-1.5">
                {(['studio', 'warm', 'cobalt'] as LightingPreset[]).map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setLighting(preset)}
                    className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      lighting === preset
                        ? 'bg-zinc-200 text-zinc-950'
                        : 'bg-[#09090B] text-zinc-400 hover:text-white border border-zinc-800'
                    }`}
                  >
                    {preset.charAt(0).toUpperCase() + preset.slice(1)} Light
                  </button>
                ))}
                <button
                  type="button"
                  onClick={handleResetCamera}
                  aria-label={t.preview3d.resetCamera}
                  className="p-1.5 bg-[#09090B] border border-zinc-800 hover:border-zinc-700 text-zinc-300 hover:text-white rounded-md"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
