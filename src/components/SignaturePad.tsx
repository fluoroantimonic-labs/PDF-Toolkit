import React, { useEffect, useRef, useState } from 'react';
import { Calendar, Eraser, PenTool, Type, Undo2, Upload } from 'lucide-react';

interface SignaturePadProps {
  onSignatureReady: (dataUrl: string, label: string) => void;
  onAddStamp: (dataUrl: string, kind: 'date' | 'text', label: string) => void;
}

const INK_COLORS = [
  { id: 'obsidian', label: 'Midnight Black', hex: '#111827' },
  { id: 'navy', label: 'Royal Navy', hex: '#1e3a8a' },
  { id: 'emerald', label: 'Forest Emerald', hex: '#065f46' },
  { id: 'crimson', label: 'Crimson Ink', hex: '#991b1b' },
];

const SIGNATURE_FONTS = [
  { id: 'caveat', label: 'Casual Script', family: '"Caveat", cursive' },
  { id: 'dancing', label: 'Formal Script', family: '"Dancing Script", cursive' },
];

export function createTextStampDataUrl(text: string, color = '#111827'): string {
  const canvas = document.createElement('canvas');
  const fontSize = 36;
  const paddingX = 20;
  const paddingY = 12;
  const ctx = canvas.getContext('2d')!;
  ctx.font = `500 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
  const metrics = ctx.measureText(text);
  canvas.width = Math.ceil(metrics.width + paddingX * 2);
  canvas.height = Math.ceil(fontSize * 1.4 + paddingY * 2);

  const ctx2 = canvas.getContext('2d')!;
  ctx2.font = `500 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
  ctx2.fillStyle = color;
  ctx2.textBaseline = 'middle';
  ctx2.fillText(text, paddingX, canvas.height / 2);
  return canvas.toDataURL('image/png');
}

