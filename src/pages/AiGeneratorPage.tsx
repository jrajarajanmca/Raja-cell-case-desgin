import React, { useState } from 'react';
import {
  AlertCircle,
  Box,
  Layers,
  RefreshCw,
  Save,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { useApp } from '../context/AppContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { ResilientImage } from '../components/ResilientImage';

const STYLE_PRESETS = [
  'Anime',
  'Nature',
  'Luxury',
  'Spiritual',
  'Abstract',
  'Gaming',
  'Photography',
  'Tamil Typography',
  'Minimalist',
] as const;

export function AiGeneratorPage() {
  const {
    lang,
    t,
    user,
    selectedModel,
    selectedFinish,
    applyAiImageToStudio,
    setStudioExportDataUrl,
    refreshUserData,
    navigate,
    notify,
  } = useApp();

  const [prompt, setPrompt] = useState(
    'Minimalist Chola bronze lion emblem with electric cobalt geometric lines on obsidian matte texture',
  );
  const [stylePreset, setStylePreset] = useState<string>('Tamil Typography');
  const [loading, setLoading] = useState(false);
  const [assisting, setAssisting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [generatedUrl, setGeneratedUrl] = useState<string | null>(null);
  const [modelUsed, setModelUsed] = useState<string>('gemini-3.1-flash-lite-image');

  const logGeneration = async (status: 'succeeded' | 'failed', usedModel: string) => {
    if (!user || !user.emailVerified) return;
    const genId = `gen_${Date.now()}`;
    const path = 'aiGenerations';
    try {
      await setDoc(doc(db, path, genId), {
        id: genId,
        ownerId: user.uid,
        prompt: prompt.trim().slice(0, 500),
        stylePreset,
        modelUsed: usedModel,
        status,
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  };

  const handleRefinePrompt = async () => {
    if (prompt.trim().length < 2) {
      setErrorMsg('Enter a short idea first to refine with AI.');
      return;
    }
    setAssisting(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/ai/prompt-assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idea: prompt, stylePreset, lang }),
      });
      const data = (await res.json()) as { refinedPrompt?: string; error?: string };
      if (!res.ok || !data.refinedPrompt) {
        setErrorMsg(data.error || 'Could not refine prompt.');
        return;
      }
      setPrompt(data.refinedPrompt);
      notify('Prompt refined for print-ready cover art.', 'success');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Network error refining prompt.');
    } finally {
      setAssisting(false);
    }
  };

  const handleGenerate = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (prompt.trim().length < 3) {
      setErrorMsg('Please enter at least 3 characters describing your artwork.');
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/ai/generate-cover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: prompt.trim(),
          stylePreset,
          aspectRatio: '3:4',
        }),
      });
      const data = (await res.json()) as {
        imageUrl?: string;
        modelUsed?: string;
        error?: string;
      };
      if (!res.ok || !data.imageUrl) {
        setErrorMsg(data.error || 'Image generation failed.');
        await logGeneration('failed', 'gemini-3.1-flash-lite-image');
        return;
      }

      setGeneratedUrl(data.imageUrl);
      setModelUsed(data.modelUsed || 'gemini-3.1-flash-lite-image');
      await logGeneration('succeeded', data.modelUsed || 'gemini-3.1-flash-lite-image');
      notify('AI cover artwork generated.', 'success');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to connect to AI server.');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveAiDesign = async () => {
    if (!generatedUrl) return;
    if (!user) {
      notify('Please sign in to save AI artwork to My Designs.', 'info');
      navigate('/auth');
      return;
    }
    const designId = `ai_${Date.now()}`;
    const path = 'designs';
    try {
      await setDoc(doc(db, path, designId), {
        id: designId,
        ownerId: user.uid,
        title: `${stylePreset} AI Cover`,
        modelId: selectedModel.id,
        modelName: selectedModel.name,
        brand: selectedModel.brand,
        finish: selectedFinish,
        bgColor: '#09090B',
        thumbnailUrl: generatedUrl.slice(0, 340000),
        layersCount: 1,
        sourceType: 'ai',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await refreshUserData();
      notify('Saved AI cover to My Designs.', 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  };

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="border-b border-zinc-800 pb-6 space-y-2">
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-white">{t.ai.title}</h1>
        <p className="text-sm text-zinc-400 max-w-2xl">{t.ai.subtitle}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Controls */}
        <form
          onSubmit={handleGenerate}
          className="lg:col-span-6 bg-[#121216] border border-zinc-800 rounded-xl p-6 space-y-6"
        >
          <div className="space-y-2.5">
            <span className="block text-xs font-semibold text-zinc-300">{t.ai.styleLabel}</span>
            <div className="grid grid-cols-3 gap-2">
              {STYLE_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setStylePreset(preset)}
                  className={`px-3 py-2 text-xs font-medium rounded-lg border text-center transition-colors ${
                    stylePreset === preset
                      ? 'border-[#2563EB] bg-[#2563EB]/20 text-white'
                      : 'border-zinc-800 bg-[#09090B] text-zinc-400 hover:text-white'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label htmlFor="ai-prompt" className="text-xs font-semibold text-zinc-300">
                {t.ai.promptLabel}
              </label>
              <button
                type="button"
                disabled={assisting}
                onClick={handleRefinePrompt}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#3B82F6] hover:text-blue-300 disabled:opacity-50"
              >
                <Wand2 className="w-3.5 h-3.5" />
                <span>{assisting ? 'Refining...' : t.ai.enhanceBtn}</span>
              </button>
            </div>
            <textarea
              id="ai-prompt"
              rows={4}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder={t.ai.promptPlaceholder}
              className="w-full p-3.5 bg-[#09090B] border border-zinc-700 rounded-lg text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#2563EB]"
            />
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="p-4 rounded-lg bg-rose-950/50 border border-rose-800/80 flex items-start gap-3 text-xs text-rose-200 leading-relaxed"
            >
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={loading}
              className="flex-1 inline-flex items-center justify-center gap-2 py-3 px-5 bg-[#2563EB] hover:bg-[#1D4ED8] disabled:bg-zinc-800 text-white text-sm font-semibold rounded-lg transition-colors"
            >
              <Sparkles className="w-4 h-4" />
              <span>{loading ? 'Generating Artwork...' : t.ai.generateBtn}</span>
            </button>
            {generatedUrl && (
              <button
                type="button"
                disabled={loading}
                onClick={() => handleGenerate()}
                className="inline-flex items-center gap-1.5 py-3 px-4 bg-[#09090B] border border-zinc-700 hover:border-zinc-600 text-zinc-200 text-sm font-medium rounded-lg"
              >
                <RefreshCw className="w-4 h-4" />
                <span>{t.ai.regenerateBtn}</span>
              </button>
            )}
          </div>
        </form>

        {/* Right Preview */}
        <div className="lg:col-span-6 bg-[#121216] border border-zinc-800 rounded-xl p-6 flex flex-col items-center justify-center space-y-6">
          <div className="w-full max-w-[320px] aspect-[3/4] rounded-2xl overflow-hidden border border-zinc-700 bg-[#09090B]">
            {loading ? (
              <div className="w-full h-full flex flex-col items-center justify-center gap-3 text-zinc-400 text-sm">
                <RefreshCw className="w-7 h-7 text-[#3B82F6] animate-spin" />
                <span>Generating cover artwork...</span>
              </div>
            ) : (
              <ResilientImage
                src={generatedUrl}
                alt="AI Generated Smartphone Case Artwork"
                fallbackTitle={`${stylePreset} Preview Ready`}
                bgColor="#09090B"
                accentColor="#2563EB"
                className="w-full h-full object-cover"
              />
            )}
          </div>

          {generatedUrl && (
            <div className="w-full space-y-3">
              <p className="text-xs text-zinc-400 text-center">
                Generated with {modelUsed} · Ready for {selectedModel.brand} {selectedModel.name}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onClick={() => applyAiImageToStudio(generatedUrl, `${stylePreset} AI`)}
                  className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold rounded-lg"
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>{t.ai.sendToStudio}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStudioExportDataUrl(generatedUrl);
                    navigate('/preview-3d');
                  }}
                  className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 bg-[#09090B] border border-zinc-700 hover:border-zinc-600 text-zinc-200 text-xs font-semibold rounded-lg"
                >
                  <Box className="w-3.5 h-3.5 text-[#3B82F6]" />
                  <span>{t.ai.sendTo3d}</span>
                </button>
                <button
                  type="button"
                  onClick={handleSaveAiDesign}
                  className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 bg-[#09090B] border border-zinc-700 hover:border-zinc-600 text-zinc-200 text-xs font-semibold rounded-lg"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{t.ai.saveToDesigns}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
