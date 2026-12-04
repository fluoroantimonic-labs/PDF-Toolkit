import * as Comlink from 'comlink';
import { mergePdfDocuments, MergeInput } from '../pdf/merge';
import { extractSelectedPages, splitByGroups, createSplitZip, SplitFileOutput } from '../pdf/split';
import { compressPdfStructural } from '../pdf/compress';
import { signPdfDocument } from '../pdf/sign';
import { SignaturePlacement } from '../pdf/types';

const pdfWorkerApi = {
  async merge(inputs: MergeInput[]): Promise<Uint8Array> {
    return mergePdfDocuments(inputs);
  },

  async extractPages(
    sourceBytes: Uint8Array,
    pageIndices: number[],
    baseName: string
  ): Promise<SplitFileOutput> {
    return extractSelectedPages(sourceBytes, pageIndices, baseName);
  },

  async splitGroups(
    sourceBytes: Uint8Array,
    groups: number[][],
    baseName: string
  ): Promise<SplitFileOutput[]> {
    return splitByGroups(sourceBytes, groups, baseName);
  },

  async createZip(files: SplitFileOutput[]): Promise<Uint8Array> {
    return createSplitZip(files);
  },

  async compressStructural(sourceBytes: Uint8Array, fileName: string) {
    return compressPdfStructural(sourceBytes, fileName);
  },

  async sign(sourceBytes: Uint8Array, placements: SignaturePlacement[]): Promise<Uint8Array> {
    return signPdfDocument(sourceBytes, placements);
  },
};

export type PdfWorkerApi = typeof pdfWorkerApi;

Comlink.expose(pdfWorkerApi);
