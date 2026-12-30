import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Maximize2,
  Minimize2,
  RefreshCw,
  RotateCw,
  ScrollText,
  Square,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { PDFDocumentLoadingTask, PDFDocumentProxy, RenderTask } from 'pdfjs-dist';
import { bytesToBlobUrl, dataUrlToBytes, hasPdfMagicHeader, triggerFileDownload } from '../../lib/storage';
import { fmtSize } from '../../lib/format';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface PdfPageCanvasProps {
  pdf: PDFDocumentProxy;
  pageNumber: number;
  scale: number;
  rotation: number;
  onVisible?: (pageNumber: number) => void;
}

function PdfPageCanvas({ pdf, pageNumber, scale, rotation, onVisible }: PdfPageCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const [rendering, setRendering] = useState(true);
  const [pageError, setPageError] = useState<string | null>(null);

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el || !onVisible) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.45) {
            onVisible(pageNumber);
          }
        }
      },
      { threshold: [0.45, 0.7] },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [pageNumber, onVisible]);

  useEffect(() => {
    let cancelled = false;
    let renderTask: RenderTask | null = null;

    setRendering(true);
    setPageError(null);

    void (async () => {
      try {
        const page = await pdf.getPage(pageNumber);
        if (cancelled) return;

        const canvas = canvasRef.current;
        if (!canvas) return;

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const viewport = page.getViewport({ scale, rotation });

        canvas.width = Math.floor(viewport.width * dpr);
        canvas.height = Math.floor(viewport.height * dpr);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          throw new Error('Could not initialize canvas context.');
        }
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        renderTask = page.render({
          canvas,
          viewport,
          transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : undefined,
        });
        await renderTask.promise;
        if (!cancelled) {
          setRendering(false);
        }
      } catch (err) {
        const name = err instanceof Error ? err.name : '';
        if (cancelled || name === 'RenderingCancelledException') return;
        setPageError(err instanceof Error ? err.message : 'Unable to render page.');
        setRendering(false);
      }
    })();

    return () => {
      cancelled = true;
      try {
        renderTask?.cancel();
      } catch {
        // Ignore cancel errors on unmount
      }
    };
  }, [pdf, pageNumber, scale, rotation]);

  return (
    <div
      ref={wrapperRef}
      data-pdf-page={pageNumber}
      className="relative mx-auto rounded-md bg-white shadow-md ring-1 ring-slate-200/80 dark:ring-slate-700/80 overflow-hidden"
      style={{ width: 'fit-content' }}
    >
      {pageError ? (
        <div className="flex flex-col items-center justify-center gap-2 px-8 py-16 text-center text-sm text-red-600">
          <AlertTriangle className="h-5 w-5" />
          <span>Page {pageNumber}: {pageError}</span>
        </div>
      ) : (
        <canvas ref={canvasRef} className="block max-w-none" aria-label={`PDF page ${pageNumber}`} />
      )}
      {rendering && !pageError && (
        <div className="absolute inset-0 flex items-center justify-center bg-white/75 backdrop-blur-[1px]">
          <div className="h-6 w-6 rounded-full border-2 border-indigo-600 border-t-transparent animate-spin" />
        </div>
      )}
      <div className="absolute bottom-2 right-2 rounded bg-slate-900/70 px-1.5 py-0.5 text-[10px] font-mono text-white tabular-nums pointer-events-none">
        {pageNumber}
      </div>
    </div>
  );
}

export interface PdfViewerModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  fileName?: string;
  fileSize?: number;
  loading: boolean;
  dataUrl: string | null;
  error?: string | null;
  onRetry?: () => void;
}

const ZOOM_STEPS = [0.6, 0.75, 0.9, 1, 1.15, 1.35, 1.6, 2];

