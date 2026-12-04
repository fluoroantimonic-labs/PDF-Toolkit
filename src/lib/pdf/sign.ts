import { PDFDocument } from 'pdf-lib';
import { SignaturePlacement } from './types';

function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(',')[1];
  if (!base64) {
    throw new Error('Invalid signature image data.');
  }
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function signPdfDocument(
  sourceBytes: Uint8Array,
  placements: SignaturePlacement[]
): Promise<Uint8Array> {
  if (placements.length === 0) {
    throw new Error('Place at least one signature or stamp on the document.');
  }

  const pdfDoc = await PDFDocument.load(sourceBytes, { ignoreEncryption: true });
  const pages = pdfDoc.getPages();

  // Cache embedded PNG images by dataUrl so placing the same signature on multiple pages reuses the asset
  const imageCache = new Map<string, Awaited<ReturnType<typeof pdfDoc.embedPng>>>();

  for (const item of placements) {
    const page = pages[item.pageIndex];
    if (!page) continue;

    let embeddedImage = imageCache.get(item.dataUrl);
    if (!embeddedImage) {
      const pngBytes = dataUrlToUint8Array(item.dataUrl);
      embeddedImage = await pdfDoc.embedPng(pngBytes);
      imageCache.set(item.dataUrl, embeddedImage);
    }

    const { width: pageWidth, height: pageHeight } = page.getSize();

    // Normalized top-left coordinates -> PDF bottom-left coordinates
    const drawWidth = item.width * pageWidth;
    const drawHeight = item.height * pageHeight;
    const drawX = item.x * pageWidth;
    const drawY = pageHeight - (item.y + item.height) * pageHeight;

    page.drawImage(embeddedImage, {
      x: drawX,
      y: drawY,
      width: drawWidth,
      height: drawHeight,
    });
  }

  return pdfDoc.save({ useObjectStreams: true });
}
