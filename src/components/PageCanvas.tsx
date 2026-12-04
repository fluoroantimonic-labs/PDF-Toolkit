import React, { useEffect, useRef, useState } from 'react';
import { renderPageToCanvas } from '../lib/pdf/pdfjs';

interface PageCanvasProps {
  bytes: Uint8Array;
  pageNumber: number; // 1-based
  targetWidth?: number;
  className?: string;
  onRendered?: (dimensions: { width: number; height: number }) => void;
}

export const PageCanvas: React.FC<PageCanvasProps> = ({
  bytes,
  pageNumber,
  targetWidth = 220,
  className = '',
  onRendered,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [isRendering, setIsRendering] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '250px' }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!isVisible || !canvasRef.current) return;
    let cancelled = false;

    setIsRendering(true);
    setError(null);

    renderPageToCanvas(bytes, pageNumber, canvasRef.current, targetWidth)
      .then((dims) => {
        if (!cancelled) {
          setIsRendering(false);
          onRendered?.(dims);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setIsRendering(false);
          setError('Preview unavailable');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [bytes, pageNumber, targetWidth, isVisible, onRendered]);

  return (
    <div
      ref={containerRef}
      className={`relative flex items-center justify-center bg-white rounded-md overflow-hidden border border-white/10 shadow-sm ${className}`}
    >
      {isRendering && !error && (
        <div
          className="absolute inset-0 bg-[#18201b] animate-pulse flex items-center justify-center"
          aria-hidden="true"
        >
          <span className="text-[11px] font-mono-tabular text-zinc-400">P.{pageNumber}</span>
        </div>
      )}
      {error ? (
        <div className="p-4 text-xs text-zinc-500 text-center">{error}</div>
      ) : (
        <canvas ref={canvasRef} className="block max-w-full h-auto" />
      )}
    </div>
  );
};
