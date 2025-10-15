import React from 'react';

export default function StudioToolbar({
  onFullscreen,
  onPopout,
  onDownload,
}: {
  onFullscreen: () => void;
  onPopout: () => void;
  onDownload: () => void;
}) {
  return (
    <div className="studio-toolbar flex items-center justify-between px-4 py-3 border-b bg-glass/70">
      <div className="flex items-center space-x-3">
        <button
          onClick={onPopout}
          aria-label="Pop out viewer"
          className="studio-btn studio-btn-ghost"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
            <path
              d="M14 3h7v7"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M10 14L21 3"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M21 21H3V3"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>

        <button
          onClick={onFullscreen}
          aria-label="Toggle fullscreen"
          className="studio-btn studio-btn-ghost"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
            <path
              d="M8 3H3v5"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M16 21h5v-5"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M3 21h5v-5"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M21 3h-5v5"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>

        <button
          onClick={onDownload}
          aria-label="Download PDF"
          className="studio-btn studio-btn-primary"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
            <path
              d="M21 15v4a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-4"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M7 10l5 5 5-5"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M12 15V3"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      </div>

      <div className="flex items-center space-x-4">
        <div className="text-sm text-text-secondary hidden sm:block">
          Viewer • Fit-width / Fit-page / Zoom
        </div>
        <div className="flex items-center space-x-2">
          <div className="text-xs text-text-secondary">Zoom</div>
          <div className="text-sm font-medium">100%</div>
        </div>
      </div>
    </div>
  );
}
