import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorkerUrl;

export async function getPdfPageCount(bytes: Uint8Array): Promise<number> {
  const loadingTask = pdfjsLib.getDocument({ data: bytes.slice() });
  const pdf = await loadingTask.promise;
  const count = pdf.numPages;
  await pdf.cleanup();
  await loadingTask.destroy();
  return count;
}

export async function renderPageToCanvas(
  bytes: Uint8Array,
  pageNumber: number,
  canvas: HTMLCanvasElement,
  targetWidth: number
): Promise<{ width: number; height: number }> {
  const loadingTask = pdfjsLib.getDocument({ data: bytes.slice() });
  const pdf = await loadingTask.promise;
  try {
    const page = await pdf.getPage(pageNumber);
    const unscaledViewport = page.getViewport({ scale: 1 });
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const scale = (targetWidth / unscaledViewport.width) * dpr;
    const viewport = page.getViewport({ scale });

    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    canvas.style.width = `${Math.floor(viewport.width / dpr)}px`;
    canvas.style.height = `${Math.floor(viewport.height / dpr)}px`;

    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not initialize 2D canvas context.');
    }

    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({
      canvasContext: context,
      viewport,
      canvas,
    }).promise;

    return {
      width: Math.floor(viewport.width / dpr),
      height: Math.floor(viewport.height / dpr),
    };
  } finally {
    await pdf.cleanup();
    await loadingTask.destroy();
  }
}

export async function renderFirstPageThumbnail(
  bytes: Uint8Array,
  targetWidth = 140
): Promise<string | undefined> {
  try {
    const canvas = document.createElement('canvas');
    await renderPageToCanvas(bytes, 1, canvas, targetWidth);
    return canvas.toDataURL('image/jpeg', 0.82);
  } catch {
    return undefined;
  }
}

export async function renderPageToJpegBytes(
  bytes: Uint8Array,
  pageNumber: number,
  scale: number,
  quality: number
): Promise<Uint8Array> {
  const loadingTask = pdfjsLib.getDocument({ data: bytes.slice() });
  const pdf = await loadingTask.promise;
  try {
    const page = await pdf.getPage(pageNumber);
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.floor(viewport.width));
    canvas.height = Math.max(1, Math.floor(viewport.height));

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not create canvas context for compression.');
    }

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({
      canvasContext: ctx,
      viewport,
      canvas,
    }).promise;

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', quality)
    );
    if (!blob) {
      throw new Error('Failed to encode compressed page image.');
    }
    const arrayBuf = await blob.arrayBuffer();
    return new Uint8Array(arrayBuf);
  } finally {
    await pdf.cleanup();
    await loadingTask.destroy();
  }
}

