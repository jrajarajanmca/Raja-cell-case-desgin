import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Box,
  Download,
  Eye,
  EyeOff,
  ImagePlus,
  Lock,
  Redo2,
  Save,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Trash2,
  Type,
  Undo2,
  Unlock,
} from 'lucide-react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { ref as storageRef, uploadString, getDownloadURL } from 'firebase/storage';
import { useApp } from '../context/AppContext';
import { db, handleFirestoreError, OperationType, storage } from '../lib/firebase';
import type { CaseFinish, StudioLayer } from '../types/domain';
import { calculateCaseUnitPrice, formatInr, formatModelLabel } from '../utils/pricing';
import { optimizeUploadedImage, renderStudioToCanvas } from '../utils/canvasRenderer';
import {
  clampLayerTransform,
  createHistoryState,
  getCaseCanvasDimensions,
  pushHistory,
  redoHistory,
  reorderLayer,
  undoHistory,
} from '../utils/studioMath';

const BACKGROUNDS = [
  { id: '#09090B', label: 'Obsidian' },
  { id: '#FAFAFA', label: 'Ivory White' },
  { id: '#1D4ED8', label: 'Electric Blue' },
  { id: '#18181B', label: 'Graphite' },
  { id: 'gradient:#09090B:#1D4ED8', label: 'Midnight Blue' },
  { id: 'gradient:#111827:#3B82F6', label: 'Cobalt Slate' },
  { id: 'gradient:#0F172A:#0284C7', label: 'Ocean Ink' },
  { id: 'gradient:#1E1B4B:#312E81', label: 'Indigo Night' },
];

const FONTS = [
  { id: 'Outfit', label: 'Outfit (Display)' },
  { id: 'Noto Sans Tamil', label: 'Noto Sans Tamil (தமிழ்)' },
  { id: 'Noto Serif Tamil', label: 'Noto Serif Tamil (தமிழ்)' },
  { id: 'Playfair Display', label: 'Playfair Display (Serif)' },
  { id: 'DM Sans', label: 'DM Sans (Clean)' },
  { id: 'JetBrains Mono', label: 'JetBrains Mono (Code)' },
];

const TAMIL_PHRASES = [
  'யாதும் ஊரே யாவரும் கேளிர்',
  'தமிழ் வாழ்க',
  'அன்பே சிவம்',
  'வெற்றி நமதே',
  'சென்னை · CHENNAI',
];

const STICKERS = [
  { kind: 'star', label: 'Star' },
  { kind: 'crown', label: 'Crown' },
  { kind: 'crest', label: 'Lotus Crest' },
  { kind: 'bolt', label: 'Volt' },
  { kind: 'ring', label: 'Orbit Ring' },
  { kind: 'diamond', label: 'Gem' },
];

