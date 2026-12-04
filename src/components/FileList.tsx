import React, { useState } from 'react';
import { ArrowDown, ArrowUp, FileText, GripVertical, Trash2 } from 'lucide-react';
import { LoadedPdfFile, formatBytes } from '../lib/pdf/types';

interface FileListProps {
  files: LoadedPdfFile[];
  allowReorder?: boolean;
  allowPageRange?: boolean;
  onMove?: (fromIndex: number, toIndex: number) => void;
  onRemove: (id: string) => void;
  onPageRangeChange?: (id: string, range: string) => void;
}

export const FileList: React.FC<FileListProps> = ({
  files,
  allowReorder = false,
  allowPageRange = false,
  onMove,
  onRemove,
  onPageRangeChange,
}) => {
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [overIndex, setOverIndex] = useState<number | null>(null);

  if (files.length === 0) return null;

  return (
    <div className="divide-y divide-white/[0.06] rounded-xl border border-white/[0.08] bg-[#131815] overflow-hidden">
      {files.map((file, idx) => (
        <div
          key={file.id}
          draggable={allowReorder}
          onDragStart={() => allowReorder && setDragIndex(idx)}
          onDragOver={(e) => {
            if (!allowReorder) return;
            e.preventDefault();
            if (overIndex !== idx) setOverIndex(idx);
          }}
          onDrop={() => {
            if (allowReorder && dragIndex !== null && dragIndex !== idx && onMove) {
              onMove(dragIndex, idx);
            }
            setDragIndex(null);
            setOverIndex(null);
          }}
          onDragEnd={() => {
            setDragIndex(null);
            setOverIndex(null);
          }}
          className={`flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 px-4 py-3 transition-colors ${
            overIndex === idx && dragIndex !== idx ? 'bg-emerald-500/10' : 'hover:bg-white/[0.03]'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0 flex-1">
            {allowReorder && (
              <span
                className="text-zinc-500 hover:text-zinc-200 cursor-grab active:cursor-grabbing shrink-0"
                title="Drag to reorder"
              >
                <GripVertical className="w-4 h-4" />
              </span>
            )}

            <div className="w-9 h-12 rounded-md border border-white/10 bg-[#0b0e0d] overflow-hidden shrink-0 flex items-center justify-center">
              {file.thumbnailUrl ? (
                <img
                  src={file.thumbnailUrl}
                  alt={`Preview of ${file.name}`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <FileText className="w-4 h-4 text-emerald-400" />
              )}
            </div>

            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-zinc-100 truncate">{file.name}</p>
              <div className="mt-0.5 flex items-center gap-2 text-xs text-zinc-400 font-mono-tabular">
                <span>
                  {file.pageCount} {file.pageCount === 1 ? 'page' : 'pages'}
                </span>
                <span aria-hidden="true">·</span>
                <span>{formatBytes(file.size)}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 ml-auto">
            {allowPageRange && onPageRangeChange && (
              <label className="flex items-center gap-1.5 text-xs text-zinc-400">
                <span className="hidden md:inline">Pages</span>
                <input
                  type="text"
                  value={file.pageRange ?? 'all'}
                  onChange={(e) => onPageRangeChange(file.id, e.target.value)}
                  placeholder="all or 1-3"
                  aria-label={`Page range for ${file.name}`}
                  className="w-24 rounded-lg border border-white/10 bg-[#0a0d0b] px-2.5 py-1.5 text-xs font-mono-tabular text-zinc-100 placeholder:text-zinc-600 focus:border-emerald-500/60 focus:outline-none"
                />
              </label>
            )}

            {allowReorder && onMove && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => onMove(idx, idx - 1)}
                  aria-label={`Move ${file.name} up`}
                  className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06] disabled:opacity-30 disabled:pointer-events-none transition-colors"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={idx === files.length - 1}
                  onClick={() => onMove(idx, idx + 1)}
                  aria-label={`Move ${file.name} down`}
                  className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06] disabled:opacity-30 disabled:pointer-events-none transition-colors"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => onRemove(file.id)}
              aria-label={`Remove ${file.name}`}
              className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
};
