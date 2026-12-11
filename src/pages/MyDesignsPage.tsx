import { Box, Layers, Trash2 } from 'lucide-react';
import { deleteDoc, doc } from 'firebase/firestore';
import { useApp } from '../context/AppContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { ResilientImage } from '../components/ResilientImage';

export function MyDesignsPage() {
  const {
    t,
    user,
    myDesigns,
    phoneModels,
    setSelectedModel,
    setSelectedFinish,
    setStudioBgColor,
    setStudioLayers,
    setStudioExportDataUrl,
    refreshUserData,
    navigate,
    notify,
  } = useApp();

  if (!user) {
    return (
      <main className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="font-display text-2xl font-bold text-white">{t.designs.title}</h1>
        <p className="text-sm text-zinc-400">Sign in to view and manage your saved case designs.</p>
        <button
          type="button"
          onClick={() => navigate('/auth')}
          className="px-5 py-2.5 bg-[#2563EB] text-white text-xs font-semibold rounded-lg"
        >
          {t.nav.signIn}
        </button>
      </main>
    );
  }

  const handleDelete = async (designId: string) => {
    try {
      await deleteDoc(doc(db, 'designs', designId));
      await refreshUserData();
      notify('Design deleted.', 'info');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `designs/${designId}`);
    }
  };

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="border-b border-zinc-800 pb-6 flex items-center justify-between">
        <h1 className="font-display text-3xl font-bold text-white">{t.designs.title}</h1>
        <button
          type="button"
          onClick={() => navigate('/studio')}
          className="px-4 py-2 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold rounded-lg"
        >
          New Design
        </button>
      </div>

      {myDesigns.length === 0 ? (
        <div className="bg-[#121216] border border-zinc-800 rounded-xl p-12 text-center space-y-4">
          <p className="text-sm text-zinc-400">{t.designs.empty}</p>
          <button
            type="button"
            onClick={() => navigate('/studio')}
            className="px-5 py-2.5 bg-[#2563EB] text-white text-xs font-semibold rounded-lg"
          >
            Create First Case Design
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {myDesigns.map((design) => (
            <div
              key={design.id}
              className="bg-[#121216] border border-zinc-800 rounded-xl overflow-hidden flex flex-col justify-between"
            >
              <div className="aspect-[3/4] bg-[#09090B] overflow-hidden">
                <ResilientImage
                  src={design.thumbnailUrl}
                  alt={design.title}
                  fallbackTitle={design.title}
                  bgColor={design.bgColor}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-4 space-y-3">
                <div>
                  <p className="text-xs text-zinc-400">
                    {design.brand} {design.modelName} · {design.finish}
                  </p>
                  <h2 className="font-display text-base font-semibold text-white truncate">
                    {design.title}
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const found = phoneModels.find((m) => m.id === design.modelId);
                      if (found) setSelectedModel(found);
                      setSelectedFinish(design.finish);
                      setStudioBgColor(design.bgColor);
                      if (design.thumbnailUrl) {
                        setStudioLayers([
                          {
                            id: `loaded_${design.id}`,
                            type: 'image',
                            name: design.title,
                            x: 0.5,
                            y: 0.5,
                            width: 1,
                            height: 1,
                            rotation: 0,
                            opacity: 1,
                            visible: true,
                            locked: false,
                            src: design.thumbnailUrl,
                            cropX: 0.5,
                            cropY: 0.5,
                            cropScale: 1,
                          },
                        ]);
                        setStudioExportDataUrl(design.thumbnailUrl);
                      }
                      navigate('/studio');
                    }}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold rounded-lg"
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span>{t.designs.openEditor}</span>
                  </button>
                  <button
                    type="button"
                    aria-label={`Preview ${design.title} in 3D`}
                    onClick={() => {
                      const found = phoneModels.find((m) => m.id === design.modelId);
                      if (found) setSelectedModel(found);
                      setSelectedFinish(design.finish);
                      setStudioExportDataUrl(design.thumbnailUrl || null);
                      navigate('/preview-3d');
                    }}
                    className="p-2 bg-[#09090B] border border-zinc-700 hover:border-zinc-600 text-zinc-200 rounded-lg"
                  >
                    <Box className="w-3.5 h-3.5 text-[#3B82F6]" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${design.title}`}
                    onClick={() => handleDelete(design.id)}
                    className="p-2 bg-[#09090B] border border-zinc-700 hover:border-rose-700 text-zinc-400 hover:text-rose-400 rounded-lg"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
