import React, { useMemo, useState } from 'react';
import { CheckCircle2, Download, Layers, Loader2, RotateCcw } from 'lucide-react';
import { Dropzone } from '../Dropzone';
import { FileList } from '../FileList';
import { LoadedPdfFile, formatBytes, parsePageRange } from '../../lib/pdf/types';
import { pdfEngine } from '../../lib/workers/workerClient';
import { triggerDownload } from '../../lib/pdf/pdfjs';

interface MergeWorkspaceProps {
  files: LoadedPdfFile[];
  isLoadingFiles: boolean;
  onAddFiles: (files: File[]) => void;
  onMoveFile: (from: number, to: number) => void;
  onRemoveFile: (id: string) => void;
  onPageRangeChange: (id: string, range: string) => void;
  onClearAll: () => void;
}

export const MergeWorkspace: React.FC<MergeWorkspaceProps> = ({
  files,
  isLoadingFiles,
  onAddFiles,
  onMoveFile,
  onRemoveFile,
  onPageRangeChange,
  onClearAll,
}) => {
  const [outputName, setOutputName] = useState('merged_document.pdf');
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mergedResult, setMergedResult] = useState<{
    bytes: Uint8Array;
    fileName: string;
    totalPages: number;
  } | null>(null);

  const selectedPageCount = useMemo(() => {
    return files.reduce((sum, f) => {
      const matched = parsePageRange(f.pageRange ?? 'all', f.pageCount);
      return sum + matched.length;
    }, 0);
  }, [files]);

  const totalInputBytes = useMemo(
    () => files.reduce((sum, f) => sum + f.size, 0),
    [files]
  );

  const handleMerge = async () => {
    setError(null);
    setIsProcessing(true);
    try {
      const outBytes = await pdfEngine.merge(
        files.map((f) => ({
          name: f.name,
          bytes: f.bytes,
          pageRange: f.pageRange,
        }))
      );
      const cleanName = outputName.trim().endsWith('.pdf')
        ? outputName.trim()
        : `${outputName.trim() || 'merged_document'}.pdf`;

      setMergedResult({
        bytes: outBytes,
        fileName: cleanName,
        totalPages: selectedPageCount,
      });
      triggerDownload(outBytes, cleanName);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to merge PDF files.');
    } finally {
      setIsProcessing(false);
    }
  };

  if (files.length === 0) {
    return (
      <Dropzone
        title="Drop PDF Files to Merge"
        subtitle="Drag and drop two or more PDF files to combine them in any order, or click to browse."
        metaText="100% client-side · Drag to reorder · Page range selection supported"
        multiple
        isLoading={isLoadingFiles}
        onFilesSelected={onAddFiles}
      />
    );
  }

  return (
    <div className="space-y-4 text-left">
      <Dropzone
        title="Add More PDF Files"
        subtitle="Drop additional documents to append to the merge queue."
        metaText=""
        multiple
        compact
        isLoading={isLoadingFiles}
        onFilesSelected={(newFiles) => {
          setMergedResult(null);
          onAddFiles(newFiles);
        }}
      />

      <FileList
        files={files}
        allowReorder
        allowPageRange
        onMove={(from, to) => {
          setMergedResult(null);
          onMoveFile(from, to);
        }}
        onRemove={(id) => {
          setMergedResult(null);
          onRemoveFile(id);
        }}
        onPageRangeChange={(id, range) => {
          setMergedResult(null);
          onPageRangeChange(id, range);
        }}
      />

      {error && (
        <div className="rounded-xl border border-rose-500/35 bg-rose-950/30 px-4 py-3 text-xs text-rose-300">
          {error}
        </div>
      )}

      {mergedResult && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/35 bg-emerald-950/35 px-4 py-3">
          <div className="flex items-center gap-2.5 text-xs text-emerald-200">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>
              Merged <strong className="font-mono-tabular">{mergedResult.totalPages}</strong> pages
              into <strong>{mergedResult.fileName}</strong> (
              <span className="font-mono-tabular">{formatBytes(mergedResult.bytes.byteLength)}</span>)
            </span>
          </div>
          <button
            type="button"
            onClick={() => triggerDownload(mergedResult.bytes, mergedResult.fileName)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Download Again
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/[0.08] bg-[#131815] px-4 py-3.5">
        <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-400 font-mono-tabular">
          <span>
            {files.length} {files.length === 1 ? 'file' : 'files'}
          </span>
          <span aria-hidden="true">·</span>
          <span>{selectedPageCount} output pages</span>
          <span aria-hidden="true">·</span>
          <span>{formatBytes(totalInputBytes)}</span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 ml-auto">
          <input
            type="text"
            value={outputName}
            onChange={(e) => setOutputName(e.target.value)}
            aria-label="Output filename"
            className="w-44 rounded-lg border border-white/10 bg-[#0a0d0b] px-3 py-2 text-xs text-zinc-100 focus:border-emerald-500/60 focus:outline-none"
          />

          <button
            type="button"
            onClick={onClearAll}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-white/10 text-xs text-zinc-300 hover:bg-white/[0.05] transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Clear
          </button>

          <button
            type="button"
            disabled={isProcessing || selectedPageCount === 0}
            onClick={handleMerge}
            className="flex items-center gap-2 px-5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-semibold disabled:opacity-45 transition-colors whitespace-nowrap"
          >
            {isProcessing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Layers className="w-3.5 h-3.5" />
            )}
            Merge {files.length} {files.length === 1 ? 'PDF' : 'PDFs'}
          </button>
        </div>
      </div>
    </div>
  );
};
