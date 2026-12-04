import React, { useCallback, useEffect, useState } from 'react';
import {
  ChevronDown,
  FileCheck2,
  FileDown,
  Layers,
  Lock,
  Menu,
  PenTool,
  Scissors,
  Sparkles,
  X,
} from 'lucide-react';
import { LoadedPdfFile, ToolId } from './lib/pdf/types';
import {
  generateSamplePdf,
  getPdfPageCount,
  renderFirstPageThumbnail,
} from './lib/pdf/pdfjs';
import { MergeWorkspace } from './components/tools/MergeWorkspace';
import { SplitWorkspace } from './components/tools/SplitWorkspace';
import { CompressWorkspace } from './components/tools/CompressWorkspace';
import { SignWorkspace } from './components/tools/SignWorkspace';

interface RouteMeta {
  path: string;
  tool: ToolId;
  navLabel: string;
  pageTitle: string;
  headlineLine1: string;
  headlineLine2: string;
  subtitle: string;
  seoLead: string;
}

const ROUTES: Record<string, RouteMeta> = {
  '/pdf-toolkit': {
    path: '/pdf-toolkit',
    tool: 'merge',
    navLabel: 'All Tools',
    pageTitle: 'PDF Toolkit — Merge, Split, Compress & Sign PDFs in Browser',
    headlineLine1: 'Merge, Split, Compress',
    headlineLine2: '& Sign PDFs',
    subtitle:
      'Privacy-first PDF toolkit with live page previews, Web Worker processing, and instant client-side exports.',
    seoLead:
      'Every PDF operation runs inside your browser tab using pdf-lib and pdf.js—no account, no upload queue, and no external server storage.',
  },
  '/merge-pdf': {
    path: '/merge-pdf',
    tool: 'merge',
    navLabel: 'Merge PDF',
    pageTitle: 'Merge PDF — Combine Multiple PDFs Locally | PDF Toolkit',
    headlineLine1: 'Combine PDF Files',
    headlineLine2: 'In Exact Order',
    subtitle:
      'Drag, reorder, filter specific page ranges, and merge multiple PDF documents directly in your browser.',
    seoLead:
      'Combine contracts, invoices, and reports offline-ready in memory without uploading confidential files to third-party servers.',
  },
  '/split-pdf': {
    path: '/split-pdf',
    tool: 'split',
    navLabel: 'Split PDF',
    pageTitle: 'Split PDF — Extract Pages or Divide Ranges | PDF Toolkit',
    headlineLine1: 'Split & Extract',
    headlineLine2: 'PDF Pages',
    subtitle:
      'Preview every page visually, select exact pages to extract, or split every page into a one-click ZIP.',
    seoLead:
      'Inspect crisp page thumbnails before extracting single pages, odd/even sets, or custom ranges like 1-3, 4-6.',
  },
  '/compress-pdf': {
    path: '/compress-pdf',
    tool: 'compress',
    navLabel: 'Compress PDF',
    pageTitle: 'Compress PDF — Reduce File Size Privately | PDF Toolkit',
    headlineLine1: 'Compress PDF Files',
    headlineLine2: 'Without Uploads',
    subtitle:
      'Shrink oversized PDFs locally with lossless structure optimization or visual DPI compression presets.',
    seoLead:
      'Compare exact before-and-after byte savings locally with batch ZIP export and zero quality guesswork.',
  },
  '/sign-pdf': {
    path: '/sign-pdf',
    tool: 'sign',
    navLabel: 'Sign PDF',
    pageTitle: 'Sign PDF — Draw, Type & Place Signatures | PDF Toolkit',
    headlineLine1: 'Sign PDF Documents',
    headlineLine2: 'Directly in Browser',
    subtitle:
      'Draw, type, or upload your signature, add date stamps, and drag them cleanly onto any PDF page.',
    seoLead:
      'Embed transparent PNG signatures and date stamps at exact document coordinates without creating an account.',
  },
};

