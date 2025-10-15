import React, { useRef, useEffect } from 'react';

import { useAppStore } from '../../../store/appStore';

import StudioToolbar from '../../../components/StudioToolbar';
const PdfViewer = React.lazy(() => import('../../../components/PdfViewer'));
import '../../../styles/studio.css';

const PanelHeader: React.FC<{ title: string }> = ({ title }) => (
  <div className="px-4 py-2 border-b bg-glass/60 text-sm font-medium">{title}</div>
);

export default function StudioOutput() {
  const assets = [
    { id: 'booklet', label: 'Booklet' },
    { id: 'pdf', label: 'PDF' },
    { id: 'script', label: 'Script' },
    { id: 'srt', label: 'SRT/VTT' },
  ];
  const [selected, setSelected] = React.useState(assets[0]?.id ?? 'booklet');
  const [zoom, setZoom] = React.useState<number>(100);
  const [fit, setFit] = React.useState<'width' | 'page'>('width');
  const setCurrentScreen = useAppStore((s) => s.setCurrentScreen);
  const leftRef = useRef<HTMLDivElement | null>(null);
  const centerRef = useRef<HTMLDivElement | null>(null);
  const rightRef = useRef<HTMLDivElement | null>(null);
  const LS_KEY = 'studio:panelWidths';

  // restore widths
  useEffect(() => {
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as { left?: number; right?: number };
      if (parsed.left && leftRef.current) leftRef.current.style.width = parsed.left + 'px';
      if (parsed.right && rightRef.current) rightRef.current.style.width = parsed.right + 'px';
    } catch {}
    // ensure sensible defaults if nothing persisted
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (!raw) {
        if (leftRef.current) leftRef.current.style.width = '260px';
        if (rightRef.current) rightRef.current.style.width = '320px';
      }
    } catch {}
  }, []);

  // Simple drag-to-resize between left-center and center-right
  useEffect(() => {
    const leftEl = leftRef.current;
    const centerEl = centerRef.current;
    const rightEl = rightRef.current;
    if (!leftEl || !centerEl || !rightEl) return;

    const leftResizer = leftEl.parentElement?.querySelector('.left-resizer') as HTMLElement | null;
    const rightResizer = rightEl.parentElement?.querySelector(
      '.right-resizer'
    ) as HTMLElement | null;
    let startX = 0;
    let startLeftW = 0;
    let startRightW = 0;

    function onPointerDownLeft(e: PointerEvent) {
      if (!leftEl) return;
      startX = e.clientX;
      startLeftW = leftEl.getBoundingClientRect().width;
      try {
        (e.target as Element).setPointerCapture?.((e as any).pointerId ?? 0);
      } catch {}
      const onMove = (ev: PointerEvent) => {
        if (!leftEl) return;
        const dx = ev.clientX - startX;
        const next = Math.max(180, startLeftW + dx);
        leftEl.style.width = next + 'px';
      };
      const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        // persist
        try {
          const leftW = leftEl?.getBoundingClientRect().width ?? 0;
          const rightW = rightEl?.getBoundingClientRect().width ?? 0;
          localStorage.setItem(
            LS_KEY,
            JSON.stringify({ left: Math.round(leftW), right: Math.round(rightW) })
          );
        } catch {}
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    }

    function onPointerDownRight(e: PointerEvent) {
      if (!rightEl) return;
      startX = e.clientX;
      startRightW = rightEl.getBoundingClientRect().width;
      const onMove = (ev: PointerEvent) => {
        if (!rightEl) return;
        const dx = startX - ev.clientX;
        const next = Math.max(200, startRightW + dx);
        rightEl.style.width = next + 'px';
      };
      const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        try {
          const leftW = leftEl?.getBoundingClientRect().width ?? 0;
          const rightW = rightEl?.getBoundingClientRect().width ?? 0;
          localStorage.setItem(
            LS_KEY,
            JSON.stringify({ left: Math.round(leftW), right: Math.round(rightW) })
          );
        } catch {}
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    }

    leftResizer?.addEventListener('pointerdown', onPointerDownLeft as any);
    rightResizer?.addEventListener('pointerdown', onPointerDownRight as any);
    return () => {
      leftResizer?.removeEventListener('pointerdown', onPointerDownLeft as any);
      rightResizer?.removeEventListener('pointerdown', onPointerDownRight as any);
    };
  }, []);

  return (
    <div className="studio-output h-full flex flex-col">
      <div className="flex-grow flex overflow-hidden">
        <aside ref={leftRef} className="w-64 min-w-[220px] border-r overflow-auto bg-surface/50">
          <PanelHeader title="Assets" />
          <div className="p-3">
            <input placeholder="Search assets" className="w-full p-2 rounded border" />
            <ul className="mt-3 space-y-2">
              {assets.map((a) => (
                <li key={a.id}>
                  <button
                    onClick={() => setSelected(a.id)}
                    className={`w-full text-left px-3 py-2 rounded ${selected === a.id ? 'bg-primary/80 text-white' : 'hover:bg-white/5'}`}
                  >
                    {a.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </aside>

        <div className="left-resizer resizer" aria-hidden="true" />
        <main ref={centerRef} className="flex-grow bg-paper p-0 overflow-auto flex flex-col">
          <PanelHeader title="Viewer" />
          <StudioToolbar
            onFullscreen={() => {
              const el = centerRef.current;
              if (!el) return;
              if (document.fullscreenElement) document.exitFullscreen();
              else el.requestFullscreen?.();
            }}
            onPopout={() => {
              // Open the current viewer in a new tab (pop-out)
              window.open('about:blank', '_blank')?.document?.write('<h3>Pop-out Viewer</h3>');
            }}
            onDownload={() => {
              // For prototype, download a sample PDF by redirecting
              const url = 'https://mozilla.github.io/pdf.js/web/compressed.tracemonkey-pldi-09.pdf';
              const a = document.createElement('a');
              a.href = url;
              a.download = 'booklet.pdf';
              document.body.appendChild(a);
              a.click();
              a.remove();
            }}
          />
          <div className="mt-4 px-6">
            {selected === 'booklet' && (
              <div>
                <h2 className="text-2xl font-semibold">Booklet Viewer</h2>
                <p className="mt-2 text-text-secondary">
                  This is a full-size viewer area. Use Fit-width / Fit-page controls here.
                </p>
                <div className="mt-6 paper text-black viewer-wrap">
                  <div className="viewer-canvas p-6" style={{ minHeight: 420 }}>
                    <h3>Sample Booklet Title</h3>
                    <p className="mt-2">
                      Lorem ipsum dolor sit amet, consectetur adipiscing elit. Integer nec odio.
                    </p>
                  </div>
                </div>
              </div>
            )}
            {selected === 'pdf' && (
              <div>
                <h2 className="text-2xl font-semibold">PDF Viewer</h2>
                <div className="mt-4 flex items-center space-x-2">
                  <button
                    onClick={() => setZoom((z) => Math.max(50, z - 25))}
                    className="px-3 py-1 border rounded"
                  >
                    -
                  </button>
                  <div>Zoom: {zoom}%</div>
                  <button
                    onClick={() => setZoom((z) => Math.min(300, z + 25))}
                    className="px-3 py-1 border rounded"
                  >
                    +
                  </button>
                  <button onClick={() => setFit('width')} className="px-3 py-1 border rounded">
                    Fit width
                  </button>
                  <button onClick={() => setFit('page')} className="px-3 py-1 border rounded">
                    Fit page
                  </button>
                </div>
                <div className="mt-4 paper viewer-wrap">
                  <div className="viewer-canvas" style={{ minHeight: 420 }}>
                    <React.Suspense
                      fallback={<div className="p-6 text-text-secondary">Loading PDF…</div>}
                    >
                      <PdfViewer
                        fit={fit}
                        url="https://mozilla.github.io/pdf.js/web/compressed.tracemonkey-pldi-09.pdf"
                      />
                    </React.Suspense>
                  </div>
                </div>
              </div>
            )}
            {selected === 'script' && (
              <div className="columns-2 gap-8">
                <div className="break-inside-avoid">
                  <h3 className="font-semibold">Script</h3>
                  <p>Speaker: Luna</p>
                  <p className="mt-3">Welcome to today's lesson...</p>
                </div>
                <aside className="pl-6">
                  <h4 className="font-medium">Outline</h4>
                  <ul className="mt-2 list-disc ml-5">
                    <li>Intro</li>
                    <li>Dialogue</li>
                    <li>Practice</li>
                  </ul>
                </aside>
              </div>
            )}
            {selected === 'srt' && (
              <div>
                <h2 className="text-2xl font-semibold">SRT / VTT</h2>
                <pre className="mt-3 bg-black/80 text-white p-4 rounded">{`1\n00:00:00,000 --> 00:00:05,000\nHello world.`}</pre>
              </div>
            )}
          </div>
        </main>

        <div className="right-resizer resizer" aria-hidden="true" />
        <aside ref={rightRef} className="w-80 min-w-[240px] border-l bg-glass/60 overflow-auto">
          <PanelHeader title="Properties & Actions" />
          <div className="p-4 space-y-3">
            <div>
              <strong>Selected:</strong>
              <div className="mt-1">{selected}</div>
            </div>
            <div className="flex space-x-2">
              <button className="px-3 py-2 bg-primary text-white rounded">Download</button>
              <button
                className="px-3 py-2 border rounded"
                onClick={() => window.open('/', '_blank')}
              >
                Open
              </button>
            </div>
            <div>
              <button
                className="mt-6 px-3 py-2 text-sm"
                onClick={() => setCurrentScreen('builder')}
              >
                Back to Builder
              </button>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