export function PdfViewerModal({
  open,
  onClose,
  title,
  fileName,
  fileSize,
  loading,
  dataUrl,
  error,
  onRetry,
}: PdfViewerModalProps) {
  const scrollAreaRef = useRef<HTMLDivElement | null>(null);
  const rawBytesRef = useRef<Uint8Array | null>(null);

  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
  const [numPages, setNumPages] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageInput, setPageInput] = useState('1');
  const [scale, setScale] = useState(1.0);
  const [rotation, setRotation] = useState(0);
  const [viewMode, setViewMode] = useState<'scroll' | 'single'>('scroll');
  const [expanded, setExpanded] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);

  const computeFitScale = useCallback(async (doc: PDFDocumentProxy, rot: number) => {
    try {
      const firstPage = await doc.getPage(1);
      const base = firstPage.getViewport({ scale: 1, rotation: rot });
      const containerWidth = scrollAreaRef.current?.clientWidth || Math.min(window.innerWidth - 64, 920);
      const targetWidth = Math.max(260, containerWidth - 48);
      const fitted = Math.max(0.55, Math.min(1.65, Number((targetWidth / base.width).toFixed(2))));
      setScale(fitted);
    } catch {
      setScale(1);
    }
  }, []);

  // Load PDF document from dataUrl using PDF.js worker
  useEffect(() => {
    if (!open || !dataUrl) {
      rawBytesRef.current = null;
      setPdfDoc(null);
      setNumPages(0);
      setCurrentPage(1);
      setPageInput('1');
      setParseError(null);
      setParsing(false);
      return;
    }

    let cancelled = false;
    let loadingTask: PDFDocumentLoadingTask | null = null;

    setParsing(true);
    setParseError(null);
    setRotation(0);
    setCurrentPage(1);
    setPageInput('1');

    void (async () => {
      try {
        const { bytes } = dataUrlToBytes(dataUrl);
        if (!hasPdfMagicHeader(bytes)) {
          throw new Error('This file does not appear to be a valid PDF document.');
        }
        rawBytesRef.current = bytes;

        // Pass a copy because PDF.js transfers the buffer to its Web Worker
        const task = pdfjsLib.getDocument({
          data: bytes.slice(),
          useSystemFonts: true,
        });
        loadingTask = task;
        const doc = await task.promise;
        if (cancelled) {
          await task.destroy();
          return;
        }
        setPdfDoc(doc);
        setNumPages(doc.numPages);
        await computeFitScale(doc, 0);
      } catch (err) {
        if (cancelled) return;
        setPdfDoc(null);
        setNumPages(0);
        setParseError(
          err instanceof Error ? err.message : 'Unable to decode PDF document.',
        );
      } finally {
        if (!cancelled) {
          setParsing(false);
        }
      }
    })();

    return () => {
      cancelled = true;
      if (loadingTask) {
        void loadingTask.destroy();
      }
    };
  }, [open, dataUrl, computeFitScale]);

  const goToPage = useCallback(
    (next: number) => {
      if (numPages <= 0) return;
      const clamped = Math.max(1, Math.min(numPages, next));
      setCurrentPage(clamped);
      setPageInput(String(clamped));
      if (viewMode === 'scroll' && scrollAreaRef.current) {
        const target = scrollAreaRef.current.querySelector<HTMLElement>(
          `[data-pdf-page="${clamped}"]`,
        );
        target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    },
    [numPages, viewMode],
  );

  const handleVisiblePage = useCallback((pageNum: number) => {
    setCurrentPage(pageNum);
    setPageInput(String(pageNum));
  }, []);

  const handleZoomOut = useCallback(() => {
    setScale((prev) => {
      const lower = [...ZOOM_STEPS].reverse().find((z) => z < prev - 0.02);
      return lower ?? Math.max(0.5, Number((prev - 0.15).toFixed(2)));
    });
  }, []);

  const handleZoomIn = useCallback(() => {
    setScale((prev) => {
      const higher = ZOOM_STEPS.find((z) => z > prev + 0.02);
      return higher ?? Math.min(2.5, Number((prev + 0.15).toFixed(2)));
    });
  }, []);

  const handleFitWidth = useCallback(() => {
    if (pdfDoc) {
      void computeFitScale(pdfDoc, rotation);
    }
  }, [pdfDoc, rotation, computeFitScale]);

  const handleRotate = useCallback(() => {
    setRotation((prev) => (prev + 90) % 360);
  }, []);

  const handleDownload = useCallback(() => {
    try {
      const bytes = rawBytesRef.current ?? (dataUrl ? dataUrlToBytes(dataUrl).bytes : null);
      if (!bytes) return;
      const url = bytesToBlobUrl(bytes, 'application/pdf');
      triggerFileDownload(url, fileName || `${title.replace(/\s+/g, '-').toLowerCase()}.pdf`);
      setTimeout(() => URL.revokeObjectURL(url), 1500);
    } catch {
      // Download silently ignored if data invalid
    }
  }, [dataUrl, fileName, title]);

  // Keyboard shortcuts
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        if (numPages > 1) {
          e.preventDefault();
          goToPage(currentPage + 1);
        }
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        if (numPages > 1) {
          e.preventDefault();
          goToPage(currentPage - 1);
        }
      } else if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        handleZoomIn();
      } else if (e.key === '-') {
        e.preventDefault();
        handleZoomOut();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose, numPages, currentPage, goToPage, handleZoomIn, handleZoomOut]);

  if (!open) return null;

  const displayError = error || parseError;
  const isBusy = loading || parsing;
  const pagesToRender =
    viewMode === 'single'
      ? [currentPage]
      : Array.from({ length: numPages }, (_, idx) => idx + 1);

  return (
    <div
      className="backdrop-enter fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-2 sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className={`modal-enter glass-panel w-full flex flex-col rounded-3xl overflow-hidden transition-all duration-200 ${
          expanded ? 'max-w-[98vw] h-[96vh]' : 'max-w-5xl h-[90vh]'
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-red-600/10 text-red-600 dark:bg-red-500/15 dark:text-red-400">
              <FileText className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                {title}
              </h2>
              <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {fileName && <span className="font-mono truncate">{fileName}</span>}
                {typeof fileSize === 'number' && fileSize > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums shrink-0">{fmtSize(fileSize)}</span>
                  </>
                )}
                {numPages > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums shrink-0">
                      {numPages} {numPages === 1 ? 'page' : 'pages'}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {(dataUrl || rawBytesRef.current) && (
              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Download</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              title={expanded ? 'Exit full screen' : 'Expand viewer'}
              aria-label={expanded ? 'Exit full screen' : 'Expand viewer'}
              className="hidden sm:flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {expanded ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close PDF viewer"
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Toolbar */}
        {pdfDoc && !displayError && !isBusy && (
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-5 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 shrink-0 text-xs">
            {/* Page Controls */}
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => goToPage(currentPage - 1)}
                disabled={currentPage <= 1}
                aria-label="Previous page"
                className="flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const parsed = parseInt(pageInput, 10);
                  if (!Number.isNaN(parsed)) goToPage(parsed);
                }}
                className="flex items-center gap-1 px-1"
              >
                <input
                  type="text"
                  inputMode="numeric"
                  value={pageInput}
                  onChange={(e) => setPageInput(e.target.value.replace(/[^0-9]/g, ''))}
                  onBlur={() => {
                    const parsed = parseInt(pageInput, 10);
                    if (!Number.isNaN(parsed)) {
                      goToPage(parsed);
                    } else {
                      setPageInput(String(currentPage));
                    }
                  }}
                  aria-label="Current page number"
                  className="w-10 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 py-1 text-center font-mono text-xs tabular-nums text-slate-900 dark:text-white"
                />
                <span className="text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                  / {numPages}
                </span>
              </form>
              <button
                type="button"
                onClick={() => goToPage(currentPage + 1)}
                disabled={currentPage >= numPages}
                aria-label="Next page"
                className="flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 cursor-pointer"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Zoom & View Mode */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <div className="inline-flex items-center rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 overflow-hidden">
                <button
                  type="button"
                  onClick={handleZoomOut}
                  aria-label="Zoom out"
                  className="flex h-7 w-7 items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
                >
                  <ZoomOut className="h-3.5 w-3.5" />
                </button>
                <span className="w-12 text-center font-mono text-[11px] font-semibold text-slate-700 dark:text-slate-200 tabular-nums border-x border-slate-200 dark:border-slate-700 py-1">
                  {Math.round(scale * 100)}%
                </span>
                <button
                  type="button"
                  onClick={handleZoomIn}
                  aria-label="Zoom in"
                  className="flex h-7 w-7 items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
                >
                  <ZoomIn className="h-3.5 w-3.5" />
                </button>
              </div>

              <button
                type="button"
                onClick={handleFitWidth}
                className="h-7 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer whitespace-nowrap"
              >
                Fit width
              </button>

              <button
                type="button"
                onClick={handleRotate}
                title="Rotate 90 degrees"
                aria-label="Rotate page"
                className="flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
              >
                <RotateCw className="h-3.5 w-3.5" />
              </button>

              {numPages > 1 && (
                <div className="hidden sm:inline-flex items-center rounded-md border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-900 p-0.5">
                  <button
                    type="button"
                    onClick={() => setViewMode('scroll')}
                    title="Continuous scroll"
                    className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold cursor-pointer ${
                      viewMode === 'scroll'
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    <ScrollText className="h-3 w-3" />
                    Scroll
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('single')}
                    title="Single page"
                    className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold cursor-pointer ${
                      viewMode === 'single'
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    <Square className="h-3 w-3" />
                    Single
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Viewport */}
        <div
          ref={scrollAreaRef}
          className="flex-1 overflow-auto bg-slate-200/70 dark:bg-[#0B1120] p-4 sm:p-6 custom-scrollbar"
        >
          {isBusy ? (
            <div className="h-full flex flex-col items-center justify-center gap-3 text-slate-600 dark:text-slate-300">
              <div className="h-8 w-8 rounded-full border-2 border-indigo-600 border-t-transparent animate-spin" />
              <div className="text-sm font-medium">
                {loading ? 'Loading PDF from library...' : 'Rendering document pages...'}
              </div>
            </div>
          ) : displayError ? (
            <div className="h-full flex flex-col items-center justify-center gap-3 max-w-md mx-auto text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400">
                <AlertTriangle className="h-6 w-6" />
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Could not display PDF preview
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400">{displayError}</p>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                {onRetry && (
                  <button
                    type="button"
                    onClick={onRetry}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Retry
                  </button>
                )}
                {dataUrl && (
                  <button
                    type="button"
                    onClick={handleDownload}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download PDF
                  </button>
                )}
              </div>
            </div>
          ) : pdfDoc ? (
            <div className="space-y-5 pb-4">
              {pagesToRender.map((pageNum) => (
                <PdfPageCanvas
                  key={`${pageNum}-${rotation}`}
                  pdf={pdfDoc}
                  pageNumber={pageNum}
                  scale={scale}
                  rotation={rotation}
                  onVisible={viewMode === 'scroll' ? handleVisiblePage : undefined}
                />
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