export function triggerDownload(bytes: Uint8Array, fileName: string, mimeType = 'application/pdf') {
  const copy = new Uint8Array(bytes);
  const blob = new Blob([copy], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/**
 * Generates realistic multi-page sample PDFs entirely in the browser using pdf-lib
 * so users can immediately test Merge, Split, Compress, and Sign workflows.
 */
export async function generateSamplePdf(variant: 'agreement' | 'brief'): Promise<{
  name: string;
  bytes: Uint8Array;
}> {
  const doc = await PDFDocument.create();
  const serifBold = await doc.embedFont(StandardFonts.TimesRomanBold);
  const sansRegular = await doc.embedFont(StandardFonts.Helvetica);
  const sansBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const mono = await doc.embedFont(StandardFonts.Courier);

  if (variant === 'agreement') {
    const pagesData = [
      {
        kicker: 'CLIENT SERVICES AGREEMENT · PAGE 1 OF 3',
        title: 'Statement of Work & Confidentiality',
        subtitle: 'Effective December 4, 2026 — Northbridge Digital Studio',
        bullets: [
          '1. Scope of Delivery: All deliverables are processed locally with end-to-end privacy.',
          '2. Intellectual Property: Full ownership transfers upon milestone sign-off.',
          '3. Turnaround Schedule: Phase I architecture concludes within ten business days.',
          '4. Security Standard: Zero external storage of confidential project attachments.',
        ],
      },
      {
        kicker: 'FINANCIAL SCHEDULE · PAGE 2 OF 3',
        title: 'Milestone Compensation & Terms',
        subtitle: 'Payment Schedule & Quarterly Review',
        bullets: [
          'Milestone A — Discovery & System Architecture ............ $4,500.00',
          'Milestone B — Core Engine & Browser Integration .......... $7,200.00',
          'Milestone C — Verification & Production Handoff .......... $3,300.00',
          'Total Authorized Engagement Value ....................... $15,000.00',
        ],
      },
      {
        kicker: 'EXECUTION & SIGNATURES · PAGE 3 OF 3',
        title: 'Authorization & Acceptance',
        subtitle: 'Sign below using the Sign PDF tab to place your digital signature.',
        bullets: [
          'Authorized Client Representative: ________________________________',
          'Title / Organization: ____________________________________________',
          'Date Signed: _____________________________________________________',
          'Document Reference: NB-2026-8841 · Verified Client-Side Sample',
        ],
      },
    ];

    for (let i = 0; i < pagesData.length; i++) {
      const p = pagesData[i];
      const page = doc.addPage([612, 792]);
      const { width, height } = page.getSize();

      // Subtle clean editorial page border & header bar
      page.drawRectangle({
        x: 0,
        y: height - 10,
        width,
        height: 10,
        color: rgb(0.06, 0.58, 0.36),
      });

      page.drawText(p.kicker, {
        x: 56,
        y: height - 64,
        size: 9,
        font: mono,
        color: rgb(0.06, 0.52, 0.32),
      });

      page.drawText(p.title, {
        x: 56,
        y: height - 104,
        size: 24,
        font: serifBold,
        color: rgb(0.08, 0.1, 0.09),
      });

      page.drawText(p.subtitle, {
        x: 56,
        y: height - 130,
        size: 11,
        font: sansRegular,
        color: rgb(0.36, 0.4, 0.38),
      });

      page.drawLine({
        start: { x: 56, y: height - 150 },
        end: { x: width - 56, y: height - 150 },
        thickness: 1,
        color: rgb(0.86, 0.88, 0.87),
      });

      // Body paragraphs
      let yCursor = height - 196;
      for (const line of p.bullets) {
        page.drawText(line, {
          x: 56,
          y: yCursor,
          size: 11.5,
          font: i === 1 ? mono : sansRegular,
          color: rgb(0.16, 0.19, 0.18),
        });
        yCursor -= 34;
      }

      if (i === 2) {
        // Draw a clean signature target box on page 3
        page.drawRectangle({
          x: 56,
          y: 230,
          width: 260,
          height: 86,
          borderColor: rgb(0.06, 0.58, 0.36),
          borderWidth: 1,
          color: rgb(0.96, 0.99, 0.97),
        });
        page.drawText('SIGNATURE PLACEMENT ZONE', {
          x: 72,
          y: 294,
          size: 8.5,
          font: sansBold,
          color: rgb(0.06, 0.52, 0.32),
        });
      }

      page.drawText(`Page ${i + 1} of ${pagesData.length}`, {
        x: width - 110,
        y: 38,
        size: 9,
        font: mono,
        color: rgb(0.45, 0.48, 0.46),
      });
    }

    return {
      name: 'Client_Services_Agreement.pdf',
      bytes: await doc.save(),
    };
  }

  // Second sample PDF ('brief') for testing Merge
  for (let i = 0; i < 2; i++) {
    const page = doc.addPage([612, 792]);
    const { width, height } = page.getSize();
    page.drawRectangle({
      x: 0,
      y: height - 10,
      width,
      height: 10,
      color: rgb(0.12, 0.24, 0.2),
    });
    page.drawText(`APPENDIX BRIEF · SHEET ${i + 1} OF 2`, {
      x: 56,
      y: height - 64,
      size: 9,
      font: mono,
      color: rgb(0.06, 0.52, 0.32),
    });
    page.drawText(i === 0 ? 'Technical Architecture Summary' : 'Compliance & Data Residency', {
      x: 56,
      y: height - 104,
      size: 22,
      font: serifBold,
      color: rgb(0.08, 0.1, 0.09),
    });
    page.drawText(
      'All document operations execute directly in your browser memory with zero network transfer.',
      {
        x: 56,
        y: height - 144,
        size: 11,
        font: sansRegular,
        color: rgb(0.24, 0.27, 0.26),
      }
    );
    page.drawText(`Appendix Page ${i + 1}`, {
      x: width - 125,
      y: 38,
      size: 9,
      font: mono,
      color: rgb(0.45, 0.48, 0.46),
    });
  }

  return {
    name: 'Technical_Appendix_Brief.pdf',
    bytes: await doc.save(),
  };
}