function trimTransparentCanvas(source: HTMLCanvasElement): string | null {
  const ctx = source.getContext('2d');
  if (!ctx) return null;
  const { width, height } = source;
  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;

  let minX = width;
  let minY = height;
  let maxX = 0;
  let maxY = 0;
  let hasInk = false;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const alpha = data[(y * width + x) * 4 + 3];
      if (alpha > 8) {
        hasInk = true;
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (!hasInk) return null;

  const pad = 16;
  const cropX = Math.max(0, minX - pad);
  const cropY = Math.max(0, minY - pad);
  const cropW = Math.min(width - cropX, maxX - minX + 1 + pad * 2);
  const cropH = Math.min(height - cropY, maxY - minY + 1 + pad * 2);

  const out = document.createElement('canvas');
  out.width = cropW;
  out.height = cropH;
  const outCtx = out.getContext('2d');
  if (!outCtx) return null;
  outCtx.drawImage(source, cropX, cropY, cropW, cropH, 0, 0, cropW, cropH);
  return out.toDataURL('image/png');
}

export const SignaturePad: React.FC<SignaturePadProps> = ({
  onSignatureReady,
  onAddStamp,
}) => {
  const [mode, setMode] = useState<'draw' | 'type' | 'upload'>('draw');
  const [inkColor, setInkColor] = useState(INK_COLORS[0].hex);
  const [strokeWidth, setStrokeWidth] = useState(3.2);
  const [typedName, setTypedName] = useState('Alex Mercer');
  const [typedFont, setTypedFont] = useState(SIGNATURE_FONTS[0]);
  const [customStampText, setCustomStampText] = useState('');

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const isDrawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const historyRef = useRef<ImageData[]>([]);
  const [hasStrokes, setHasStrokes] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rectWidth = 420;
    const rectHeight = 168;
    canvas.width = rectWidth * dpr;
    canvas.height = rectHeight * dpr;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.scale(dpr, dpr);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
    }
  }, []);

  const getRelativePoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * 420,
      y: ((e.clientY - rect.top) / rect.height) * 168,
    };
  };

  const startStroke = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    historyRef.current.push(ctx.getImageData(0, 0, canvas.width, canvas.height));
    if (historyRef.current.length > 20) historyRef.current.shift();

    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getRelativePoint(e);
    isDrawingRef.current = true;
    lastPointRef.current = pt;

    ctx.strokeStyle = inkColor;
    ctx.fillStyle = inkColor;
    ctx.lineWidth = strokeWidth;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, strokeWidth / 2, 0, Math.PI * 2);
    ctx.fill();
    setHasStrokes(true);
  };

  const moveStroke = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !lastPointRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const pt = getRelativePoint(e);
    const prev = lastPointRef.current;
    const midX = (prev.x + pt.x) / 2;
    const midY = (prev.y + pt.y) / 2;

    ctx.strokeStyle = inkColor;
    ctx.lineWidth = strokeWidth;
    ctx.beginPath();
    ctx.moveTo(prev.x, prev.y);
    ctx.quadraticCurveTo(prev.x, prev.y, midX, midY);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();

    lastPointRef.current = pt;
  };

  const endStroke = () => {
    isDrawingRef.current = false;
    lastPointRef.current = null;
  };

  const handleUndo = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || historyRef.current.length === 0) return;
    const prevState = historyRef.current.pop()!;
    ctx.putImageData(prevState, 0, 0);
    if (historyRef.current.length === 0) {
      const trimmed = trimTransparentCanvas(canvas);
      setHasStrokes(Boolean(trimmed));
    }
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    historyRef.current = [];
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasStrokes(false);
  };

  const handleUseDrawnSignature = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dataUrl = trimTransparentCanvas(canvas);
    if (dataUrl) {
      onSignatureReady(dataUrl, 'Drawn Signature');
    }
  };

  const handleUseTypedSignature = () => {
    const clean = typedName.trim();
    if (!clean) return;
    const offscreen = document.createElement('canvas');
    offscreen.width = 760;
    offscreen.height = 200;
    const ctx = offscreen.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, offscreen.width, offscreen.height);
    ctx.font = `600 84px ${typedFont.family}`;
    ctx.fillStyle = inkColor;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.fillText(clean, offscreen.width / 2, offscreen.height / 2);

    const trimmed = trimTransparentCanvas(offscreen);
    if (trimmed) {
      onSignatureReady(trimmed, clean);
    }
  };

  const handleUploadImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        c.width = img.width;
        c.height = img.height;
        const ctx = c.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0);
        onSignatureReady(c.toDataURL('image/png'), file.name);
      };
      if (typeof reader.result === 'string') {
        img.src = reader.result;
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const todayFormatted = new Date().toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <div className="space-y-4">
      {/* Mode Switcher */}
      <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#0a0d0b] border border-white/[0.08]">
        <button
          type="button"
          onClick={() => setMode('draw')}
          className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
            mode === 'draw'
              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
              : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <PenTool className="w-3.5 h-3.5" />
          Draw
        </button>
        <button
          type="button"
          onClick={() => setMode('type')}
          className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
            mode === 'type'
              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
              : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <Type className="w-3.5 h-3.5" />
          Type
        </button>
        <button
          type="button"
          onClick={() => setMode('upload')}
          className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
            mode === 'upload'
              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
              : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <Upload className="w-3.5 h-3.5" />
          Upload
        </button>
      </div>

      {/* Ink Color Bar */}
      {mode !== 'upload' && (
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="text-xs text-zinc-400">Ink</span>
            <div className="flex items-center gap-1.5">
              {INK_COLORS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  title={c.label}
                  aria-label={c.label}
                  onClick={() => setInkColor(c.hex)}
                  style={{ backgroundColor: c.hex }}
                  className={`w-5 h-5 rounded-full border transition-transform ${
                    inkColor === c.hex
                      ? 'border-emerald-400 scale-110 ring-2 ring-emerald-400/30'
                      : 'border-white/25 hover:scale-105'
                  }`}
                />
              ))}
            </div>
          </div>

          {mode === 'draw' && (
            <div className="flex items-center gap-1">
              {[
                { label: 'Fine', value: 2 },
                { label: 'Med', value: 3.4 },
                { label: 'Bold', value: 5.2 },
              ].map((s) => (
                <button
                  key={s.label}
                  type="button"
                  onClick={() => setStrokeWidth(s.value)}
                  className={`px-2 py-1 rounded-md text-[11px] font-medium transition-colors ${
                    strokeWidth === s.value
                      ? 'bg-white/12 text-zinc-100'
                      : 'text-zinc-500 hover:text-zinc-300'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Draw Pad */}
      {mode === 'draw' && (
        <div className="space-y-2.5">
          <div className="relative rounded-xl border border-white/15 bg-zinc-50 overflow-hidden">
            <canvas
              ref={canvasRef}
              onPointerDown={startStroke}
              onPointerMove={moveStroke}
              onPointerUp={endStroke}
              onPointerCancel={endStroke}
              className="w-full h-[156px] touch-none cursor-crosshair block"
            />
            {!hasStrokes && (
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-zinc-400">
                <span className="text-xs font-medium">Sign smoothly inside this pad</span>
                <div className="mt-6 w-3/4 border-b border-dashed border-zinc-300" />
              </div>
            )}
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleUndo}
                disabled={!hasStrokes}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs text-zinc-300 hover:bg-white/[0.06] disabled:opacity-40 transition-colors"
              >
                <Undo2 className="w-3.5 h-3.5" />
                Undo
              </button>
              <button
                type="button"
                onClick={handleClear}
                disabled={!hasStrokes}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs text-zinc-300 hover:bg-white/[0.06] disabled:opacity-40 transition-colors"
              >
                <Eraser className="w-3.5 h-3.5" />
                Clear
              </button>
            </div>

            <button
              type="button"
              onClick={handleUseDrawnSignature}
              disabled={!hasStrokes}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-500 text-zinc-950 hover:bg-emerald-400 disabled:opacity-40 disabled:pointer-events-none transition-colors whitespace-nowrap"
            >
              Place on Page
            </button>
          </div>
        </div>
      )}

      {/* Type Pad */}
      {mode === 'type' && (
        <div className="space-y-3">
          <input
            type="text"
            value={typedName}
            onChange={(e) => setTypedName(e.target.value)}
            placeholder="Type your full name"
            className="w-full rounded-xl border border-white/10 bg-[#0a0d0b] px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500/60 focus:outline-none"
          />

          <div className="grid grid-cols-2 gap-2">
            {SIGNATURE_FONTS.map((font) => (
              <button
                key={font.id}
                type="button"
                onClick={() => setTypedFont(font)}
                className={`rounded-xl border px-3 py-2.5 text-left transition-colors ${
                  typedFont.id === font.id
                    ? 'border-emerald-500/60 bg-emerald-500/10'
                    : 'border-white/10 bg-white/[0.02] hover:bg-white/[0.05]'
                }`}
              >
                <span className="block text-[11px] text-zinc-400">{font.label}</span>
                <span
                  style={{ fontFamily: font.family }}
                  className="block mt-1 text-xl text-zinc-100 truncate"
                >
                  {typedName || 'Signature'}
                </span>
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleUseTypedSignature}
            disabled={!typedName.trim()}
            className="w-full py-2.5 px-4 rounded-lg text-xs font-semibold bg-emerald-500 text-zinc-950 hover:bg-emerald-400 disabled:opacity-40 transition-colors"
          >
            Place Typed Signature on Page
          </button>
        </div>
      )}

      {/* Upload Pad */}
      {mode === 'upload' && (
        <label className="flex flex-col items-center justify-center rounded-xl border border-dashed border-emerald-600/40 bg-emerald-950/20 px-4 py-8 text-center cursor-pointer hover:border-emerald-500/70 transition-colors">
          <Upload className="w-5 h-5 text-emerald-400 mb-2" />
          <span className="text-xs font-medium text-zinc-200">
            Upload transparent PNG or signature scan
          </span>
          <span className="mt-1 text-[11px] text-zinc-500">Processed locally in your browser</span>
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={handleUploadImage}
          />
        </label>
      )}

      {/* Quick Date & Text Stamps */}
      <div className="pt-3 border-t border-white/[0.07] space-y-2">
        <p className="text-xs font-medium text-zinc-400">Quick Stamps</p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              onAddStamp(createTextStampDataUrl(todayFormatted, inkColor), 'date', todayFormatted)
            }
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/10 bg-white/[0.03] hover:bg-white/[0.07] text-xs text-zinc-200 transition-colors whitespace-nowrap"
          >
            <Calendar className="w-3.5 h-3.5 text-emerald-400" />
            Add Date ({todayFormatted})
          </button>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={customStampText}
            onChange={(e) => setCustomStampText(e.target.value)}
            placeholder="Custom text or title stamp..."
            className="flex-1 min-w-0 rounded-lg border border-white/10 bg-[#0a0d0b] px-2.5 py-1.5 text-xs text-zinc-200 placeholder:text-zinc-500 focus:border-emerald-500/60 focus:outline-none"
          />
          <button
            type="button"
            disabled={!customStampText.trim()}
            onClick={() => {
              const txt = customStampText.trim();
              if (!txt) return;
              onAddStamp(createTextStampDataUrl(txt, inkColor), 'text', txt);
              setCustomStampText('');
            }}
            className="px-3 py-1.5 rounded-lg border border-white/10 bg-white/[0.05] hover:bg-white/[0.1] disabled:opacity-40 text-xs font-medium text-zinc-200 transition-colors whitespace-nowrap"
          >
            Add Text
          </button>
        </div>
      </div>
    </div>
  );
};
