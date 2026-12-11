import { useState } from 'react';
import { ArrowLeft, Box, Check, Layers, ShoppingBag } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { calculateCaseUnitPrice, formatInr } from '../utils/pricing';
import { ResilientImage } from '../components/ResilientImage';
import type { CaseFinish } from '../types/domain';

export function ProductDetailPage({ productId }: { productId: string }) {
  const {
    lang,
    t,
    products,
    phoneModels,
    selectedModel,
    setSelectedModel,
    selectedFinish,
    setSelectedFinish,
    pricingConfig,
    addToCart,
    navigate,
    setStudioLayers,
    setStudioExportDataUrl,
  } = useApp();

  const product = products.find((p) => p.id === productId) ?? products[0];
  const [qty, setQty] = useState(1);

  if (!product) {
    return (
      <main className="max-w-4xl mx-auto px-4 py-16 text-center space-y-4">
        <p className="text-zinc-400">Product not found.</p>
        <button
          type="button"
          onClick={() => navigate('/store')}
          className="px-4 py-2 bg-[#2563EB] text-white text-sm rounded-lg"
        >
          Back to Store
        </button>
      </main>
    );
  }

  const unitPrice = calculateCaseUnitPrice(
    selectedFinish,
    Math.max(product.priceInr, selectedModel.basePriceInr),
    pricingConfig,
  );

  const finishes: { id: CaseFinish; name: string; desc: string }[] = [
    { id: 'matte', name: 'Matte Polycarbonate', desc: 'Anti-fingerprint soft-touch grip' },
    { id: 'glossy', name: 'Glossy Hard Shell', desc: 'Vibrant color depth & clear coat' },
    { id: 'tempered-glass', name: '9H Tempered Glass', desc: 'Scratch-proof glass + TPU frame' },
    { id: 'magsafe-armor', name: 'MagSafe Armor', desc: 'Embedded N52 magnet ring + drop guard' },
  ];

  const handleCustomizeInStudio = () => {
    setStudioLayers([
      {
        id: `prod_art_${Date.now()}`,
        type: 'image',
        name: product.title,
        x: 0.5,
        y: 0.5,
        width: 1,
        height: 1,
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
        src: product.imageUrl,
        cropX: 0.5,
        cropY: 0.5,
        cropScale: 1,
      },
    ]);
    setStudioExportDataUrl(product.imageUrl);
    navigate('/studio');
  };

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
      <button
        type="button"
        onClick={() => navigate('/store')}
        className="inline-flex items-center gap-2 text-xs font-medium text-zinc-400 hover:text-white mb-6"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Store</span>
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Left Sticky Gallery */}
        <div className="lg:col-span-6 lg:sticky lg:top-24">
          <div className="aspect-[3/4] max-h-[620px] w-full rounded-xl overflow-hidden border border-zinc-800 bg-[#121216]">
            <ResilientImage
              src={product.imageUrl}
              alt={product.title}
              className="w-full h-full object-cover"
              fallbackTitle={product.title}
            />
          </div>
        </div>

        {/* Right Contiguous Purchase Module */}
        <div className="lg:col-span-6 bg-[#121216] border border-zinc-800 rounded-xl p-6 sm:p-8 space-y-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs text-zinc-400">
              <span>{product.category}</span>
              <span aria-hidden="true">·</span>
              <span>{product.material}</span>
              <span aria-hidden="true">·</span>
              <span className={product.inStock ? 'text-emerald-400' : 'text-rose-400'}>
                {product.inStock ? t.store.inStock : t.store.outOfStock}
              </span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
              {lang === 'ta' && product.titleTa ? product.titleTa : product.title}
            </h1>
            <p className="text-sm text-zinc-400 leading-relaxed">
              {lang === 'ta' && product.descriptionTa ? product.descriptionTa : product.description}
            </p>
          </div>

          <div className="flex items-baseline gap-3 py-4 border-y border-zinc-800">
            <span className="font-mono-num text-3xl font-bold text-white">
              {formatInr(unitPrice)}
            </span>
            {product.compareAtInr && (
              <span className="font-mono-num text-sm text-zinc-500 line-through">
                {formatInr(product.compareAtInr)}
              </span>
            )}
            <span className="text-xs text-zinc-400">Inclusive of GST</span>
          </div>

          {/* Model Selector */}
          <div className="space-y-2">
            <label htmlFor="pdp-model" className="block text-xs font-semibold text-zinc-300">
              Phone Model ({selectedModel.widthMm} × {selectedModel.heightMm} mm)
            </label>
            <select
              id="pdp-model"
              value={selectedModel.id}
              onChange={(e) => {
                const found = phoneModels.find((m) => m.id === e.target.value);
                if (found) setSelectedModel(found);
              }}
              className="w-full px-3.5 py-2.5 bg-[#09090B] border border-zinc-700 rounded-lg text-sm text-white focus:outline-none focus:border-[#2563EB]"
            >
              {phoneModels.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.brand} — {m.name}
                </option>
              ))}
            </select>
          </div>

          {/* Finish Selector */}
          <div className="space-y-2">
            <span className="block text-xs font-semibold text-zinc-300">
              {t.studio.finishLabel}
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {finishes.map((f) => {
                const active = selectedFinish === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setSelectedFinish(f.id)}
                    className={`p-3 rounded-lg border text-left transition-colors ${
                      active
                        ? 'border-[#2563EB] bg-[#2563EB]/15'
                        : 'border-zinc-800 bg-[#09090B] hover:border-zinc-700'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-white">{f.name}</span>
                      {active && <Check className="w-3.5 h-3.5 text-[#3B82F6]" />}
                    </div>
                    <p className="text-xs text-zinc-400 mt-0.5">{f.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quantity & Actions */}
          <div className="space-y-3 pt-2">
            <div className="flex items-center gap-3">
              <div className="inline-flex items-center border border-zinc-700 rounded-lg bg-[#09090B]">
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  className="px-3 py-2 text-sm text-zinc-300 hover:text-white"
                >
                  −
                </button>
                <span className="px-3 py-2 font-mono-num text-sm text-white">{qty}</span>
                <button
                  type="button"
                  aria-label="Increase quantity"
                  onClick={() => setQty((q) => Math.min(10, q + 1))}
                  className="px-3 py-2 text-sm text-zinc-300 hover:text-white"
                >
                  +
                </button>
              </div>

              <button
                type="button"
                disabled={!product.inStock}
                onClick={() => {
                  addToCart({
                    productId: product.id,
                    title: product.title,
                    brand: selectedModel.brand,
                    modelId: selectedModel.id,
                    modelName: selectedModel.name,
                    finish: selectedFinish,
                    unitPriceInr: unitPrice,
                    quantity: qty,
                    previewImage: product.imageUrl,
                  });
                  navigate('/cart');
                }}
                className="flex-1 inline-flex items-center justify-center gap-2 py-3 px-5 bg-[#2563EB] hover:bg-[#1D4ED8] disabled:bg-zinc-800 text-white text-sm font-semibold rounded-lg transition-colors"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>{t.store.addToCart}</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={handleCustomizeInStudio}
                className="inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-[#09090B] hover:bg-zinc-900 border border-zinc-700 text-zinc-200 text-xs font-semibold rounded-lg transition-colors"
              >
                <Layers className="w-4 h-4 text-[#3B82F6]" />
                <span>Add Custom Text in Studio</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setStudioExportDataUrl(product.imageUrl);
                  navigate('/preview-3d');
                }}
                className="inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-[#09090B] hover:bg-zinc-900 border border-zinc-700 text-zinc-200 text-xs font-semibold rounded-lg transition-colors"
              >
                <Box className="w-4 h-4 text-[#3B82F6]" />
                <span>{t.nav.preview3d}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
