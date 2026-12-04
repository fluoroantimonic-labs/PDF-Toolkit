import React, { useState } from 'react';
import { Archive, CheckCircle2, Download, FileDown, Loader2, RotateCcw } from 'lucide-react';
import { Dropzone } from '../Dropzone';
import { FileList } from '../FileList';
import {
  CompressionPreset,
  CompressionResult,
  LoadedPdfFile,
  formatBytes,
} from '../../lib/pdf/types';
import { compressPdfWithPreset } from '../../lib/pdf/compress';
import { pdfEngine } from '../../lib/workers/workerClient';
import { triggerDownload } from '../../lib/pdf/pdfjs';

interface CompressWorkspaceProps {
  files: LoadedPdfFile[];
  isLoadingFiles: boolean;
  onAddFiles: (files: File[]) => void;
  onRemoveFile: (id: string) => void;
  onClearAll: () => void;
}

const PRESETS: Array<{
  id: CompressionPreset;
  title: string;
  desc: string;
  detail: string;
}> = [
  {
    id: 'lossless',
    title: 'Lossless Structure',
    desc: 'Preserves sharp selectable text and vectors while stripping metadata and packing streams.',
    detail: '100% vector',
  },
  {
    id: 'balanced',
    title: 'Balanced (144 DPI)',
    desc: 'Re-encodes heavy page graphics at crisp reading resolution for strong size savings.',
    detail: 'Recommended',
  },
  {
    id: 'maximum',
    title: 'Smallest Size (96 DPI)',
    desc: 'Maximum compression for email attachments and strict portal upload limits.',
    detail: 'Smallest file',
  },
];

export const CompressWorkspace: React.FC<CompressWorkspaceProps> = ({
  files,
  isLoadingFiles,
  onAddFiles,
  onRemoveFile,
  onClearAll,
}) => {
  const [preset, setPreset] = useState<CompressionPreset>('balanced');
  const [isProcessing, setIsProcessing] = useState(false);
  const [progressText, setProgressText] = useState<string | null>(null);
  const [results, setResults] = useState<CompressionResult[]>([]);
  const [error, setError] = useState<string | null>(null);

  const handleCompress = async () => {
    setError(null);
    setResults([]);
    setIsProcessing(true);

    try {
      const outputResults: CompressionResult[] = [];
      for (let idx = 0; idx < files.length; idx++) {
        const f = files[idx];
        if (preset === 'lossless') {
          setProgressText(`Optimizing ${f.name}...`);
          const res = await pdfEngine.compressStructural(f.bytes, f.name);
          outputResults.push(res);
        } else {
          const res = await compressPdfWithPreset(f.bytes, f.name, preset, (p, total) => {
            setProgressText(`Compressing ${f.name} · page ${p} of ${total}`);
          });
          outputResults.push(res);
        }
      }
      setResults(outputResults);
      if (outputResults.length === 1) {
        triggerDownload(outputResults[0].bytes, outputResults[0].fileName);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to compress PDF files.');
    } finally {
      setIsProcessing(false);
      setProgressText(null);
    }
  };

  const handleDownloadAllZip = async () => {
    if (results.length === 0) return;
    const zipBytes = await pdfEngine.createZip(
      results.map((r) => ({
        fileName: r.fileName,
        bytes: r.bytes,
        pageNumbers: [],
      }))
    );
    triggerDownload(zipBytes, 'compressed_pdfs.zip', 'application/zip');
  };

  if (files.length === 0) {
    return (
      <Dropzone
        title="Drop PDF Files to Compress"
        subtitle="Reduce PDF file size locally with lossless stream packing or smart page optimization."
        metaText="Batch support · Honest before/after comparison · Zero server uploads"
        multiple
        isLoading={isLoadingFiles}
        onFilesSelected={onAddFiles}
      />
    );
  }

  return (
    <div className="space-y-4 text-left">
      <Dropzone
        title="Add More PDFs to Compress"
        subtitle="Queue multiple documents for batch compression."
        metaText=""
        multiple
        compact
        isLoading={isLoadingFiles}
        onFilesSelected={(newFiles) => {
          setResults([]);
          onAddFiles(newFiles);
        }}
      />

      <FileList
        files={files}
        onRemove={(id) => {
          setResults([]);
          onRemoveFile(id);
        }}
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {PRESETS.map((item) => {
          const active = preset === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setPreset(item.id);
                setResults([]);
              }}
              className={`rounded-xl border p-4 text-left transition-all ${
                active
                  ? 'border-emerald-500/70 bg-emerald-950/35'
                  : 'border-white/[0.08] bg-[#131815] hover:border-white/20'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-zinc-100">{item.title}</span>
                <span className="text-[11px] font-mono-tabular text-emerald-400 font-medium">
                  {item.detail}
                </span>
              </div>
              <p className="mt-1.5 text-xs text-zinc-400 leading-relaxed">{item.desc}</p>
            </button>
          );
        })}
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/35 bg-rose-950/30 px-4 py-3 text-xs text-rose-300">
          {error}
        </div>
      )}

      {results.length > 0 && (
        <div className="rounded-xl border border-emerald-500/35 bg-emerald-950/30 divide-y divide-white/[0.06] overflow-hidden">
          {results.map((r, i) => (
            <div
              key={i}
              className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 text-zinc-100 font-medium">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span className="truncate">{r.fileName}</span>
                </div>
                {r.note && <p className="mt-1 pl-6 text-[11px] text-zinc-400">{r.note}</p>}
              </div>

              <div className="flex items-center gap-4 font-mono-tabular shrink-0">
                <span className="text-zinc-400">
                  {formatBytes(r.originalSize)} →{' '}
                  <strong className="text-zinc-100">{formatBytes(r.compressedSize)}</strong>
                </span>
                <span className="text-emerald-300 font-semibold">
                  {r.savedPercent > 0 ? `-${r.savedPercent}%` : '0%'}
                </span>
                <button
                  type="button"
                  onClick={() => triggerDownload(r.bytes, r.fileName)}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-500 text-zinc-950 font-semibold hover:bg-emerald-400 transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  Save
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#131815] px-4 py-3.5">
        <span className="text-xs text-zinc-400 font-mono-tabular">
          {progressText || `${files.length} ${files.length === 1 ? 'document' : 'documents'} queued`}
        </span>

        <div className="flex flex-wrap items-center gap-2.5 ml-auto">
          <button
            type="button"
            onClick={onClearAll}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-white/10 text-xs text-zinc-300 hover:bg-white/[0.05] transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Clear
          </button>

          {results.length > 1 && (
            <button
              type="button"
              onClick={handleDownloadAllZip}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg border border-emerald-500/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25 text-xs font-medium transition-colors whitespace-nowrap"
            >
              <Archive className="w-3.5 h-3.5" />
              Download All (ZIP)
            </button>
          )}

          <button
            type="button"
            disabled={isProcessing}
            onClick={handleCompress}
            className="flex items-center gap-2 px-5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-semibold disabled:opacity-45 transition-colors whitespace-nowrap"
          >
            {isProcessing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <FileDown className="w-3.5 h-3.5" />
            )}
            Compress {files.length} {files.length === 1 ? 'PDF' : 'PDFs'}
          </button>
        </div>
      </div>
    </div>
  );
};
