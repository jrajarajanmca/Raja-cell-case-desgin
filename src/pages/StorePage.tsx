import { useMemo, useState } from 'react';
import { ShoppingBag, Smartphone } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { calculateCaseUnitPrice, formatInr, formatModelLabel } from '../utils/pricing';
import { ResilientImage } from '../components/ResilientImage';
import type { CaseFinish } from '../types/domain';

export function StorePage() {
  const {
    lang,
    t,
    products,
    selectedModel,
    selectedFinish,
    setSelectedFinish,
    pricingConfig,
    addToCart,
    navigate,
  } = useApp();

  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const categories = useMemo(
    () => ['All', ...Array.from(new Set(products.map((p) => p.category)))],
    [products],
  );

  const filtered = useMemo(
    () =>
      categoryFilter === 'All'
        ? products
        : products.filter((p) => p.category === categoryFilter),
    [products, categoryFilter],
  );

  const finishes: { id: CaseFinish; label: string }[] = [
    { id: 'matte', label: 'Matte Soft-Touch' },
    { id: 'glossy', label: 'Glossy Hard Shell' },
    { id: 'tempered-glass', label: '9H Tempered Glass' },
    { id: 'magsafe-armor', label: 'MagSafe Armor' },
  ];

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-zinc-800 pb-6">
        <div className="space-y-2">
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-white">
            {t.store.title}
          </h1>
          <p className="text-sm text-zinc-400 max-w-2xl">{t.store.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/brands')}
            className="inline-flex items-center gap-2 px-3.5 py-2 bg-[#121216] border border-zinc-800 hover:border-zinc-700 rounded-lg text-xs font-medium text-zinc-200"
          >
            <Smartphone className="w-4 h-4 text-[#3B82F6]" />
            <span>
              {formatModelLabel(selectedModel.brand, selectedModel.name)}
            </span>
            <span className="text-[#3B82F6]">Change</span>
          </button>
        </div>
      </div>

      {/* Category & Finish Filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#121216] border border-zinc-800 rounded-lg w-fit">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                categoryFilter === cat
                  ? 'bg-[#2563EB] text-white'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              {cat === 'All' ? t.store.all : cat}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-zinc-400">Preview Finish:</span>
          {finishes.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setSelectedFinish(f.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                selectedFinish === f.id
                  ? 'border-[#2563EB] bg-[#2563EB]/15 text-white'
                  : 'border-zinc-800 bg-[#121216] text-zinc-400 hover:text-white'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Product Grid */}
      {filtered.length === 0 ? (
        <div className="p-12 text-center bg-[#121216] border border-zinc-800 rounded-xl text-sm text-zinc-400">
          No cases match this category.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {filtered.map((product) => {
            const dynamicPrice = calculateCaseUnitPrice(
              selectedFinish,
              Math.max(product.priceInr, selectedModel.basePriceInr),
              pricingConfig,
            );
            return (
              <div
                key={product.id}
                className="bg-[#121216] border border-zinc-800 rounded-xl overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <div className="aspect-[3/4] bg-[#18181B] overflow-hidden">
                    <ResilientImage
                      src={product.imageUrl}
                      alt={product.title}
                      className="w-full h-full object-cover"
                      fallbackTitle={product.title}
                    />
                  </div>
                  <div className="p-4 space-y-1.5">
                    <div className="flex items-center gap-2 text-xs text-zinc-400">
                      <span>{product.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{product.inStock ? t.store.inStock : t.store.outOfStock}</span>
                    </div>
                    <h2 className="font-display text-base font-semibold text-white">
                      {lang === 'ta' && product.titleTa ? product.titleTa : product.title}
                    </h2>
                    <p className="text-xs text-zinc-400 line-clamp-2">
                      {lang === 'ta' && product.descriptionTa
                        ? product.descriptionTa
                        : product.description}
                    </p>
                  </div>
                </div>

                <div className="p-4 pt-0 space-y-3">
                  <div className="flex items-baseline justify-between pt-3 border-t border-zinc-800/80">
                    <span className="font-mono-num text-lg font-bold text-white">
                      {formatInr(dynamicPrice)}
                    </span>
                    <button
                      type="button"
                      onClick={() => navigate(`/product/${product.id}`)}
                      className="text-xs font-medium text-[#3B82F6] hover:text-blue-300"
                    >
                      {t.store.viewDetails}
                    </button>
                  </div>
                  <button
                    type="button"
                    disabled={!product.inStock}
                    onClick={() =>
                      addToCart({
                        productId: product.id,
                        title: product.title,
                        brand: selectedModel.brand,
                        modelId: selectedModel.id,
                        modelName: selectedModel.name,
                        finish: selectedFinish,
                        unitPriceInr: dynamicPrice,
                        quantity: 1,
                        previewImage: product.imageUrl,
                      })
                    }
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-[#2563EB] hover:bg-[#1D4ED8] disabled:bg-zinc-800 disabled:text-zinc-500 text-white text-xs font-semibold rounded-lg transition-colors"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>{t.store.addToCart}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </main>
  );
}
