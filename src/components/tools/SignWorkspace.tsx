import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Loader2,
  PenTool,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { Dropzone } from '../Dropzone';
import { PageCanvas } from '../PageCanvas';
import { SignaturePad } from '../SignaturePad';
import { LoadedPdfFile, SignaturePlacement, formatBytes } from '../../lib/pdf/types';
import { pdfEngine } from '../../lib/workers/workerClient';
import { triggerDownload } from '../../lib/pdf/pdfjs';

interface SignWorkspaceProps {
  file: LoadedPdfFile | null;
  isLoadingFiles: boolean;
  onSelectFile: (files: File[]) => void;
  onClear: () => void;
}

export const SignWorkspace: React.FC<SignWorkspaceProps> = ({
  file,
  isLoadingFiles,
  onSelectFile,
  onClear,
}) => {
  const [currentPage, setCurrentPage] = useState(1);
  const [placements, setPlacements] = useState<SignaturePlacement[]>([]);
  const [selectedPlacementId, setSelectedPlacementId] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [signedResult, setSignedResult] = useState<{ bytes: Uint8Array; fileName: string } | null>(
    null
  );
  const [error, setError] = useState<string | null>(null);

  const stageRef = useRef<HTMLDivElement>(null);
  const dragStateRef = useRef<{
    id: string;
    mode: 'move' | 'resize';
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
    aspect: number;
  } | null>(null);

  useEffect(() => {
    if (file) {
      setCurrentPage(1);
      setPlacements([]);
      setSelectedPlacementId(null);
      setSignedResult(null);
      setError(null);
    }
  }, [file?.id]);

  const addOverlayItem = (
    dataUrl: string,
    kind: 'signature' | 'date' | 'text',
    label: string
  ) => {
    const img = new Image();
    img.onload = () => {
      const stageRect = stageRef.current?.getBoundingClientRect();
      const stageAspect = stageRect ? stageRect.width / Math.max(1, stageRect.height) : 0.77;
      const imgAspect = img.width / Math.max(1, img.height);

      const widthNorm = kind === 'signature' ? 0.28 : 0.2;
      const heightNorm = Math.min(0.25, (widthNorm * stageAspect) / imgAspect);

      const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const offsetCount = placements.filter((p) => p.pageIndex === currentPage - 1).length;
      const newPlacement: SignaturePlacement = {
        id,
        pageIndex: currentPage - 1,
        dataUrl,
        kind,
        label,
        x: Math.min(0.66, 0.12 + offsetCount * 0.04),
        y: Math.min(0.75, kind === 'signature' ? 0.62 : 0.72 + offsetCount * 0.04),
        width: widthNorm,
        height: heightNorm,
      };
      setPlacements((prev) => [...prev, newPlacement]);
      setSelectedPlacementId(id);
      setSignedResult(null);
    };
    img.src = dataUrl;
  };

  const handlePointerDownItem = (
    e: React.PointerEvent,
    item: SignaturePlacement,
    mode: 'move' | 'resize'
  ) => {
    e.stopPropagation();
    e.preventDefault();
    setSelectedPlacementId(item.id);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);

    dragStateRef.current = {
      id: item.id,
      mode,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: item.x,
      origY: item.y,
      origW: item.width,
      origH: item.height,
      aspect: item.width / Math.max(0.001, item.height),
    };
  };

  const handlePointerMoveItem = (e: React.PointerEvent) => {
    const drag = dragStateRef.current;
    const stage = stageRef.current;
    if (!drag || !stage) return;

    const rect = stage.getBoundingClientRect();
    const dx = (e.clientX - drag.startClientX) / rect.width;
    const dy = (e.clientY - drag.startClientY) / rect.height;

    setPlacements((prev) =>
      prev.map((p) => {
        if (p.id !== drag.id) return p;
        if (drag.mode === 'move') {
          const nextX = Math.max(0, Math.min(1 - p.width, drag.origX + dx));
          const nextY = Math.max(0, Math.min(1 - p.height, drag.origY + dy));
          return { ...p, x: nextX, y: nextY };
        } else {
          const nextW = Math.max(0.08, Math.min(1 - p.x, drag.origW + dx));
          const nextH = nextW / drag.aspect;
          if (p.y + nextH > 1) return p;
          return { ...p, width: nextW, height: nextH };
        }
      })
    );
    setSignedResult(null);
  };

  const handlePointerUpItem = () => {
    dragStateRef.current = null;
  };

  const handleApplyAndDownload = async () => {
    if (!file) return;
    setError(null);
    setIsProcessing(true);
    try {
      const signedBytes = await pdfEngine.sign(file.bytes, placements);
      const outName = file.name.replace(/\.pdf$/i, '') + '_signed.pdf';
      setSignedResult({ bytes: signedBytes, fileName: outName });
      triggerDownload(signedBytes, outName);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign PDF.');
    } finally {
      setIsProcessing(false);
    }
  };

  if (!file) {
    return (
      <Dropzone
        title="Drop a PDF File to Sign"
        subtitle="Draw, type, or upload your signature and drag it directly onto any page."
        metaText="Exact coordinate embedding · Date & text stamps · Zero server uploads"
        multiple={false}
        isLoading={isLoadingFiles}
        onFilesSelected={onSelectFile}
      />
    );
  }

  const pagePlacements = placements.filter((p) => p.pageIndex === currentPage - 1);

  return (
    <div className="space-y-4 text-left">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#131815] px-4 py-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-zinc-100 truncate">{file.name}</p>
          <p className="text-xs text-zinc-400 font-mono-tabular">
            {file.pageCount} {file.pageCount === 1 ? 'page' : 'pages'} · {formatBytes(file.size)}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={currentPage <= 1}
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            aria-label="Previous page"
            className="p-1.5 rounded-lg border border-white/10 text-zinc-300 hover:bg-white/[0.06] disabled:opacity-35 transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-xs font-mono-tabular text-zinc-200 px-2">
            Page {currentPage} / {file.pageCount}
          </span>
          <button
            type="button"
            disabled={currentPage >= file.pageCount}
            onClick={() => setCurrentPage((p) => Math.min(file.pageCount, p + 1))}
            aria-label="Next page"
            className="p-1.5 rounded-lg border border-white/10 text-zinc-300 hover:bg-white/[0.06] disabled:opacity-35 transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={onClear}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/10 text-xs text-zinc-300 hover:bg-white/[0.05] transition-colors whitespace-nowrap"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Change PDF
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Interactive Page Stage */}
        <div className="lg:col-span-7 xl:col-span-8 rounded-2xl border border-white/[0.08] bg-[#0a0d0b] p-4 flex flex-col items-center">
          <div className="w-full flex flex-wrap items-center justify-between gap-2 mb-3 text-xs text-zinc-400">
            <span>Drag placed signatures to position · Pull corner handle to resize</span>
            {file.pageCount > 1 && (
              <div className="flex items-center gap-1">
                {Array.from({ length: file.pageCount }, (_, idx) => {
                  const hasSigOnPage = placements.some((p) => p.pageIndex === idx);
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setCurrentPage(idx + 1)}
                      className={`px-2 py-0.5 rounded text-[11px] font-mono-tabular transition-colors ${
                        currentPage === idx + 1
                          ? 'bg-emerald-500 text-zinc-950 font-semibold'
                          : hasSigOnPage
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/35'
                          : 'bg-white/[0.05] text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div
            ref={stageRef}
            onClick={() => setSelectedPlacementId(null)}
            className="relative inline-block select-none shadow-2xl rounded-md overflow-hidden"
          >
            <PageCanvas bytes={file.bytes} pageNumber={currentPage} targetWidth={620} />

            <div className="absolute inset-0">
              {pagePlacements.map((item) => {
                const isSelected = selectedPlacementId === item.id;
                return (
                  <div
                    key={item.id}
                    onPointerDown={(e) => handlePointerDownItem(e, item, 'move')}
                    onPointerMove={handlePointerMoveItem}
                    onPointerUp={handlePointerUpItem}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedPlacementId(item.id);
                    }}
                    style={{
                      left: `${item.x * 100}%`,
                      top: `${item.y * 100}%`,
                      width: `${item.width * 100}%`,
                      height: `${item.height * 100}%`,
                    }}
                    className={`absolute cursor-move touch-none group transition-shadow ${
                      isSelected
                        ? 'ring-2 ring-emerald-500 bg-emerald-500/5'
                        : 'hover:ring-1 hover:ring-emerald-400/60'
                    }`}
                  >
                    <img
                      src={item.dataUrl}
                      alt={item.label}
                      draggable={false}
                      className="w-full h-full object-contain pointer-events-none"
                    />

                    {isSelected && (
                      <>
                        <button
                          type="button"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.stopPropagation();
                            setPlacements((prev) => prev.filter((p) => p.id !== item.id));
                            setSelectedPlacementId(null);
                            setSignedResult(null);
                          }}
                          aria-label="Remove signature"
                          className="absolute -top-3 -right-3 w-6 h-6 rounded-full bg-zinc-900 border border-white/20 text-zinc-200 hover:text-rose-400 flex items-center justify-center shadow"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>

                        <div
                          onPointerDown={(e) => handlePointerDownItem(e, item, 'resize')}
                          onPointerMove={handlePointerMoveItem}
                          onPointerUp={handlePointerUpItem}
                          title="Drag to resize"
                          className="absolute -bottom-1.5 -right-1.5 w-3.5 h-3.5 rounded-sm bg-emerald-400 border border-zinc-950 cursor-nwse-resize shadow"
                        />
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Panel */}
        <div className="lg:col-span-5 xl:col-span-4 space-y-4">
          <div className="rounded-2xl border border-white/[0.08] bg-[#131815] p-4">
            <h3 className="text-sm font-semibold text-zinc-100 mb-3">
              Create Signature &amp; Stamps
            </h3>
            <SignaturePad
              onSignatureReady={(dataUrl, label) => addOverlayItem(dataUrl, 'signature', label)}
              onAddStamp={(dataUrl, kind, label) => addOverlayItem(dataUrl, kind, label)}
            />
          </div>

          {placements.length > 0 && (
            <div className="rounded-2xl border border-white/[0.08] bg-[#131815] p-4 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-zinc-200">
                  Placed Items ({placements.length})
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setPlacements([]);
                    setSignedResult(null);
                  }}
                  className="text-zinc-500 hover:text-zinc-200 transition-colors"
                >
                  Clear all
                </button>
              </div>
              <div className="divide-y divide-white/[0.06] max-h-36 overflow-y-auto">
                {placements.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between py-2 text-xs gap-2"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setCurrentPage(item.pageIndex + 1);
                        setSelectedPlacementId(item.id);
                      }}
                      className="text-left text-zinc-200 hover:text-emerald-300 truncate"
                    >
                      {item.label}{' '}
                      <span className="font-mono-tabular text-zinc-500">
                        (p.{item.pageIndex + 1})
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setPlacements((prev) => prev.filter((p) => p.id !== item.id))
                      }
                      aria-label={`Delete ${item.label}`}
                      className="text-zinc-500 hover:text-rose-400 p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-rose-500/35 bg-rose-950/30 px-4 py-3 text-xs text-rose-300">
              {error}
            </div>
          )}

          {signedResult && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-500/35 bg-emerald-950/35 px-4 py-3 text-xs text-emerald-200">
              <div className="flex items-center gap-2 min-w-0">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="truncate">{signedResult.fileName} ready</span>
              </div>
              <button
                type="button"
                onClick={() => triggerDownload(signedResult.bytes, signedResult.fileName)}
                className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-500 text-zinc-950 font-semibold hover:bg-emerald-400 shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                Save
              </button>
            </div>
          )}

          <button
            type="button"
            disabled={isProcessing || placements.length === 0}
            onClick={handleApplyAndDownload}
            className="w-full flex items-center justify-center gap-2 py-3 px-5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-semibold disabled:opacity-45 transition-colors"
          >
            {isProcessing ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <PenTool className="w-4 h-4" />
            )}
            Apply &amp; Download Signed PDF
          </button>
        </div>
      </div>
    </div>
  );
};
