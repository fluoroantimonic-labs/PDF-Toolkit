import { PDFDocument } from 'pdf-lib';
import { parsePageRange } from './types';

export interface MergeInput {
  name: string;
  bytes: Uint8Array;
  pageRange?: string;
}

export async function mergePdfDocuments(inputs: MergeInput[]): Promise<Uint8Array> {
  if (inputs.length === 0) {
    throw new Error('Select at least one PDF file to merge.');
  }

  const mergedPdf = await PDFDocument.create();

  for (const input of inputs) {
    const srcPdf = await PDFDocument.load(input.bytes, { ignoreEncryption: true });
    const totalPages = srcPdf.getPageCount();
    const pageIndices = parsePageRange(input.pageRange ?? 'all', totalPages);

    if (pageIndices.length === 0) {
      continue;
    }

    const copiedPages = await mergedPdf.copyPages(srcPdf, pageIndices);
    for (const page of copiedPages) {
      mergedPdf.addPage(page);
    }
  }

  if (mergedPdf.getPageCount() === 0) {
    throw new Error('No valid pages matched the selected page ranges.');
  }

  return mergedPdf.save({ useObjectStreams: true });
}