const TOOL_TABS: Array<{
  id: ToolId;
  label: string;
  routePath: string;
  icon: React.ComponentType<{ className?: string }>;
  summary: string;
}> = [
  {
    id: 'merge',
    label: 'Merge PDF',
    routePath: '/merge-pdf',
    icon: Layers,
    summary: 'Combine multiple PDFs, reorder pages, and filter specific page ranges.',
  },
  {
    id: 'split',
    label: 'Split PDF',
    routePath: '/split-pdf',
    icon: Scissors,
    summary: 'Extract selected pages, split every page into a ZIP, or divide by ranges.',
  },
  {
    id: 'compress',
    label: 'Compress PDF',
    routePath: '/compress-pdf',
    icon: FileDown,
    summary: 'Reduce PDF size locally with lossless packing or 144/96 DPI presets.',
  },
  {
    id: 'sign',
    label: 'Sign PDF',
    routePath: '/sign-pdf',
    icon: PenTool,
    summary: 'Draw, type, or upload signatures and place date stamps on any page.',
  },
];

function resolveRoute(pathname: string): RouteMeta {
  const clean = pathname.replace(/\/+$/, '') || '/pdf-toolkit';
  if (clean === '/' || clean === '') return ROUTES['/pdf-toolkit'];
  return ROUTES[clean] ?? ROUTES['/pdf-toolkit'];
}

