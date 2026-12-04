import React, { useEffect, useMemo, useState } from 'react';
import { Check, CheckCircle2, Download, Loader2, RotateCcw, Scissors } from 'lucide-react';
import { Dropzone } from '../Dropzone';
import { PageCanvas } from '../PageCanvas';
import { LoadedPdfFile, SplitMode, formatBytes, parseRangeGroups } from '../../lib/pdf/types';
import { pdfEngine } from '../../lib/workers/workerClient';
import { triggerDownload } from '../../lib/pdf/pdfjs';

interface SplitWorkspaceProps {
  file: LoadedPdfFile | null;
  isLoadingFiles: boolean;
  onSelectFile: (files: File[]) => void;
  onClear: () => void;
}

export const SplitWorkspace: React.FC<SplitWorkspaceProps> = ({
  file,
  isLoadingFiles,
  onSelectFile,
  onClear,
}) => {
  const [mode, setMode] = useState<SplitMode>('extract');
  const [selectedPages, setSelectedPages] = useState<Set<number>>(new Set());
  const [rangeInput, setRangeInput] = useState('1-2');
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successNote, setSuccessNote] = useState<string | null>(null);

  useEffect(() => {
    if (file) {
      setSelectedPages(new Set([0]));
      setRangeInput(
        file.pageCount > 1
          ? `1-${Math.ceil(file.pageCount / 2)}, ${Math.ceil(file.pageCount / 2) + 1}-${file.pageCount}`
          : '1'
      );
      setError(null);
      setSuccessNote(null);
    }
  }, [file?.id]);

  const parsedGroups = useMemo(() => {
    if (!file) return [];
    return parseRangeGroups(rangeInput, file.pageCount);
  }, [file, rangeInput]);

  const rangeHighlightedPages = useMemo(() => {
    const set = new Set<number>();
    parsedGroups.forEach((group) => group.forEach((idx) => set.add(idx)));
    return set;
  }, [parsedGroups]);

  const togglePage = (pageIndex: number) => {
    if (mode !== 'extract') return;
    setSelectedPages((prev) => {
      const next = new Set(prev);
      if (next.has(pageIndex)) {
        next.delete(pageIndex);
      } else {
        next.add(pageIndex);
      }
      return next;
    });
  };

  const selectPreset = (preset: 'all' | 'odd' | 'even' | 'none') => {
    if (!file) return;
    const next = new Set<number>();
    for (let i = 0; i < file.pageCount; i++) {
      if (preset === 'all') next.add(i);
      if (preset === 'odd' && (i + 1) % 2 === 1) next.add(i);
      if (preset === 'even' && (i + 1) % 2 === 0) next.add(i);
    }
    setSelectedPages(next);
  };

  const handleSplitAction = async () => {
    if (!file) return;
    setError(null);
    setSuccessNote(null);
    setIsProcessing(true);

    try {
      const cleanBase = file.name.replace(/\.pdf$/i, '');

      if (mode === 'extract') {
        const sorted = Array.from(selectedPages).sort((a, b) => a - b);
        const result = await pdfEngine.extractPages(file.bytes, sorted, file.name);
        triggerDownload(result.bytes, result.fileName);
        setSuccessNote(
          `Extracted ${sorted.length} ${sorted.length === 1 ? 'page' : 'pages'} into ${result.fileName}.`
        );
      } else if (mode === 'all-pages') {
        const groups = Array.from({ length: file.pageCount }, (_, i) => [i]);
        const outputs = await pdfEngine.splitGroups(file.bytes, groups, file.name);
        const zipBytes = await pdfEngine.createZip(outputs);
        const zipName = `${cleanBase}_pages.zip`;
        triggerDownload(zipBytes, zipName, 'application/zip');
        setSuccessNote(`Split ${file.pageCount} pages into ${zipName}.`);
      } else {
        const outputs = await pdfEngine.splitGroups(file.bytes, parsedGroups, file.name);
        if (outputs.length === 1) {
          triggerDownload(outputs[0].bytes, outputs[0].fileName);
          setSuccessNote(`Created ${outputs[0].fileName}.`);
        } else {
          const zipBytes = await pdfEngine.createZip(outputs);
          const zipName = `${cleanBase}_split_ranges.zip`;
          triggerDownload(zipBytes, zipName, 'application/zip');
          setSuccessNote(`Created ${outputs.length} PDF files bundled in ${zipName}.`);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to split PDF.');
    } finally {
      setIsProcessing(false);
    }
  };

  if (!file) {
    return (
      <Dropzone
        title="Drop a PDF File to Split"
        subtitle="Extract specific pages, split every page into separate PDFs, or divide by custom page ranges."
        metaText="Visual page grid · Instant ZIP export · Zero server uploads"
        multiple={false}
        isLoading={isLoadingFiles}
        onFilesSelected={onSelectFile}
      />
    );
  }

  return (
    <div className="space-y-4 text-left">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#131815] px-4 py-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-zinc-100 truncate">{file.name}</p>
          <p className="text-xs text-zinc-400 font-mono-tabular">
            {file.pageCount} {file.pageCount === 1 ? 'page' : 'pages'} · {formatBytes(file.size)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#0a0d0b] border border-white/[0.08]">
          {[
            { id: 'extract' as SplitMode, label: 'Extract Pages' },
            { id: 'all-pages' as SplitMode, label: 'Every Page (ZIP)' },
            { id: 'ranges' as SplitMode, label: 'Custom Ranges' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setMode(tab.id);
                setError(null);
                setSuccessNote(null);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                mode === tab.id
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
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

      {mode === 'extract' && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-1">
          <p className="text-xs text-zinc-400">
            Click pages below to include or exclude them ({' '}
            <span className="font-mono-tabular font-semibold text-emerald-300">
              {selectedPages.size}
            </span>{' '}
            selected )
          </p>
          <div className="flex items-center gap-1.5">
            {[
              { label: 'Select All', action: () => selectPreset('all') },
              { label: 'Odd', action: () => selectPreset('odd') },
              { label: 'Even', action: () => selectPreset('even') },
              { label: 'Clear', action: () => selectPreset('none') },
            ].map((btn) => (
              <button
                key={btn.label}
                type="button"
                onClick={btn.action}
                className="px-2.5 py-1 rounded-md border border-white/10 bg-[#131815] hover:bg-white/[0.06] text-xs text-zinc-200 transition-colors"
              >
                {btn.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {mode === 'ranges' && (
        <div className="rounded-xl border border-white/[0.08] bg-[#131815] p-4 space-y-2.5">
          <div className="flex flex-wrap items-center gap-3">
            <label className="text-xs font-medium text-zinc-200" htmlFor="split-range-input">
              Split Ranges (comma-separated)
            </label>
            <input
              id="split-range-input"
              type="text"
              value={rangeInput}
              onChange={(e) => setRangeInput(e.target.value)}
              placeholder="e.g. 1-3, 4-6, 7"
              className="flex-1 min-w-[200px] rounded-lg border border-white/10 bg-[#0a0d0b] px-3 py-1.5 text-xs font-mono-tabular text-zinc-100 focus:border-emerald-500/60 focus:outline-none"
            />
          </div>
          {parsedGroups.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400 font-mono-tabular">
              <span>Output files:</span>
              {parsedGroups.map((group, idx) => (
                <span key={idx} className="text-emerald-300 font-medium">
                  #{idx + 1} (pp. {group[0] + 1}
                  {group.length > 1 ? `–${group[group.length - 1] + 1}` : ''})
                  {idx < parsedGroups.length - 1 ? ' · ' : ''}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 max-h-[460px] overflow-y-auto p-1">
        {Array.from({ length: file.pageCount }, (_, idx) => {
          const isSelected =
            mode === 'extract'
              ? selectedPages.has(idx)
              : mode === 'all-pages'
              ? true
              : rangeHighlightedPages.has(idx);

          return (
            <div
              key={idx}
              role={mode === 'extract' ? 'button' : undefined}
              tabIndex={mode === 'extract' ? 0 : undefined}
              onClick={() => togglePage(idx)}
              onKeyDown={(e) => {
                if (mode === 'extract' && (e.key === 'Enter' || e.key === ' ')) {
                  e.preventDefault();
                  togglePage(idx);
                }
              }}
              className={`group relative rounded-xl border p-2.5 transition-all ${
                mode === 'extract' ? 'cursor-pointer' : ''
              } ${
                isSelected
                  ? 'border-emerald-500/75 bg-emerald-950/30 shadow-sm'
                  : 'border-white/[0.08] bg-[#131815] opacity-60 hover:opacity-100'
              }`}
            >
              <div className="relative flex justify-center">
                <PageCanvas bytes={file.bytes} pageNumber={idx + 1} targetWidth={180} />
                {mode === 'extract' && (
                  <div
                    className={`absolute top-2 right-2 w-5 h-5 rounded-full flex items-center justify-center border transition-colors ${
                      isSelected
                        ? 'bg-emerald-500 border-emerald-400 text-zinc-950'
                        : 'bg-black/65 border-white/30 text-transparent'
                    }`}
                  >
                    <Check className="w-3 h-3 stroke-[3]" />
                  </div>
                )}
              </div>

              <div className="mt-2 flex items-center justify-between text-[11px] font-mono-tabular text-zinc-400">
                <span>Page {idx + 1}</span>
                {mode === 'all-pages' && (
                  <button
                    type="button"
                    onClick={async (e) => {
                      e.stopPropagation();
                      const res = await pdfEngine.extractPages(file.bytes, [idx], file.name);
                      triggerDownload(
                        res.bytes,
                        `${file.name.replace(/\.pdf$/i, '')}_page_${idx + 1}.pdf`
                      );
                    }}
                    className="flex items-center gap-1 text-emerald-400 hover:text-emerald-300 font-medium"
                    title={`Download page ${idx + 1}`}
                  >
                    <Download className="w-3 h-3" />
                    PDF
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/35 bg-rose-950/30 px-4 py-3 text-xs text-rose-300">
          {error}
        </div>
      )}

      {successNote && (
        <div className="flex items-center gap-2.5 rounded-xl border border-emerald-500/35 bg-emerald-950/35 px-4 py-3 text-xs text-emerald-200">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{successNote}</span>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/[0.08] bg-[#131815] px-4 py-3.5">
        <span className="text-xs text-zinc-400">
          {mode === 'extract' &&
            `Ready to extract ${selectedPages.size} selected ${
              selectedPages.size === 1 ? 'page' : 'pages'
            } into a new PDF`}
          {mode === 'all-pages' && `Ready to export ${file.pageCount} individual PDFs as a ZIP archive`}
          {mode === 'ranges' && `Ready to create ${parsedGroups.length} PDF files from custom ranges`}
        </span>

        <button
          type="button"
          disabled={
            isProcessing ||
            (mode === 'extract' && selectedPages.size === 0) ||
            (mode === 'ranges' && parsedGroups.length === 0)
          }
          onClick={handleSplitAction}
          className="flex items-center gap-2 px-5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-semibold disabled:opacity-45 transition-colors whitespace-nowrap ml-auto"
        >
          {isProcessing ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Scissors className="w-3.5 h-3.5" />
          )}
          {mode === 'extract'
            ? `Extract ${selectedPages.size} ${selectedPages.size === 1 ? 'Page' : 'Pages'}`
            : mode === 'all-pages'
            ? `Split All ${file.pageCount} Pages (ZIP)`
            : `Split into ${parsedGroups.length} ${parsedGroups.length === 1 ? 'PDF' : 'ZIP'}`}
        </button>
      </div>
    </div>
  );
};
