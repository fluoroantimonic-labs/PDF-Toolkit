export type ToolId = 'merge' | 'split' | 'compress' | 'sign';

export interface LoadedPdfFile {
  id: string;
  name: string;
  size: number;
  pageCount: number;
  bytes: Uint8Array;
  pageRange?: string;
  thumbnailUrl?: string;
}

export type SplitMode = 'extract' | 'all-pages' | 'ranges';

export type CompressionPreset = 'lossless' | 'balanced' | 'maximum';

export interface CompressionResult {
  fileName: string;
  originalSize: number;
  compressedSize: number;
  bytes: Uint8Array;
  savedBytes: number;
  savedPercent: number;
  methodUsed: 'structural' | 'rasterized';
  note?: string;
}

export interface SignaturePlacement {
  id: string;
  pageIndex: number; // 0-based
  dataUrl: string; // PNG data URL
  kind: 'signature' | 'date' | 'text';
  label: string;
  // Normalized coordinates (0..1) relative to rendered page top-left
  x: number;
  y: number;
  width: number;
  height: number;
}

export function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  const value = bytes / Math.pow(k, i);
  return `${value >= 100 || i === 0 ? value.toFixed(0) : value.toFixed(1)} ${sizes[i]}`;
}

export function parsePageRange(input: string, maxPages: number): number[] {
  const trimmed = input.trim().toLowerCase();
  if (!trimmed || trimmed === 'all') {
    return Array.from({ length: maxPages }, (_, i) => i);
  }
  const indices = new Set<number>();
  const parts = trimmed.split(',').map((p) => p.trim()).filter(Boolean);
  for (const part of parts) {
    if (part.includes('-')) {
      const [startStr, endStr] = part.split('-').map((s) => s.trim());
      const start = parseInt(startStr, 10);
      const end = parseInt(endStr, 10);
      if (!Number.isNaN(start) && !Number.isNaN(end)) {
        const lo = Math.max(1, Math.min(start, end));
        const hi = Math.min(maxPages, Math.max(start, end));
        for (let p = lo; p <= hi; p++) {
          indices.add(p - 1);
        }
      }
    } else {
      const page = parseInt(part, 10);
      if (!Number.isNaN(page) && page >= 1 && page <= maxPages) {
        indices.add(page - 1);
      }
    }
  }
  return Array.from(indices).sort((a, b) => a - b);
}

export function parseRangeGroups(input: string, maxPages: number): number[][] {
  const groups: number[][] = [];
  const parts = input.split(',').map((p) => p.trim()).filter(Boolean);
  for (const part of parts) {
    const indices = parsePageRange(part, maxPages);
    if (indices.length > 0) {
      groups.push(indices);
    }
  }
  return groups;
}