export default function App() {
  const [routePath, setRoutePath] = useState<string>(() => resolveRoute(window.location.pathname).path);
  const [activeTool, setActiveTool] = useState<ToolId>(() => resolveRoute(window.location.pathname).tool);
  const [files, setFiles] = useState<LoadedPdfFile[]>([]);
  const [isLoadingFiles, setIsLoadingFiles] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const currentMeta = ROUTES[routePath] ?? ROUTES['/pdf-toolkit'];

  useEffect(() => {
    document.title = currentMeta.pageTitle;
  }, [currentMeta.pageTitle]);

  useEffect(() => {
    const onPopState = () => {
      const next = resolveRoute(window.location.pathname);
      setRoutePath(next.path);
      setActiveTool(next.tool);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigateTo = useCallback((path: string, toolOverride?: ToolId) => {
    const meta = ROUTES[path] ?? ROUTES['/pdf-toolkit'];
    if (window.location.pathname !== meta.path) {
      window.history.pushState({}, '', meta.path);
    }
    setRoutePath(meta.path);
    setActiveTool(toolOverride ?? meta.tool);
    setLoadError(null);
    setMobileNavOpen(false);
  }, []);

  const ingestPdfBlobs = useCallback(
    async (items: Array<{ name: string; bytes: Uint8Array }>, replaceExisting: boolean) => {
      setIsLoadingFiles(true);
      setLoadError(null);
      try {
        const loaded: LoadedPdfFile[] = [];
        for (const item of items) {
          const pageCount = await getPdfPageCount(item.bytes);
          const thumbnailUrl = await renderFirstPageThumbnail(item.bytes, 140);
          loaded.push({
            id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
            name: item.name,
            size: item.bytes.byteLength,
            pageCount,
            bytes: item.bytes,
            pageRange: 'all',
            thumbnailUrl,
          });
        }
        setFiles((prev) => (replaceExisting ? loaded : [...prev, ...loaded]));
      } catch {
        setLoadError('Could not read one or more PDF files. Ensure they are valid, uncorrupted PDFs.');
      } finally {
        setIsLoadingFiles(false);
      }
    },
    []
  );

  const handleBrowserFiles = useCallback(
    async (selectedFiles: File[], replaceExisting: boolean) => {
      const buffers = await Promise.all(
        selectedFiles.map(async (f) => ({
          name: f.name,
          bytes: new Uint8Array(await f.arrayBuffer()),
        }))
      );
      await ingestPdfBlobs(buffers, replaceExisting);
    },
    [ingestPdfBlobs]
  );

  const handleLoadSample = useCallback(async () => {
    if (activeTool === 'merge') {
      const [sampleA, sampleB] = await Promise.all([
        generateSamplePdf('agreement'),
        generateSamplePdf('brief'),
      ]);
      await ingestPdfBlobs([sampleA, sampleB], true);
    } else {
      const sample = await generateSamplePdf('agreement');
      await ingestPdfBlobs([sample], true);
    }
    document.getElementById('workspace-stage')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [activeTool, ingestPdfBlobs]);

  const handleMoveFile = (fromIndex: number, toIndex: number) => {
    setFiles((prev) => {
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
  };

  const handleRemoveFile = (id: string) => {
    setFiles((prev) => prev.filter((f) => f.id !== id));
  };

  const handlePageRangeChange = (id: string, range: string) => {
    setFiles((prev) => prev.map((f) => (f.id === id ? { ...f, pageRange: range } : f)));
  };

  const isExpandedWorkspace =
    (activeTool === 'sign' && files.length > 0) || (activeTool === 'split' && files.length > 0);

  return (
    <div className="min-h-screen flex flex-col studio-canvas-bg text-zinc-100">
      {/* Full-Width Top Bar Contract: [Brand wordmark] — [4-5 nav links] — [1 primary action] */}
      <header className="sticky top-0 z-30 w-full border-b border-white/[0.06] bg-[#0e100f]/85 backdrop-blur-md">
        <div className="w-full px-6 sm:px-10 lg:px-14 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand wordmark */}
          <a
            href="/pdf-toolkit"
            onClick={(e) => {
              e.preventDefault();
              navigateTo('/pdf-toolkit', 'merge');
            }}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 rounded-lg"
          >
            <span className="w-7 h-7 rounded-lg bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
              <FileCheck2 className="w-4 h-4" />
            </span>
            <span className="text-base font-semibold tracking-tight text-zinc-100">PDF Toolkit</span>
          </a>

          {/* Zone 2: 5 concise single-line nav links */}
          <nav
            aria-label="Primary tools"
            className="hidden md:flex items-center gap-7 lg:gap-10 text-sm font-medium"
          >
            {[
              { path: '/merge-pdf', label: 'Merge PDF', tool: 'merge' as ToolId },
              { path: '/split-pdf', label: 'Split PDF', tool: 'split' as ToolId },
              { path: '/compress-pdf', label: 'Compress PDF', tool: 'compress' as ToolId },
              { path: '/sign-pdf', label: 'Sign PDF', tool: 'sign' as ToolId },
              { path: '/pdf-toolkit', label: 'All Tools', tool: activeTool },
            ].map((item) => {
              const isActive =
                item.path === '/pdf-toolkit'
                  ? routePath === '/pdf-toolkit'
                  : routePath === item.path || activeTool === item.tool;
              return (
                <a
                  key={item.path}
                  href={item.path}
                  onClick={(e) => {
                    e.preventDefault();
                    if (item.path === '/pdf-toolkit') {
                      navigateTo('/pdf-toolkit', activeTool);
                    } else {
                      navigateTo(item.path, item.tool);
                    }
                  }}
                  className={`whitespace-nowrap shrink-0 transition-colors hover:underline underline-offset-4 ${
                    isActive ? 'text-emerald-400' : 'text-zinc-300 hover:text-white'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary CTA */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleLoadSample}
              className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Try Sample PDF
            </button>
            <button
              type="button"
              onClick={() => setMobileNavOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="md:hidden p-2 rounded-lg border border-white/10 text-zinc-300 hover:bg-white/[0.06]"
            >
              {mobileNavOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileNavOpen && (
          <div className="md:hidden border-t border-white/[0.06] bg-[#0e100f] px-5 py-3 flex flex-wrap gap-3">
            {[
              { path: '/merge-pdf', label: 'Merge PDF', tool: 'merge' as ToolId },
              { path: '/split-pdf', label: 'Split PDF', tool: 'split' as ToolId },
              { path: '/compress-pdf', label: 'Compress PDF', tool: 'compress' as ToolId },
              { path: '/sign-pdf', label: 'Sign PDF', tool: 'sign' as ToolId },
              { path: '/pdf-toolkit', label: 'All Tools', tool: activeTool },
            ].map((item) => (
              <a
                key={item.path}
                href={item.path}
                onClick={(e) => {
                  e.preventDefault();
                  navigateTo(item.path, item.tool);
                }}
                className="px-3 py-1.5 rounded-lg border border-white/10 text-xs text-zinc-200 hover:border-emerald-500/40"
              >
                {item.label}
              </a>
            ))}
          </div>
        )}
      </header>

      {/* Main Studio Stage */}
      <main className="flex-1 px-5 sm:px-8 pt-14 sm:pt-20 pb-20">
        <div className="max-w-6xl mx-auto text-center">
          {/* Quiet Kicker */}
          <p className="text-xs sm:text-sm font-medium text-emerald-400 tracking-wide">
            Client-Side Studio <span aria-hidden="true">·</span> Zero Server Uploads
          </p>

          {/* Editorial Serif Display Headline */}
          <h1
            className="mt-4 font-display font-bold text-white tracking-[-0.02em] leading-[1.08] mx-auto max-w-3xl"
            style={{
              fontSize: 'clamp(2.35rem, 5vw, 4.15rem)',
              textWrap: 'balance',
            }}
          >
            {currentMeta.headlineLine1}
            <br />
            {currentMeta.headlineLine2}
          </h1>

          {/* Subtitle */}
          <p className="mt-5 text-sm sm:text-base text-zinc-400 max-w-xl mx-auto leading-relaxed">
            {currentMeta.subtitle}
          </p>

          {/* Interactive Tool Selector Strip */}
          <div className="mt-9 flex flex-wrap items-center justify-center gap-2 sm:gap-2.5">
            <span className="text-xs text-zinc-500 mr-1.5 whitespace-nowrap">Select PDF tool:</span>
            {TOOL_TABS.map((tab) => {
              const Icon = tab.icon;
              const isSelected = activeTool === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => navigateTo(tab.routePath, tab.id)}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                    isSelected
                      ? 'border border-emerald-500/75 bg-emerald-950/60 text-emerald-300 shadow-[0_0_24px_rgba(16,185,129,0.12)]'
                      : 'border border-transparent text-zinc-300 hover:text-white hover:bg-white/[0.04]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Active Tool Workspace */}
          <section
            id="workspace-stage"
            className={`mt-7 mx-auto transition-all duration-200 ${
              isExpandedWorkspace ? 'max-w-6xl' : 'max-w-3xl'
            }`}
          >
            {loadError && (
              <div className="mb-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-300 text-left">
                {loadError}
              </div>
            )}

            {activeTool === 'merge' && (
              <MergeWorkspace
                files={files}
                isLoadingFiles={isLoadingFiles}
                onAddFiles={(newFiles) => handleBrowserFiles(newFiles, false)}
                onMoveFile={handleMoveFile}
                onRemoveFile={handleRemoveFile}
                onPageRangeChange={handlePageRangeChange}
                onClearAll={() => setFiles([])}
              />
            )}

            {activeTool === 'split' && (
              <SplitWorkspace
                file={files[0] ?? null}
                isLoadingFiles={isLoadingFiles}
                onSelectFile={(selected) => handleBrowserFiles(selected, true)}
                onClear={() => setFiles([])}
              />
            )}

            {activeTool === 'compress' && (
              <CompressWorkspace
                files={files}
                isLoadingFiles={isLoadingFiles}
                onAddFiles={(newFiles) => handleBrowserFiles(newFiles, false)}
                onRemoveFile={handleRemoveFile}
                onClearAll={() => setFiles([])}
              />
            )}

            {activeTool === 'sign' && (
              <SignWorkspace
                file={files[0] ?? null}
                isLoadingFiles={isLoadingFiles}
                onSelectFile={(selected) => handleBrowserFiles(selected, true)}
                onClear={() => setFiles([])}
              />
            )}
          </section>

          {/* Subtle Secondary Actions Row */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-6 text-xs text-zinc-400">
            <a
              href="#all-tools"
              className="inline-flex items-center gap-1.5 hover:text-emerald-300 transition-colors"
            >
              View All Tools
              <ChevronDown className="w-3.5 h-3.5" />
            </a>

            <button
              type="button"
              onClick={handleLoadSample}
              className="inline-flex items-center gap-1.5 hover:text-emerald-300 transition-colors cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-emerald-400/80" />
              {activeTool === 'merge' ? 'Try Sample Batch (2 PDFs)' : 'Try Sample PDF (3 pages)'}
            </button>

            <a
              href="#privacy-guarantee"
              className="inline-flex items-center gap-1.5 hover:text-emerald-300 transition-colors"
            >
              <Lock className="w-3.5 h-3.5 text-zinc-500" />
              Zero-Upload Architecture
            </a>
          </div>
        </div>

        {/* Dedicated SEO & Tool Directory Section */}
        <section
          id="all-tools"
          className="max-w-5xl mx-auto mt-24 pt-14 border-t border-white/[0.06]"
        >
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs font-medium text-emerald-400">
                Browser-Native Suite <span aria-hidden="true">·</span> 4 Core Workflows
              </p>
              <h2 className="mt-2 font-display text-2xl sm:text-3xl font-bold text-white">
                Complete PDF Control Without Cloud Risk
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-zinc-400 max-w-md leading-relaxed">
              {currentMeta.seoLead}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {TOOL_TABS.map((tool) => {
              const Icon = tool.icon;
              const isCurrent = activeTool === tool.id;
              return (
                <a
                  key={tool.id}
                  href={tool.routePath}
                  onClick={(e) => {
                    e.preventDefault();
                    navigateTo(tool.routePath, tool.id);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className={`group rounded-2xl border p-6 transition-all text-left ${
                    isCurrent
                      ? 'border-emerald-500/45 bg-emerald-950/20'
                      : 'border-white/[0.07] bg-[#121513]/70 hover:border-emerald-500/35 hover:bg-[#141a16]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="w-9 h-9 rounded-lg border border-emerald-500/25 bg-emerald-500/10 flex items-center justify-center text-emerald-400">
                      <Icon className="w-4 h-4" />
                    </span>
                    <span className="text-xs font-mono-tabular text-zinc-500 group-hover:text-emerald-300 transition-colors">
                      {tool.routePath}
                    </span>
                  </div>
                  <h3 className="mt-4 text-base font-semibold text-zinc-100">{tool.label}</h3>
                  <p className="mt-1.5 text-xs sm:text-sm text-zinc-400 leading-relaxed">
                    {tool.summary}
                  </p>
                </a>
              );
            })}
          </div>
        </section>

        {/* Privacy Architecture Proof Section */}
        <section
          id="privacy-guarantee"
          className="max-w-5xl mx-auto mt-16 pt-12 border-t border-white/[0.06] grid grid-cols-1 md:grid-cols-3 gap-8"
        >
          <div>
            <h3 className="text-sm font-semibold text-zinc-100">01. Local Memory Execution</h3>
            <p className="mt-2 text-xs sm:text-sm text-zinc-400 leading-relaxed">
              Your PDFs are read directly via browser File APIs and processed inside isolated Web
              Workers. Nothing is ever transmitted over HTTP.
            </p>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-zinc-100">02. Pixel-Accurate Previews</h3>
            <p className="mt-2 text-xs sm:text-sm text-zinc-400 leading-relaxed">
              Mozilla pdf.js renders every page onto high-DPI HTML5 canvases so page selection and
              signature placement match the exported PDF exactly.
            </p>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-zinc-100">03. Instant Clean Exports</h3>
            <p className="mt-2 text-xs sm:text-sm text-zinc-400 leading-relaxed">
              Download merged, split, compressed, or signed PDFs—or multi-file ZIP archives—with
              no watermarks, sign-up gates, or file limits.
            </p>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-white/[0.06] py-8 px-5 sm:px-8 text-xs text-zinc-500">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-zinc-400">
            <span className="font-semibold text-zinc-200">PDF Toolkit</span>
            <span aria-hidden="true">·</span>
            <span>Client-Side Document Studio</span>
          </div>

          <div className="flex flex-wrap items-center gap-5">
            {TOOL_TABS.map((t) => (
              <a
                key={t.id}
                href={t.routePath}
                onClick={(e) => {
                  e.preventDefault();
                  navigateTo(t.routePath, t.id);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="hover:text-zinc-200 transition-colors whitespace-nowrap"
              >
                {t.label}
              </a>
            ))}
          </div>
        </div>
      </footer>
    </div>
  );
}
