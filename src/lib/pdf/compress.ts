import { PDFDocument } from 'pdf-lib';
import { CompressionPreset, CompressionResult } from './types';
import { renderPageToJpegBytes } from './pdfjs';

export async function compressPdfStructural(
  sourceBytes: Uint8Array,
  fileName: string
): Promise<CompressionResult> {
  const srcDoc = await PDFDocument.load(sourceBytes, { ignoreEncryption: true });
  const outDoc = await PDFDocument.create();

  const pageIndices = srcDoc.getPageIndices();
  const copiedPages = await outDoc.copyPages(srcDoc, pageIndices);
  for (const page of copiedPages) {
    outDoc.addPage(page);
  }

  // Strip heavy metadata overhead for cleaner output
  outDoc.setTitle('');
  outDoc.setAuthor('');
  outDoc.setSubject('');
  outDoc.setKeywords([]);
  outDoc.setProducer('PDF Toolkit');
  outDoc.setCreator('PDF Toolkit');

  const structuralBytes = await outDoc.save({
    useObjectStreams: true,
    addDefaultPage: false,
    objectsPerTick: 50,
  });

  const bestBytes =
    structuralBytes.byteLength < sourceBytes.byteLength ? structuralBytes : sourceBytes;
  const savedBytes = Math.max(0, sourceBytes.byteLength - bestBytes.byteLength);
  const savedPercent =
    sourceBytes.byteLength > 0 ? Math.round((savedBytes / sourceBytes.byteLength) * 100) : 0;

  return {
    fileName: fileName.replace(/\.pdf$/i, '') + '_compressed.pdf',
    originalSize: sourceBytes.byteLength,
    compressedSize: bestBytes.byteLength,
    bytes: bestBytes,
    savedBytes,
    savedPercent,
    methodUsed: 'structural',
    note:
      structuralBytes.byteLength >= sourceBytes.byteLength
        ? 'This PDF is already structurally compact.'
        : undefined,
  };
}

export async function compressPdfWithPreset(
  sourceBytes: Uint8Array,
  fileName: string,
  preset: CompressionPreset,
  onProgress?: (currentPage: number, totalPages: number) => void
): Promise<CompressionResult> {
  // Always compute structural lossless result as baseline
  const structuralResult = await compressPdfStructural(sourceBytes, fileName);

  if (preset === 'lossless') {
    return structuralResult;
  }

  // For 'balanced' or 'maximum', re-encode pages at target scale & JPEG quality
  const scale = preset === 'balanced' ? 1.5 : 1.05;
  const quality = preset === 'balanced' ? 0.74 : 0.5;

  const srcDoc = await PDFDocument.load(sourceBytes, { ignoreEncryption: true });
  const totalPages = srcDoc.getPageCount();
  const rasterDoc = await PDFDocument.create();

  for (let i = 0; i < totalPages; i++) {
    onProgress?.(i + 1, totalPages);
    const srcPage = srcDoc.getPage(i);
    const { width, height } = srcPage.getSize();

    const jpegBytes = await renderPageToJpegBytes(sourceBytes, i + 1, scale, quality);
    const jpgImage = await rasterDoc.embedJpg(jpegBytes);
    const outPage = rasterDoc.addPage([width, height]);
    outPage.drawImage(jpgImage, {
      x: 0,
      y: 0,
      width,
      height,
    });
  }

  const rasterBytes = await rasterDoc.save({ useObjectStreams: true });

  // Pick whichever is genuinely smaller so we never bloat a small vector PDF unintentionally
  if (rasterBytes.byteLength < structuralResult.compressedSize) {
    const savedBytes = Math.max(0, sourceBytes.byteLength - rasterBytes.byteLength);
    const savedPercent =
      sourceBytes.byteLength > 0 ? Math.round((savedBytes / sourceBytes.byteLength) * 100) : 0;

    return {
      fileName: fileName.replace(/\.pdf$/i, '') + '_compressed.pdf',
      originalSize: sourceBytes.byteLength,
      compressedSize: rasterBytes.byteLength,
      bytes: rasterBytes,
      savedBytes,
      savedPercent,
      methodUsed: 'rasterized',
    };
  }

  return {
    ...structuralResult,
    note: 'Kept lossless vector structure because it produced a smaller file than image re-encoding.',
  };
}
