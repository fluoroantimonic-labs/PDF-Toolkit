import React, { useRef, useState } from 'react';
import { ArrowRight, FilePlus2, Loader2 } from 'lucide-react';

interface DropzoneProps {
  title: string;
  subtitle: string;
  metaText: string;
  multiple?: boolean;
  isLoading?: boolean;
  compact?: boolean;
  onFilesSelected: (files: File[]) => void;
}

export const Dropzone: React.FC<DropzoneProps> = ({
  title,
  subtitle,
  metaText,
  multiple = true,
  isLoading = false,
  compact = false,
  onFilesSelected,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const pdfs = Array.from(fileList).filter(
      (f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')
    );
    if (pdfs.length > 0) {
      onFilesSelected(multiple ? pdfs : [pdfs[0]]);
    }
  };

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={title}
      onClick={() => !isLoading && inputRef.current?.click()}
      onKeyDown={(e) => {
        if ((e.key === 'Enter' || e.key === ' ') && !isLoading) {
          e.preventDefault();
          inputRef.current?.click();
        }
      }}
      onDragOver={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!isDragging) setIsDragging(true);
      }}
      onDragLeave={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(false);
        if (!isLoading) {
          handleFiles(e.dataTransfer.files);
        }
      }}
      className={`group relative w-full rounded-2xl border border-dashed transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/70 ${
        compact ? 'px-5 py-4' : 'px-6 py-7 sm:px-8 sm:py-8'
      } ${
        isDragging
          ? 'border-emerald-400 bg-emerald-950/50 shadow-[0_0_40px_rgba(16,185,129,0.14)]'
          : 'border-emerald-600/35 bg-[#0a130e]/85 hover:border-emerald-500/60 hover:bg-[#0d1912]/90'
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,.pdf"
        multiple={multiple}
        className="hidden"
        onChange={(e) => {
          handleFiles(e.target.files);
          e.target.value = '';
        }}
      />

      <div className="flex items-center justify-between gap-5">
        <div className="flex items-center gap-4 sm:gap-5 min-w-0 text-left">
          <div
            className={`shrink-0 flex items-center justify-center rounded-xl border border-emerald-500/25 bg-emerald-500/12 text-emerald-400 transition-transform duration-200 group-hover:scale-[1.03] ${
              compact ? 'w-10 h-10' : 'w-12 h-12'
            }`}
          >
            {isLoading ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <FilePlus2 className="w-5 h-5" />
            )}
          </div>

          <div className="min-w-0">
            <p className="text-sm sm:text-base font-semibold text-zinc-100 truncate">{title}</p>
            <p className="mt-0.5 text-xs sm:text-sm text-zinc-400 line-clamp-1">{subtitle}</p>
            {!compact && metaText && (
              <p className="mt-2 text-xs text-zinc-500 font-mono-tabular">{metaText}</p>
            )}
          </div>
        </div>

        <div
          aria-hidden="true"
          className="shrink-0 w-9 h-9 rounded-full border border-white/10 bg-white/[0.03] flex items-center justify-center text-zinc-400 group-hover:text-emerald-300 group-hover:border-emerald-500/40 group-hover:bg-emerald-500/10 transition-colors"
        >
          <ArrowRight className="w-4 h-4" />
        </div>
      </div>
    </div>
  );
};