export function StudioEditorPage() {
  const {
    t,
    user,
    phoneModels,
    selectedModel,
    setSelectedModel,
    selectedFinish,
    setSelectedFinish,
    studioBgColor,
    setStudioBgColor,
    studioLayers,
    setStudioLayers,
    setStudioExportDataUrl,
    pricingConfig,
    addToCart,
    refreshUserData,
    navigate,
    notify,
  } = useApp();

  const [history, setHistory] = useState(() => createHistoryState(studioLayers));
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(
    studioLayers[0]?.id ?? null,
  );
  const [activeToolTab, setActiveToolTab] = useState<'text' | 'image' | 'sticker' | 'bg' | 'layers'>(
    'text',
  );
  const [newTextInput, setNewTextInput] = useState('');
  const [projectTitle, setProjectTitle] = useState('My Custom Case');
  const [saving, setSaving] = useState(false);

  const stageRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dragStateRef = useRef<{
    mode: 'move' | 'resize';
    layerId: string;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
  } | null>(null);

  // Keep history in sync if external template/AI image replaced layers
  useEffect(() => {
    if (studioLayers !== history.present) {
      setHistory(createHistoryState(studioLayers));
      setSelectedLayerId(studioLayers[studioLayers.length - 1]?.id ?? null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [studioLayers]);

  const commitLayers = useCallback(
    (next: StudioLayer[]) => {
      const clamped = next.map(clampLayerTransform);
      setHistory((prev) => pushHistory(prev, clamped));
      setStudioLayers(clamped);
    },
    [setStudioLayers],
  );

  const updateLayerLive = useCallback(
    (id: string, patch: Partial<StudioLayer>) => {
      const next = history.present.map((l) =>
        l.id === id ? clampLayerTransform({ ...l, ...patch }) : l,
      );
      setHistory((prev) => ({ ...prev, present: next }));
      setStudioLayers(next);
    },
    [history.present, setStudioLayers],
  );

  const selectedLayer = useMemo(
    () => history.present.find((l) => l.id === selectedLayerId) ?? null,
    [history.present, selectedLayerId],
  );

  const canvasDims = useMemo(() => getCaseCanvasDimensions(selectedModel, 540), [selectedModel]);
  const unitPrice = calculateCaseUnitPrice(selectedFinish, selectedModel.basePriceInr, pricingConfig);

  const handleUndo = () => {
    const next = undoHistory(history);
    setHistory(next);
    setStudioLayers(next.present);
  };

  const handleRedo = () => {
    const next = redoHistory(history);
    setHistory(next);
    setStudioLayers(next.present);
  };

  const handleAddText = (customText?: string) => {
    const content = (customText ?? newTextInput).trim() || 'RAJA CASE';
    const isTamil = /[\u0B80-\u0BFF]/.test(content);
    const layer: StudioLayer = {
      id: `txt_${Date.now()}`,
      type: 'text',
      name: content.slice(0, 18),
      x: 0.5,
      y: 0.55,
      width: 0.72,
      height: 0.14,
      rotation: 0,
      opacity: 1,
      visible: true,
      locked: false,
      text: content,
      fontFamily: isTamil ? 'Noto Sans Tamil' : 'Outfit',
      fontSize: 34,
      fontWeight: 700,
      color: studioBgColor === '#FAFAFA' ? '#09090B' : '#FAFAFA',
      textAlign: 'center',
    };
    commitLayers([...history.present, layer]);
    setSelectedLayerId(layer.id);
    if (!customText) setNewTextInput('');
  };

  const handleAddSticker = (kind: string, label: string) => {
    const layer: StudioLayer = {
      id: `stk_${Date.now()}`,
      type: 'sticker',
      name: label,
      x: 0.5,
      y: 0.45,
      width: 0.28,
      height: 0.14,
      rotation: 0,
      opacity: 1,
      visible: true,
      locked: false,
      stickerKind: kind,
      stickerColor: '#3B82F6',
    };
    commitLayers([...history.present, layer]);
    setSelectedLayerId(layer.id);
  };

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const optimizedDataUrl = await optimizeUploadedImage(file, 1400);
      const layer: StudioLayer = {
        id: `img_${Date.now()}`,
        type: 'image',
        name: file.name.slice(0, 20),
        x: 0.5,
        y: 0.5,
        width: 0.85,
        height: 0.55,
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
        src: optimizedDataUrl,
        cropX: 0.5,
        cropY: 0.5,
        cropScale: 1,
      };
      commitLayers([...history.present, layer]);
      setSelectedLayerId(layer.id);
      notify('Image optimized and added to canvas.', 'success');
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Could not load image.', 'error');
    } finally {
      e.target.value = '';
    }
  };

  // Pointer drag/resize inside canvas
  const handlePointerDown = (
    e: React.PointerEvent,
    layer: StudioLayer,
    mode: 'move' | 'resize',
  ) => {
    e.stopPropagation();
    setSelectedLayerId(layer.id);
    if (layer.locked) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragStateRef.current = {
      mode,
      layerId: layer.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: layer.x,
      origY: layer.y,
      origW: layer.width,
      origH: layer.height,
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const drag = dragStateRef.current;
    const rect = stageRef.current?.getBoundingClientRect();
    if (!drag || !rect) return;
    const dx = (e.clientX - drag.startClientX) / rect.width;
    const dy = (e.clientY - drag.startClientY) / rect.height;

    if (drag.mode === 'move') {
      updateLayerLive(drag.layerId, { x: drag.origX + dx, y: drag.origY + dy });
    } else {
      updateLayerLive(drag.layerId, {
        width: Math.max(0.1, drag.origW + dx * 1.5),
        height: Math.max(0.06, drag.origH + dy * 1.5),
      });
    }
  };

  const handlePointerUp = () => {
    if (dragStateRef.current) {
      dragStateRef.current = null;
      setHistory((prev) => pushHistory(prev, history.present));
    }
  };

  const generateCompositePng = async (heightPx = 1200): Promise<string> => {
    const offscreen = document.createElement('canvas');
    const url = await renderStudioToCanvas(
      offscreen,
      selectedModel,
      studioBgColor,
      history.present,
      heightPx,
    );
    setStudioExportDataUrl(url);
    return url;
  };

  const handleExportPng = async () => {
    const url = await generateCompositePng(1600);
    if (!url) return;
    const link = document.createElement('a');
    link.href = url;
    link.download = `${selectedModel.id}_raja_case.png`;
    link.click();
    notify('Exported high-resolution PNG.', 'success');
  };

  const handleOpen3D = async () => {
    await generateCompositePng(1024);
    navigate('/preview-3d');
  };

  const handleSaveProject = async () => {
    if (!user) {
      notify('Please sign in to save projects to your cloud library.', 'info');
      navigate('/auth');
      return;
    }
    setSaving(true);
    try {
      const thumbUrl = await generateCompositePng(560);
      const designId = `dsn_${Date.now()}`;
      let storagePath = '';
      let finalThumb = thumbUrl;

      // Attempt Firebase Storage upload; fall back cleanly to compact JPEG thumbnail in Firestore
      try {
        const sRef = storageRef(storage, `designs/${user.uid}/${designId}.png`);
        await uploadString(sRef, thumbUrl, 'data_url');
        finalThumb = await getDownloadURL(sRef);
        storagePath = `designs/${user.uid}/${designId}.png`;
      } catch {
        // Keep compact data URL <= 320KB
        if (finalThumb.length > 300000) {
          const smallUrl = await generateCompositePng(360);
          finalThumb = smallUrl.slice(0, 300000);
        }
      }

      const path = 'designs';
      try {
        await setDoc(doc(db, path, designId), {
          id: designId,
          ownerId: user.uid,
          title: projectTitle.trim() || `${selectedModel.name} Cover`,
          modelId: selectedModel.id,
          modelName: selectedModel.name,
          brand: selectedModel.brand,
          finish: selectedFinish,
          bgColor: studioBgColor.slice(0, 30),
          thumbnailUrl: finalThumb,
          ...(storagePath ? { storagePath } : {}),
          layersCount: history.present.length,
          sourceType: 'studio',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }

      await refreshUserData();
      notify('Project saved to My Designs.', 'success');
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Save failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleAddCaseToCart = async () => {
    const preview = await generateCompositePng(720);
    addToCart({
      title: projectTitle.trim() || `Custom ${selectedModel.name} Case`,
      brand: selectedModel.brand,
      modelId: selectedModel.id,
      modelName: selectedModel.name,
      finish: selectedFinish,
      unitPriceInr: unitPrice,
      quantity: 1,
      previewImage: preview,
    });
    navigate('/cart');
  };

  // Compute proportional camera cutout overlay
  const cutoutStyle = {
    left: `${(selectedModel.cutoutX / selectedModel.widthMm) * 100}%`,
    top: `${(selectedModel.cutoutY / selectedModel.heightMm) * 100}%`,
    width: `${(selectedModel.cutoutW / selectedModel.widthMm) * 100}%`,
    height: `${(selectedModel.cutoutH / selectedModel.heightMm) * 100}%`,
    borderRadius:
      selectedModel.cutoutType === 'circle-island'
        ? '9999px'
        : `${((selectedModel.cutoutRadius ?? 6) / selectedModel.widthMm) * canvasDims.width}px`,
  };

  const stageBgStyle = studioBgColor.startsWith('gradient:')
    ? {
        background: `linear-gradient(135deg, ${studioBgColor.split(':')[1]}, ${studioBgColor.split(':')[2]})`,
      }
    : { backgroundColor: studioBgColor };

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Studio Top Toolbar */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 bg-[#121216] border border-zinc-800 rounded-xl p-3.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <input
            type="text"
            value={projectTitle}
            onChange={(e) => setProjectTitle(e.target.value)}
            aria-label="Project title"
            className="px-3 py-1.5 bg-[#09090B] border border-zinc-700 rounded-lg text-sm font-semibold text-white w-40 focus:outline-none focus:border-[#2563EB]"
          />
          <select
            aria-label="Select smartphone model"
            value={selectedModel.id}
            onChange={(e) => {
              const found = phoneModels.find((m) => m.id === e.target.value);
              if (found) setSelectedModel(found);
            }}
            className="px-2.5 py-1.5 bg-[#09090B] border border-zinc-700 rounded-lg text-xs text-zinc-200 max-w-[215px] focus:outline-none focus:border-[#2563EB]"
          >
            {phoneModels.map((m) => (
              <option key={m.id} value={m.id}>
                {formatModelLabel(m.brand, m.name)} ({m.widthMm}×{m.heightMm}mm)
              </option>
            ))}
          </select>

          <select
            aria-label="Select case material and finish"
            value={selectedFinish}
            onChange={(e) => setSelectedFinish(e.target.value as CaseFinish)}
            className="px-2.5 py-1.5 bg-[#09090B] border border-zinc-700 rounded-lg text-xs text-zinc-200 focus:outline-none focus:border-[#2563EB]"
          >
            <option value="matte">Matte Polycarbonate</option>
            <option value="glossy">Glossy Hard Shell</option>
            <option value="tempered-glass">9H Tempered Glass</option>
            <option value="magsafe-armor">MagSafe Armor</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleUndo}
            disabled={history.past.length === 0}
            aria-label={t.studio.undo}
            className="p-2 bg-[#09090B] border border-zinc-800 hover:border-zinc-700 disabled:opacity-40 rounded-lg text-zinc-200"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={history.future.length === 0}
            aria-label={t.studio.redo}
            className="p-2 bg-[#09090B] border border-zinc-800 hover:border-zinc-700 disabled:opacity-40 rounded-lg text-zinc-200"
          >
            <Redo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleSaveProject}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#09090B] border border-zinc-700 hover:border-zinc-600 rounded-lg text-xs font-medium text-white"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'Saving...' : t.studio.saveDesign}</span>
          </button>
          <button
            type="button"
            onClick={handleExportPng}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#09090B] border border-zinc-700 hover:border-zinc-600 rounded-lg text-xs font-medium text-white"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{t.studio.exportPng}</span>
          </button>
          <button
            type="button"
            onClick={handleOpen3D}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-zinc-800 hover:bg-zinc-700 rounded-lg text-xs font-semibold text-white"
          >
            <Box className="w-3.5 h-3.5 text-[#3B82F6]" />
            <span>{t.studio.open3d}</span>
          </button>
          <button
            type="button"
            onClick={handleAddCaseToCart}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg text-xs font-semibold text-white"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>
              {t.studio.addToCart} · {formatInr(unitPrice)}
            </span>
          </button>
        </div>
      </div>

      {/* Main 3-Column Studio Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Tool Panel */}
        <aside className="lg:col-span-4 bg-[#121216] border border-zinc-800 rounded-xl p-4 space-y-5">
          <div className="grid grid-cols-5 gap-1 p-1 bg-[#09090B] border border-zinc-800 rounded-lg">
            {[
              { id: 'text', label: 'Text', icon: Type },
              { id: 'image', label: 'Photo', icon: ImagePlus },
              { id: 'sticker', label: 'Stickers', icon: Sparkles },
              { id: 'bg', label: 'Fill', icon: Smartphone },
              { id: 'layers', label: 'Layers', icon: Box },
            ].map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveToolTab(tab.id as typeof activeToolTab)}
                  className={`flex flex-col items-center justify-center py-2 px-1 rounded-md text-[11px] font-medium transition-colors ${
                    activeToolTab === tab.id
                      ? 'bg-[#2563EB] text-white'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 mb-1" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {activeToolTab === 'text' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <label htmlFor="studio-text-input" className="text-xs font-semibold text-zinc-300">
                  Add Tamil or English Text
                </label>
                <div className="flex gap-2">
                  <input
                    id="studio-text-input"
                    type="text"
                    value={newTextInput}
                    onChange={(e) => setNewTextInput(e.target.value)}
                    placeholder={t.studio.textPlaceholder}
                    className="flex-1 px-3 py-2 bg-[#09090B] border border-zinc-700 rounded-lg text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#2563EB]"
                  />
                  <button
                    type="button"
                    onClick={() => handleAddText()}
                    className="px-4 py-2 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold rounded-lg"
                  >
                    Add
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-zinc-400">{t.studio.tamilQuickPhrases}</p>
                <div className="flex flex-wrap gap-2">
                  {TAMIL_PHRASES.map((phrase) => (
                    <button
                      key={phrase}
                      type="button"
                      onClick={() => handleAddText(phrase)}
                      className="px-2.5 py-1.5 bg-[#09090B] hover:bg-zinc-800 border border-zinc-800 rounded-md text-xs text-zinc-200"
                    >
                      {phrase}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeToolTab === 'image' && (
            <div className="space-y-4">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleUploadFile}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full py-8 border border-dashed border-zinc-700 hover:border-[#2563EB] rounded-xl flex flex-col items-center justify-center gap-2 text-zinc-300 hover:text-white transition-colors"
              >
                <ImagePlus className="w-6 h-6 text-[#3B82F6]" />
                <span className="text-sm font-semibold">{t.studio.uploadImage}</span>
                <span className="text-xs text-zinc-500">PNG, JPG, WebP · Auto-optimized</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('/ai-generator')}
                className="w-full py-2.5 px-4 bg-[#09090B] border border-zinc-700 hover:border-zinc-600 rounded-lg text-xs font-medium text-zinc-200 flex items-center justify-center gap-2"
              >
                <Sparkles className="w-4 h-4 text-[#3B82F6]" />
                <span>Generate AI Artwork Instead</span>
              </button>
            </div>
          )}

          {activeToolTab === 'sticker' && (
            <div className="grid grid-cols-3 gap-2.5">
              {STICKERS.map((s) => (
                <button
                  key={s.kind}
                  type="button"
                  onClick={() => handleAddSticker(s.kind, s.label)}
                  className="p-3 bg-[#09090B] hover:bg-zinc-800 border border-zinc-800 rounded-lg text-xs font-medium text-zinc-200"
                >
                  {s.label}
                </button>
              ))}
            </div>
          )}

          {activeToolTab === 'bg' && (
            <div className="grid grid-cols-2 gap-2.5">
              {BACKGROUNDS.map((bg) => (
                <button
                  key={bg.id}
                  type="button"
                  onClick={() => setStudioBgColor(bg.id)}
                  className={`p-2.5 rounded-lg border flex items-center gap-2.5 text-left ${
                    studioBgColor === bg.id
                      ? 'border-[#2563EB] bg-[#2563EB]/15'
                      : 'border-zinc-800 bg-[#09090B]'
                  }`}
                >
                  <span
                    className="w-5 h-5 rounded-md border border-zinc-700 shrink-0"
                    style={
                      bg.id.startsWith('gradient:')
                        ? {
                            background: `linear-gradient(135deg, ${bg.id.split(':')[1]}, ${bg.id.split(':')[2]})`,
                          }
                        : { backgroundColor: bg.id }
                    }
                  />
                  <span className="text-xs text-zinc-200 truncate">{bg.label}</span>
                </button>
              ))}
            </div>
          )}

          {activeToolTab === 'layers' && (
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {history.present.length === 0 ? (
                <p className="text-xs text-zinc-500 text-center py-6">No layers yet.</p>
              ) : (
                [...history.present].reverse().map((layer) => (
                  <div
                    key={layer.id}
                    className={`p-2.5 rounded-lg border flex items-center justify-between gap-2 ${
                      selectedLayerId === layer.id
                        ? 'border-[#2563EB] bg-[#2563EB]/10'
                        : 'border-zinc-800 bg-[#09090B]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedLayerId(layer.id)}
                      className="flex-1 text-left text-xs font-medium text-zinc-200 truncate"
                    >
                      {layer.name}
                    </button>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label={`Move ${layer.name} up`}
                        onClick={() => commitLayers(reorderLayer(history.present, layer.id, 'up'))}
                        className="p-1 text-zinc-400 hover:text-white"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Move ${layer.name} down`}
                        onClick={() => commitLayers(reorderLayer(history.present, layer.id, 'down'))}
                        className="p-1 text-zinc-400 hover:text-white"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Toggle visibility for ${layer.name}`}
                        onClick={() => updateLayerLive(layer.id, { visible: !layer.visible })}
                        className="p-1 text-zinc-400 hover:text-white"
                      >
                        {layer.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        aria-label={`Toggle lock for ${layer.name}`}
                        onClick={() => updateLayerLive(layer.id, { locked: !layer.locked })}
                        className="p-1 text-zinc-400 hover:text-white"
                      >
                        {layer.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${layer.name}`}
                        onClick={() =>
                          commitLayers(history.present.filter((item) => item.id !== layer.id))
                        }
                        className="p-1 text-zinc-400 hover:text-rose-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* Selected Layer Inspector */}
          {selectedLayer && (
            <div className="pt-4 border-t border-zinc-800 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-white">
                  Editing: {selectedLayer.name}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    commitLayers(history.present.filter((l) => l.id !== selectedLayer.id));
                    setSelectedLayerId(null);
                  }}
                  className="text-xs text-rose-400 hover:text-rose-300"
                >
                  Delete Layer
                </button>
              </div>

              {selectedLayer.type === 'text' && (
                <>
                  <input
                    type="text"
                    value={selectedLayer.text || ''}
                    onChange={(e) => updateLayerLive(selectedLayer.id, { text: e.target.value })}
                    aria-label="Edit selected text content"
                    className="w-full px-3 py-1.5 bg-[#09090B] border border-zinc-700 rounded-lg text-sm text-white"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      aria-label="Font family"
                      value={selectedLayer.fontFamily || 'Outfit'}
                      onChange={(e) =>
                        updateLayerLive(selectedLayer.id, { fontFamily: e.target.value })
                      }
                      className="px-2.5 py-1.5 bg-[#09090B] border border-zinc-700 rounded-lg text-xs text-white"
                    >
                      {FONTS.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.label}
                        </option>
                      ))}
                    </select>
                    <input
                      type="color"
                      aria-label="Text color"
                      value={selectedLayer.color || '#FAFAFA'}
                      onChange={(e) => updateLayerLive(selectedLayer.id, { color: e.target.value })}
                      className="w-full h-8 bg-[#09090B] border border-zinc-700 rounded-lg cursor-pointer"
                    />
                  </div>
                  <label className="block text-xs text-zinc-400">
                    Font Size ({selectedLayer.fontSize ?? 34}px)
                    <input
                      type="range"
                      min={14}
                      max={84}
                      value={selectedLayer.fontSize ?? 34}
                      onChange={(e) =>
                        updateLayerLive(selectedLayer.id, { fontSize: Number(e.target.value) })
                      }
                      className="w-full accent-[#2563EB]"
                    />
                  </label>
                </>
              )}

              {selectedLayer.type === 'image' && (
                <>
                  <label className="block text-xs text-zinc-400">
                    Crop Zoom ({(selectedLayer.cropScale ?? 1).toFixed(2)}×)
                    <input
                      type="range"
                      min={1}
                      max={2.5}
                      step={0.05}
                      value={selectedLayer.cropScale ?? 1}
                      onChange={(e) =>
                        updateLayerLive(selectedLayer.id, { cropScale: Number(e.target.value) })
                      }
                      className="w-full accent-[#2563EB]"
                    />
                  </label>
                  <label className="block text-xs text-zinc-400">
                    Crop Pan X
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.02}
                      value={selectedLayer.cropX ?? 0.5}
                      onChange={(e) =>
                        updateLayerLive(selectedLayer.id, { cropX: Number(e.target.value) })
                      }
                      className="w-full accent-[#2563EB]"
                    />
                  </label>
                </>
              )}

              {selectedLayer.type === 'sticker' && (
                <label className="block text-xs text-zinc-400">
                  Sticker Color
                  <input
                    type="color"
                    value={selectedLayer.stickerColor || '#3B82F6'}
                    onChange={(e) =>
                      updateLayerLive(selectedLayer.id, { stickerColor: e.target.value })
                    }
                    className="w-full h-8 mt-1 bg-[#09090B] border border-zinc-700 rounded-lg cursor-pointer"
                  />
                </label>
              )}

              <div className="grid grid-cols-2 gap-3">
                <label className="block text-xs text-zinc-400">
                  Rotate ({Math.round(selectedLayer.rotation)}°)
                  <input
                    type="range"
                    min={-180}
                    max={180}
                    value={selectedLayer.rotation}
                    onChange={(e) =>
                      updateLayerLive(selectedLayer.id, { rotation: Number(e.target.value) })
                    }
                    className="w-full accent-[#2563EB]"
                  />
                </label>
                <label className="block text-xs text-zinc-400">
                  Opacity ({Math.round(selectedLayer.opacity * 100)}%)
                  <input
                    type="range"
                    min={0.1}
                    max={1}
                    step={0.05}
                    value={selectedLayer.opacity}
                    onChange={(e) =>
                      updateLayerLive(selectedLayer.id, { opacity: Number(e.target.value) })
                    }
                    className="w-full accent-[#2563EB]"
                  />
                </label>
              </div>
            </div>
          )}
        </aside>

        {/* Center Interactive Phone Case Canvas */}
        <section className="lg:col-span-8 flex flex-col items-center justify-center bg-[#121216] border border-zinc-800 rounded-xl p-6 sm:p-10 min-h-[640px]">
          <div className="text-xs text-zinc-400 mb-4 flex items-center gap-3">
            <span className="font-mono-num">
              {formatModelLabel(selectedModel.brand, selectedModel.name)} · {selectedModel.widthMm} ×{' '}
              {selectedModel.heightMm} mm
            </span>
            <span aria-hidden="true">·</span>
            <span>Drag elements or use resize handle</span>
          </div>

          <div
            ref={stageRef}
            data-testid="studio-canvas-stage"
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onClick={() => setSelectedLayerId(null)}
            className="relative overflow-hidden shadow-2xl border-2 border-zinc-700 select-none touch-none"
            style={{
              width: `${canvasDims.width}px`,
              height: `${canvasDims.height}px`,
              borderRadius: `${(selectedModel.cornerRadiusMm / selectedModel.widthMm) * canvasDims.width}px`,
              ...stageBgStyle,
            }}
          >
            {/* Interactive Layers */}
            {history.present.map((layer) => {
              if (!layer.visible) return null;
              const isSelected = selectedLayerId === layer.id;
              return (
                <div
                  key={layer.id}
                  onPointerDown={(e) => handlePointerDown(e, layer, 'move')}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedLayerId(layer.id);
                  }}
                  className={`absolute cursor-move ${
                    isSelected ? 'ring-2 ring-[#3B82F6]' : 'hover:ring-1 hover:ring-white/40'
                  }`}
                  style={{
                    left: `${layer.x * 100}%`,
                    top: `${layer.y * 100}%`,
                    width: `${layer.width * 100}%`,
                    height: `${layer.height * 100}%`,
                    opacity: layer.opacity,
                    transform: `translate(-50%, -50%) rotate(${layer.rotation}deg)`,
                  }}
                >
                  {layer.type === 'image' && layer.src && (
                    <div className="w-full h-full overflow-hidden">
                      <img
                        src={layer.src}
                        alt={layer.name}
                        draggable={false}
                        className="w-full h-full object-cover pointer-events-none"
                        style={{
                          transform: `scale(${layer.cropScale ?? 1})`,
                          objectPosition: `${(layer.cropX ?? 0.5) * 100}% ${(layer.cropY ?? 0.5) * 100}%`,
                        }}
                      />
                    </div>
                  )}

                  {layer.type === 'text' && (
                    <div
                      className="w-full h-full flex items-center justify-center text-center leading-tight pointer-events-none px-1"
                      style={{
                        fontFamily: `"${layer.fontFamily || 'Outfit'}", "Noto Sans Tamil", sans-serif`,
                        fontSize: `${Math.round(((layer.fontSize ?? 34) / 600) * canvasDims.width)}px`,
                        fontWeight: layer.fontWeight ?? 700,
                        color: layer.color || '#FAFAFA',
                      }}
                    >
                      {layer.text}
                    </div>
                  )}

                  {layer.type === 'sticker' && (
                    <div className="w-full h-full flex items-center justify-center pointer-events-none">
                      <svg viewBox="-50 -50 100 100" className="w-full h-full">
                        {layer.stickerKind === 'star' && (
                          <polygon
                            points="0,-42 10,-14 40,-14 16,5 25,35 0,17 -25,35 -16,5 -40,-14 -10,-14"
                            fill={layer.stickerColor || '#3B82F6'}
                          />
                        )}
                        {layer.stickerKind === 'crown' && (
                          <polygon
                            points="-40,28 -40,-20 -18,5 0,-32 18,5 40,-20 40,28"
                            fill={layer.stickerColor || '#3B82F6'}
                          />
                        )}
                        {layer.stickerKind === 'bolt' && (
                          <polygon
                            points="8,-42 -24,4 0,4 -8,42 24,-4 0,-4"
                            fill={layer.stickerColor || '#3B82F6'}
                          />
                        )}
                        {layer.stickerKind === 'ring' && (
                          <>
                            <circle
                              cx="0"
                              cy="0"
                              r="36"
                              fill="none"
                              stroke={layer.stickerColor || '#3B82F6'}
                              strokeWidth="5"
                            />
                            <circle
                              cx="0"
                              cy="0"
                              r="22"
                              fill="none"
                              stroke={layer.stickerColor || '#3B82F6'}
                              strokeWidth="4"
                            />
                          </>
                        )}
                        {(layer.stickerKind === 'crest' || layer.stickerKind === 'diamond') && (
                          <polygon
                            points="0,-42 32,0 0,42 -32,0"
                            fill={layer.stickerColor || '#3B82F6'}
                          />
                        )}
                      </svg>
                    </div>
                  )}

                  {isSelected && !layer.locked && (
                    <button
                      type="button"
                      aria-label={`Resize ${layer.name}`}
                      onPointerDown={(e) => handlePointerDown(e, layer, 'resize')}
                      className="absolute -bottom-2 -right-2 w-4 h-4 rounded-full bg-[#2563EB] border-2 border-white cursor-nwse-resize"
                    />
                  )}
                </div>
              );
            })}

            {/* Model-Specific Camera Cutout Overlay */}
            <div
              className="absolute bg-[#09090B]/95 border-2 border-zinc-700 pointer-events-none shadow-inner flex items-center justify-center"
              style={cutoutStyle}
            >
              <span className="text-[9px] font-mono-num text-zinc-500 uppercase tracking-wider">
                CAM
              </span>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
