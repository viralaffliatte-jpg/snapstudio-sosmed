import { useState, type FormEvent } from 'react';
import { X, Server, Check } from 'lucide-react';
import type { ExtractorSettings } from '../types';

interface ExtractorSettingsModalProps {
  open: boolean;
  settings: ExtractorSettings;
  onSave: (next: ExtractorSettings) => void;
  onClose: () => void;
}

export function ExtractorSettingsModal({
  open,
  settings,
  onSave,
  onClose,
}: ExtractorSettingsModalProps) {
  const [url, setUrl] = useState(settings.customExtractorUrl);
  const [key, setKey] = useState(settings.customExtractorKey);

  if (!open) return null;

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    onSave({
      customExtractorUrl: url.trim(),
      customExtractorKey: key.trim(),
    });
    onClose();
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="ext-modal-title">
      <div className="modal-card">
        <div className="modal-header">
          <div className="modal-title-row">
            <Server size={18} />
            <h2 id="ext-modal-title">Pluggable Extractor API</h2>
          </div>
          <button type="button" className="icon-btn-muted" onClick={onClose} aria-label="Close settings">
            <X size={18} />
          </button>
        </div>

        <p className="modal-desc">
          Out of the box, <code>/api/resolve</code> fetches official oEmbed &amp; OpenGraph
          metadata. Connect your own Cobalt-compatible or <code>yt-dlp</code> HTTP endpoint
          here to unlock direct MP4 stream extraction. Values stay in your browser&apos;s
          localStorage.
        </p>

        <form onSubmit={handleSubmit} className="modal-form">
          <div className="field">
            <label htmlFor="ext-url">Extractor Endpoint URL</label>
            <input
              id="ext-url"
              type="url"
              placeholder="https://your-cobalt-or-extractor.example.com/"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="ext-key">API Key (Optional)</label>
            <input
              id="ext-key"
              type="password"
              placeholder="Api-Key ... or Bearer token"
              value={key}
              onChange={(e) => setKey(e.target.value)}
            />
          </div>

          <div className="modal-actions">
            <button
              type="button"
              className="btn-ghost"
              onClick={() => {
                setUrl('');
                setKey('');
                onSave({ customExtractorUrl: '', customExtractorKey: '' });
                onClose();
              }}
            >
              Clear
            </button>
            <button type="submit" className="btn-primary">
              <Check size={15} />
              <span>Save Settings</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
