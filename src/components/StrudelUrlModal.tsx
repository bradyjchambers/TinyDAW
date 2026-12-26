import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Code2, Link2, Plus, X } from 'lucide-react';
import { decodeStrudelUrl } from '../engine/strudelUrl';

export interface StrudelUrlModalProps {
  open: boolean;
  onClose: () => void;
  onAddCustomTrack: (code: string) => void;
  onLoadOverride: (code: string) => void;
}

export const StrudelUrlModal: React.FC<StrudelUrlModalProps> = ({
  open,
  onClose,
  onAddCustomTrack,
  onLoadOverride,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const headingId = useId();
  const [urlInput, setUrlInput] = useState('');

  useEffect(() => {
    const el = dialogRef.current;
    if (open) {
      if (el && !el.open) el.showModal();
    } else {
      if (el && el.open) el.close();
      setUrlInput('');
    }
  }, [open]);

  const decoded = useMemo(() => {
    if (!urlInput.trim()) return null;
    return decodeStrudelUrl(urlInput);
  }, [urlInput]);

  return (
    <dialog
      ref={dialogRef}
      className="studio-dialog strudel-url-dialog"
      aria-labelledby={headingId}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div className="dialog-card">
        <div className="dialog-head">
          <h2 id={headingId}>Import strudel.cc URL</h2>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close Import strudel.cc URL dialog"
          >
            <X size={16} />
          </button>
        </div>

        <div className="dialog-content strudel-url-body">
          <label className="strudel-url-label" htmlFor="strudel-url-input">
            <Link2 size={12} aria-hidden="true" />
            <span>Paste a strudel.cc/# link or base64 code hash</span>
          </label>
          <input
            id="strudel-url-input"
            name="strudel-url-input"
            type="text"
            className="strudel-url-input"
            placeholder="https://strudel.cc/#cygiYmQgc2QiKQ=="
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            autoFocus
          />

          {decoded && !decoded.ok && (
            <div className="eval-error-banner" role="alert">
              {decoded.error}
            </div>
          )}

          {decoded && decoded.ok && (
            <div className="strudel-url-preview-wrap">
              <span className="sd-control-label">Decoded Strudel Preview</span>
              <pre className="strudel-url-preview">
                <code>{decoded.code}</code>
              </pre>
            </div>
          )}

          <div className="strudel-url-actions">
            <button
              type="button"
              className="mini-btn accent"
              disabled={!decoded || !decoded.ok}
              onClick={() => {
                if (!decoded || !decoded.ok) return;
                onAddCustomTrack(decoded.code);
                onClose();
              }}
            >
              <Plus size={12} aria-hidden="true" />
              <span>Add as Custom Track</span>
            </button>
            <button
              type="button"
              className="mini-btn"
              disabled={!decoded || !decoded.ok}
              onClick={() => {
                if (!decoded || !decoded.ok) return;
                onLoadOverride(decoded.code);
                onClose();
              }}
            >
              <Code2 size={12} aria-hidden="true" />
              <span>Load in Code Override</span>
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
};
