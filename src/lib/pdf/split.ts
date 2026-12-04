import { PDFDocument } from 'pdf-lib';
import JSZip from 'jszip';

export interface SplitFileOutput {
  fileName: string;
  bytes: Uint8Array;
  pageNumbers: number[]; // 1-based for display
}

export async function extractSelectedPages(
  sourceBytes: Uint8Array,
  pageIndices: number[],
  baseName: string
): Promise<SplitFileOutput> {
  if (pageIndices.length === 0) {
    throw new Error('Select at least one page to extract.');
  }

  const srcDoc = await PDFDocument.load(sourceBytes, { ignoreEncryption: true });
  const totalPages = srcDoc.getPageCount();
  const validIndices = pageIndices.filter((i) => i >= 0 && i < totalPages);

  if (validIndices.length === 0) {
    throw new Error('Selected page numbers are out of range.');
  }

  const outDoc = await PDFDocument.create();
  const copied = await outDoc.copyPages(srcDoc, validIndices);
  for (const page of copied) {
    outDoc.addPage(page);
  }

  const cleanBase = baseName.replace(/\.pdf$/i, '');
  const outBytes = await outDoc.save({ useObjectStreams: true });

  return {
    fileName: `${cleanBase}_extracted.pdf`,
    bytes: outBytes,
    pageNumbers: validIndices.map((i) => i + 1),
  };
}

export async function splitByGroups(
  sourceBytes: Uint8Array,
  groups: number[][],
  baseName: string
): Promise<SplitFileOutput[]> {
  if (groups.length === 0) {
    throw new Error('Provide at least one valid page range.');
  }

  const srcDoc = await PDFDocument.load(sourceBytes, { ignoreEncryption: true });
  const totalPages = srcDoc.getPageCount();
  const cleanBase = baseName.replace(/\.pdf$/i, '');
  const outputs: SplitFileOutput[] = [];

  for (let g = 0; g < groups.length; g++) {
    const valid = groups[g].filter((i) => i >= 0 && i < totalPages);
    if (valid.length === 0) continue;

    const outDoc = await PDFDocument.create();
    const copied = await outDoc.copyPages(srcDoc, valid);
    for (const page of copied) {
      outDoc.addPage(page);
    }

    const first = valid[0] + 1;
    const last = valid[valid.length - 1] + 1;
    const suffix = valid.length === 1 ? `page_${first}` : `pages_${first}-${last}`;
    const bytes = await outDoc.save({ useObjectStreams: true });

    outputs.push({
      fileName: `${cleanBase}_${suffix}.pdf`,
      bytes,
      pageNumbers: valid.map((i) => i + 1),
    });
  }

  if (outputs.length === 0) {
    throw new Error('No valid pages found in the specified ranges.');
  }

  return outputs;
}

export async function createSplitZip(files: SplitFileOutput[]): Promise<Uint8Array> {
  const zip = new JSZip();
  for (const file of files) {
    zip.file(file.fileName, file.bytes);
  }
  return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
}
