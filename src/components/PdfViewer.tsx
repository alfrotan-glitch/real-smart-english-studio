import React, { useEffect, useRef, useState } from 'react';
import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist';
import type { PDFDocumentProxy } from 'pdfjs-dist';

// Configure worker (use bundled worker)
try {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const pdfjsWorker = require('pdfjs-dist/build/pdf.worker.entry');
  GlobalWorkerOptions.workerSrc = pdfjsWorker;
} catch (e) {
  // fallback - worker will be loaded by bundler when available
}

export default function PdfViewer({ url, fit = 'width' }: { url: string; fit?: 'width' | 'page' }) {
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(0);
  const [zoom, setZoom] = useState(1);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [thumbs, setThumbs] = useState<Record<number, string>>({});
  const thumbRequests = useRef<Record<number, boolean>>({});
  const thumbsRef = useRef<HTMLDivElement | null>(null);
  const [showHelp, setShowHelp] = useState(false);

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      try {
        const doc = await getDocument(url).promise;
        if (!mounted) return;
        setPdf(doc);
        setPages(doc.numPages);
        setPage(1);
        // start generating thumbnails for first batch in background
        const batch = Math.min(doc.numPages, 50);
        for (let i = 1; i <= batch; i++) {
          // schedule slowly to avoid blocking
          // eslint-disable-next-line @typescript-eslint/no-loop-func
          setTimeout(() => void renderThumbnail(doc, i), i * 60);
        }
      } catch (err) {
        console.error('Failed to load PDF', err);
      }
    };
    load();
    return () => {
      mounted = false;
      pdf?.destroy();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url]);

  // Render a thumbnail for a page to a data URL
  async function renderThumbnail(doc: PDFDocumentProxy, pageNum: number) {
    if (thumbRequests.current[pageNum]) return;
    thumbRequests.current[pageNum] = true;
    try {
      const p = await doc.getPage(pageNum);
      const viewport = p.getViewport({ scale: 1 });
      const targetWidth = 140;
      const scale = targetWidth / viewport.width;
      const vp = p.getViewport({ scale });
      const canvas = document.createElement('canvas');
      canvas.width = Math.floor(vp.width);
      canvas.height = Math.floor(vp.height);
      const ctx = canvas.getContext('2d');
      const task = p.render({ canvas, viewport: vp });
      await task.promise;
      const data = canvas.toDataURL('image/png');
      setThumbs((s) => ({ ...s, [pageNum]: data }));
    } catch (err) {
      // swallow
    }
  }

  useEffect(() => {
    if (!pdf) return;
    let cancelled = false;
    const render = async () => {
      try {
        const p = await pdf.getPage(page);
        // compute viewport scale. If fit-to-width, derive scale from container width
        const container = containerRef.current;
        let scale = zoom;
        if (fit === 'width' && container) {
          const vp = p.getViewport({ scale: 1 });
          const available = Math.min(container.clientWidth, vp.width, 1100);
          scale = available / vp.width;
        }
        const viewport = p.getViewport({ scale });
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        const renderTask = p.render({ canvas, viewport });
        await renderTask.promise;
        if (cancelled) return;
        // pre-render adjacent pages into offscreen canvases to warm cache
        if (page > 1) void preRenderPage(pdf, page - 1);
        if (page < (pages || 1)) void preRenderPage(pdf, page + 1);
      } catch (err) {
        console.error('render error', err);
      }
    };
    render();
    return () => {
      cancelled = true;
    };
  }, [pdf, page, zoom]);

  // when pdf or fit changes, trigger reflow: set zoom default
  useEffect(() => {
    if (!pdf) return;
    if (fit === 'width') {
      // recompute zoom using container width
      const applyFit = async () => {
        try {
          const p = await pdf.getPage(page);
          const vp = p.getViewport({ scale: 1 });
          const container = containerRef.current;
          if (!container) return;
          const available = Math.min(container.clientWidth, vp.width, 1100);
          const newScale = available / vp.width;
          setZoom(newScale);
        } catch {}
      };
      void applyFit();
    }
  }, [fit, pdf]);

  // Pre-render a page to an offscreen canvas (not attached) to speed next render
  async function preRenderPage(doc: PDFDocumentProxy, pageNum: number) {
    try {
      const p = await doc.getPage(pageNum);
      const vp = p.getViewport({ scale: Math.max(1, 1) });
      const canvas = document.createElement('canvas');
      canvas.width = Math.floor(vp.width);
      canvas.height = Math.floor(vp.height);
      const task = p.render({ canvas, viewport: vp });
      await task.promise;
      // allow GC
    } catch (err) {
      // ignore
    }
  }

  // Keyboard navigation and announcements
  useEffect(() => {
    const container = containerRef.current ?? document;
    const announcer = document.getElementById('app-announcer');
    function announce(msg: string) {
      if (announcer) announcer.textContent = msg;
    }
    const handler = (e: KeyboardEvent) => {
      // Ignore if focus is in an input
      const tgt = e.target as HTMLElement | null;
      if (tgt && (tgt.tagName === 'INPUT' || tgt.tagName === 'TEXTAREA' || tgt.isContentEditable))
        return;

      if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        e.preventDefault();
        setPage((p) => {
          const next = Math.min(pages || 1, p + 1);
          announce(`Page ${next} of ${pages}`);
          return next;
        });
      }
      if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        setPage((p) => {
          const prev = Math.max(1, p - 1);
          announce(`Page ${prev} of ${pages}`);
          return prev;
        });
      }
      if (e.key === 'Home') {
        e.preventDefault();
        setPage(1);
        announce(`Page 1 of ${pages}`);
      }
      if (e.key === 'End') {
        e.preventDefault();
        setPage(pages || 1);
        announce(`Page ${pages} of ${pages}`);
      }
      if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        setZoom((z) => {
          const next = Math.min(3, Math.round((z + 0.25) * 100) / 100);
          announce(`Zoom ${Math.round(next * 100)} percent`);
          return next;
        });
      }
      if (e.key === '-') {
        e.preventDefault();
        setZoom((z) => {
          const next = Math.max(0.5, Math.round((z - 0.25) * 100) / 100);
          announce(`Zoom ${Math.round(next * 100)} percent`);
          return next;
        });
      }
      if (e.key === 'F1' || e.key === '?') {
        e.preventDefault();
        setShowHelp((s) => !s);
      }
    };

    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [pages]);

  // Auto-scroll thumbnail list to keep active thumb visible
  useEffect(() => {
    if (!thumbsRef.current) return;
    const container = thumbsRef.current;
    const buttons = Array.from(container.querySelectorAll('button')) as HTMLElement[];
    // If the exact thumbnail exists (data URL present), scroll to it. Otherwise find nearest generated thumb.
    const hasThumb = (idx: number) => !!thumbs[idx];
    const targetIndex = (() => {
      if (hasThumb(page)) return page - 1;
      // search nearest offset
      const max = Math.max(5, Math.floor((pages || 0) / 10));
      for (let off = 1; off <= (pages || 0); off++) {
        const a = page - off;
        const b = page + off;
        if (a >= 1 && hasThumb(a)) return a - 1;
        if (b <= (pages || 0) && hasThumb(b)) return b - 1;
      }
      return -1;
    })();

    if (targetIndex >= 0 && buttons[targetIndex]) {
      const active = buttons[targetIndex];
      const containerRect = container.getBoundingClientRect();
      const activeRect = active.getBoundingClientRect();
      const offset =
        activeRect.top - containerRect.top - containerRect.height / 2 + activeRect.height / 2;
      container.scrollBy({ top: offset, behavior: 'smooth' });
    }

    // Ensure a thumbnail for the current page is being generated soon
    if (pdf) {
      if (!hasThumb(page)) void renderThumbnail(pdf, page);
      // warm nearby thumbnails
      if (page > 1 && !hasThumb(page - 1)) void renderThumbnail(pdf, page - 1);
      if (page < (pages || 1) && !hasThumb(page + 1)) void renderThumbnail(pdf, page + 1);
    }
  }, [page]);

  // Close help overlay on Escape when open
  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && showHelp) setShowHelp(false);
    };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [showHelp]);

  return (
    <div className="pdf-viewer flex flex-row gap-4">
      <aside
        className="pdf-thumbs w-36 overflow-auto p-2"
        aria-label="Page thumbnails"
        ref={thumbsRef}
      >
        {Array.from({ length: pages || 0 }).map((_, i) => {
          const idx = i + 1;
          const src = thumbs[idx];
          return (
            <button
              key={idx}
              onClick={() => setPage(idx)}
              className={`w-full mb-2 p-1 text-left rounded hover:bg-white/3 ${page === idx ? 'ring-2 ring-brand-from/60' : ''}`}
              aria-label={`Go to page ${idx}`}
            >
              {src ? (
                <img src={src} alt={`Page ${idx} thumbnail`} className="w-full rounded" />
              ) : (
                <div className="h-20 bg-white/6 rounded flex items-center justify-center text-xs text-text-secondary">
                  {idx}
                </div>
              )}
            </button>
          );
        })}
      </aside>

      <div className="flex-1" ref={containerRef} tabIndex={0} aria-label="PDF viewer">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center space-x-2">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-3 py-1 border rounded"
            >
              Prev
            </button>
            <button
              onClick={() => setPage((p) => Math.min(pages || 1, p + 1))}
              className="px-3 py-1 border rounded"
            >
              Next
            </button>
            <div className="text-sm">
              Page {page} / {pages || '—'}
            </div>
          </div>
          <div className="flex items-center space-x-2">
            <button
              onClick={() => setZoom((z) => Math.max(0.5, Math.round((z - 0.25) * 100) / 100))}
              className="px-2 py-1 border rounded"
            >
              -
            </button>
            <div className="text-sm">{Math.round(zoom * 100)}%</div>
            <button
              onClick={() => setZoom((z) => Math.min(3, Math.round((z + 0.25) * 100) / 100))}
              className="px-2 py-1 border rounded"
            >
              +
            </button>
          </div>
        </div>

        <div style={{ overflow: 'auto' }}>
          <canvas
            ref={canvasRef}
            style={{ display: 'block', margin: '0 auto', maxWidth: '100%' }}
          />
        </div>
      </div>

      {/* Help overlay */}
      {showHelp && (
        <div
          className="pdf-help-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="PDF viewer help"
        >
          <div className="pdf-help-card">
            <h3 className="text-lg font-semibold">Viewer shortcuts</h3>
            <ul className="mt-3 list-disc ml-5">
              <li>
                <strong>← / PageUp</strong> — previous page
              </li>
              <li>
                <strong>→ / PageDown</strong> — next page
              </li>
              <li>
                <strong>Home / End</strong> — first / last page
              </li>
              <li>
                <strong>+ / -</strong> — zoom in / out
              </li>
              <li>
                <strong>F1 / ?</strong> — toggle this help
              </li>
              <li>
                <strong>Esc</strong> — close this help
              </li>
            </ul>
            <div className="mt-4 text-right">
              <button onClick={() => setShowHelp(false)} className="px-3 py-1 border rounded">
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
