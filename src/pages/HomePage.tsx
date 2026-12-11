import { ArrowRight, Box, Layers, ShieldCheck, Sparkles, Smartphone } from 'lucide-react';
import { HERO_IMAGE_URL } from '../data/catalogSeed';
import { useApp } from '../context/AppContext';
import { formatInr, formatModelLabel } from '../utils/pricing';
import { ResilientImage } from '../components/ResilientImage';

export function HomePage() {
  const { lang, t, navigate, products, templates, selectedModel, applyTemplateToStudio } = useApp();

  const featuredProducts = products.slice(0, 4);
  const featuredTemplates = templates.slice(0, 3);

  return (
    <main className="bg-[#09090B]">
      {/* Hero Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-10 pb-14 lg:pt-14 lg:pb-18">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-between py-2 space-y-8">
            <div className="space-y-5">
              <p className="text-xs font-medium tracking-wider text-[#3B82F6]">
                {t.hero.eyebrow}
              </p>
              <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-white leading-[1.1] text-balance max-w-2xl">
                {t.hero.title}
              </h1>
              <p className="text-base text-zinc-400 leading-relaxed max-w-xl">
                {t.hero.subtitle}
              </p>
            </div>

            <div className="space-y-6">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => navigate('/studio')}
                  className="inline-flex items-center gap-2 px-6 py-3.5 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap"
                >
                  <Layers className="w-4 h-4" />
                  <span>{t.hero.ctaPrimary}</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/ai-generator')}
                  className="inline-flex items-center gap-2 px-6 py-3.5 bg-[#121216] hover:bg-zinc-800 text-white border border-zinc-800 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap"
                >
                  <Sparkles className="w-4 h-4 text-[#3B82F6]" />
                  <span>{t.hero.ctaSecondary}</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-zinc-400 pt-2 border-t border-zinc-800/80">
                <span>Active Device: <strong className="text-zinc-200">{formatModelLabel(selectedModel.brand, selectedModel.name)}</strong></span>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => navigate('/brands')}
                  className="text-[#3B82F6] hover:text-blue-400 font-medium"
                >
                  Switch Phone Model
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => navigate('/pricing')}
                  className="text-zinc-300 hover:text-white font-medium"
                >
                  {t.nav.pricing}
                </button>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-full min-h-[300px] lg:min-h-[440px] rounded-xl overflow-hidden border border-zinc-800 bg-[#121216]">
              <ResilientImage
                src={HERO_IMAGE_URL}
                alt="RAJA CASE STUDIO matte black and electric blue custom smartphone cases"
                className="w-full h-full object-cover"
                fallbackTitle="RAJA CASE STUDIO"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent pointer-events-none" />
              <div className="absolute bottom-5 left-5 right-5 flex items-end justify-between gap-4">
                <div>
                  <p className="text-xs text-zinc-300">Precision UV &amp; 9H Tempered Glass</p>
                  <p className="font-display text-lg font-semibold text-white">
                    Custom Fit · Starting {formatInr(499)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/preview-3d')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white text-zinc-950 hover:bg-zinc-200 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap"
                >
                  <Box className="w-3.5 h-3.5" />
                  <span>{t.nav.preview3d}</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Full-Width Key Strip Below Hero Split */}
        <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-4 border-t border-zinc-800/80 pt-6">
          <div className="flex items-center gap-3 px-4 py-3 bg-[#121216] border border-zinc-800/80 rounded-lg">
            <Smartphone className="w-5 h-5 text-[#3B82F6] shrink-0" />
            <span className="text-sm font-medium text-zinc-200">{t.hero.statModels}</span>
          </div>
          <div className="flex items-center gap-3 px-4 py-3 bg-[#121216] border border-zinc-800/80 rounded-lg">
            <ShieldCheck className="w-5 h-5 text-[#3B82F6] shrink-0" />
            <span className="text-sm font-medium text-zinc-200">{t.hero.statFinish}</span>
          </div>
          <div className="flex items-center gap-3 px-4 py-3 bg-[#121216] border border-zinc-800/80 rounded-lg">
            <Box className="w-5 h-5 text-[#3B82F6] shrink-0" />
            <span className="text-sm font-medium text-zinc-200">{t.hero.statShipping}</span>
          </div>
        </div>
      </section>

      {/* Featured Products */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-14 border-t border-zinc-900">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div className="space-y-1.5">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
              {t.home.featuredTitle}
            </h2>
            <p className="text-sm text-zinc-400 max-w-xl">{t.home.featuredSub}</p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/store')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#3B82F6] hover:text-blue-400 transition-colors whitespace-nowrap"
          >
            <span>{t.home.browseStore}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {featuredProducts.map((product) => (
            <div
              key={product.id}
              className="group bg-[#121216] border border-zinc-800/90 rounded-xl overflow-hidden flex flex-col hover:border-zinc-700 transition-transform duration-200 hover:-translate-y-0.5"
            >
              <div className="aspect-[3/4] bg-[#18181B] overflow-hidden">
                <ResilientImage
                  src={product.imageUrl}
                  alt={product.title}
                  className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                  fallbackTitle={product.title}
                />
              </div>
              <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs text-zinc-400">
                    <span>{product.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{product.finish}</span>
                  </div>
                  <h3 className="font-display text-base font-semibold text-white">
                    {lang === 'ta' && product.titleTa ? product.titleTa : product.title}
                  </h3>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-zinc-800/70">
                  <div className="flex items-baseline gap-2">
                    <span className="font-mono-num text-base font-semibold text-white">
                      {formatInr(product.priceInr)}
                    </span>
                    {product.compareAtInr && (
                      <span className="font-mono-num text-xs text-zinc-500 line-through">
                        {formatInr(product.compareAtInr)}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate(`/product/${product.id}`)}
                    className="text-xs font-semibold text-[#3B82F6] hover:text-blue-300"
                  >
                    {t.store.viewDetails}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 4-Step Craftsmanship Workflow */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-14 border-t border-zinc-900">
        <h2 className="font-display text-2xl sm:text-3xl font-bold text-white mb-8">
          {t.home.workflowTitle}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            { title: t.home.step1Title, desc: t.home.step1Desc, action: () => navigate('/brands') },
            { title: t.home.step2Title, desc: t.home.step2Desc, action: () => navigate('/studio') },
            { title: t.home.step3Title, desc: t.home.step3Desc, action: () => navigate('/preview-3d') },
            { title: t.home.step4Title, desc: t.home.step4Desc, action: () => navigate('/store') },
          ].map((step) => (
            <button
              key={step.title}
              type="button"
              onClick={step.action}
              className="text-left p-5 bg-[#121216] border border-zinc-800/80 hover:border-[#2563EB]/60 rounded-xl space-y-2 transition-colors"
            >
              <h3 className="font-display text-base font-semibold text-white">{step.title}</h3>
              <p className="text-sm text-zinc-400 leading-relaxed">{step.desc}</p>
            </button>
          ))}
        </div>
      </section>

      {/* Templates Preview */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-14 border-t border-zinc-900">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div className="space-y-1.5">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
              {t.home.templatesTitle}
            </h2>
            <p className="text-sm text-zinc-400">{t.home.templatesSub}</p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/templates')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#3B82F6] hover:text-blue-400 whitespace-nowrap"
          >
            <span>{t.home.viewTemplates}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {featuredTemplates.map((tpl) => (
            <div
              key={tpl.id}
              className="bg-[#121216] border border-zinc-800/90 rounded-xl overflow-hidden flex flex-col"
            >
              <div className="aspect-[4/3] overflow-hidden bg-zinc-900">
                <ResilientImage
                  src={tpl.previewUrl}
                  alt={tpl.title}
                  fallbackTitle={tpl.headlineText || tpl.title}
                  bgColor={tpl.bgColor}
                  accentColor={tpl.accentColor}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-4 flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs text-zinc-400">{tpl.category}</p>
                  <h3 className="font-display text-base font-semibold text-white">
                    {lang === 'ta' && tpl.titleTa ? tpl.titleTa : tpl.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => applyTemplateToStudio(tpl)}
                  className="px-3.5 py-2 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap"
                >
                  Customize
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
