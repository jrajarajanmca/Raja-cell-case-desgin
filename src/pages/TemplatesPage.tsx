import { useMemo, useState } from 'react';
import { Layers } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatModelLabel } from '../utils/pricing';
import { ResilientImage } from '../components/ResilientImage';

export function TemplatesPage() {
  const { lang, templates, applyTemplateToStudio, selectedModel } = useApp();
  const [category, setCategory] = useState('All');

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(templates.filter((t) => t.isActive).map((t) => t.category)))],
    [templates],
  );

  const visible = useMemo(
    () =>
      templates.filter(
        (tpl) => tpl.isActive && (category === 'All' || tpl.category === category),
      ),
    [templates, category],
  );

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-zinc-800 pb-6">
        <div className="space-y-2">
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-white">
            {lang === 'ta' ? 'வடிவமைப்பு மாதிரிகள்' : 'Design Templates'}
          </h1>
          <p className="text-sm text-zinc-400">
            Target phone: <strong className="text-zinc-200">{formatModelLabel(selectedModel.brand, selectedModel.name)}</strong> · Click any template to edit layers, Tamil/English typography, and finishes.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1 p-1 bg-[#121216] border border-zinc-800 rounded-lg w-fit">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors ${
              category === cat ? 'bg-[#2563EB] text-white' : 'text-zinc-400 hover:text-white'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {visible.map((tpl) => (
          <div
            key={tpl.id}
            className="bg-[#121216] border border-zinc-800 rounded-xl overflow-hidden flex flex-col justify-between"
          >
            <div className="aspect-[3/4] relative overflow-hidden" style={{ backgroundColor: tpl.bgColor }}>
              {tpl.previewUrl ? (
                <ResilientImage
                  src={tpl.previewUrl}
                  alt={tpl.title}
                  className="w-full h-full object-cover"
                  fallbackTitle={tpl.headlineText || tpl.title}
                  bgColor={tpl.bgColor}
                  accentColor={tpl.accentColor}
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center">
                  <div
                    className="w-16 h-1 rounded-full mb-6"
                    style={{ backgroundColor: tpl.accentColor }}
                  />
                  <p
                    className="font-display text-2xl font-bold"
                    style={{ color: tpl.bgColor === '#FAFAFA' ? '#09090B' : '#FAFAFA' }}
                  >
                    {tpl.headlineText || tpl.title}
                  </p>
                  {tpl.subText && (
                    <p className="text-xs mt-2 tracking-widest" style={{ color: tpl.accentColor }}>
                      {tpl.subText}
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="p-4 flex items-center justify-between gap-4 border-t border-zinc-800">
              <div>
                <p className="text-xs text-zinc-400">{tpl.category}</p>
                <h2 className="font-display text-base font-semibold text-white">
                  {lang === 'ta' && tpl.titleTa ? tpl.titleTa : tpl.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => applyTemplateToStudio(tpl)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap"
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Use Template</span>
              </button>
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}
