import * as Comlink from 'comlink';
import type { PdfWorkerApi } from './pdf.worker';
import { mergePdfDocuments, MergeInput } from '../pdf/merge';
import { extractSelectedPages, splitByGroups, createSplitZip, SplitFileOutput } from '../pdf/split';
import { compressPdfStructural } from '../pdf/compress';
import { signPdfDocument } from '../pdf/sign';
import { SignaturePlacement } from '../pdf/types';

let workerProxy: Comlink.Remote<PdfWorkerApi> | null = null;

function getWorker(): Comlink.Remote<PdfWorkerApi> | null {
  if (typeof Worker === 'undefined') return null;
  if (!workerProxy) {
    try {
      const worker = new Worker(new URL('./pdf.worker.ts', import.meta.url), {
        type: 'module',
      });
      workerProxy = Comlink.wrap<PdfWorkerApi>(worker);
    } catch {
      return null;
    }
  }
  return workerProxy;
}

export const pdfEngine = {
  async merge(inputs: MergeInput[]): Promise<Uint8Array> {
    const safeInputs = inputs.map((item) => ({
      name: item.name,
      pageRange: item.pageRange,
      bytes: item.bytes.slice(),
    }));
    const worker = getWorker();
    if (worker) {
      try {
        return await worker.merge(safeInputs);
      } catch {
        // Fallback to main thread if worker serialization encounters edge case
      }
    }
    return mergePdfDocuments(safeInputs);
  },

  async extractPages(
    sourceBytes: Uint8Array,
    pageIndices: number[],
    baseName: string
  ): Promise<SplitFileOutput> {
    const worker = getWorker();
    if (worker) {
      try {
        return await worker.extractPages(sourceBytes.slice(), pageIndices, baseName);
      } catch {
        // Fallback
      }
    }
    return extractSelectedPages(sourceBytes.slice(), pageIndices, baseName);
  },

  async splitGroups(
    sourceBytes: Uint8Array,
    groups: number[][],
    baseName: string
  ): Promise<SplitFileOutput[]> {
    const worker = getWorker();
    if (worker) {
      try {
        return await worker.splitGroups(sourceBytes.slice(), groups, baseName);
      } catch {
        // Fallback
      }
    }
    return splitByGroups(sourceBytes.slice(), groups, baseName);
  },

  async createZip(files: SplitFileOutput[]): Promise<Uint8Array> {
    const worker = getWorker();
    if (worker) {
      try {
        return await worker.createZip(files);
      } catch {
        // Fallback
      }
    }
    return createSplitZip(files);
  },

  async compressStructural(sourceBytes: Uint8Array, fileName: string) {
    const worker = getWorker();
    if (worker) {
      try {
        return await worker.compressStructural(sourceBytes.slice(), fileName);
      } catch {
        // Fallback
      }
    }
    return compressPdfStructural(sourceBytes.slice(), fileName);
  },

  async sign(sourceBytes: Uint8Array, placements: SignaturePlacement[]): Promise<Uint8Array> {
    const worker = getWorker();
    if (worker) {
      try {
        return await worker.sign(sourceBytes.slice(), placements);
      } catch {
        // Fallback
      }
    }
    return signPdfDocument(sourceBytes.slice(), placements);
  },
};
