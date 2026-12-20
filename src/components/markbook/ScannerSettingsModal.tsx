import { Eye, EyeOff, KeyRound, ShieldCheck, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_SCANNER_MODEL,
  parseApiKeysInput,
  PRESET_SCANNER_MODELS,
  UNCONFIGURED_PROXY_STATUS,
  type ProxyStatus,
  type ScannerSettings,
} from '../../engine/marksheetScanner';

export interface ScannerSettingsModalProps {
  settings: ScannerSettings;
  proxyStatus?: ProxyStatus;
  onSave: (next: ScannerSettings) => void;
  onClose: () => void;
}

export function ScannerSettingsModal({
  settings,
  proxyStatus = UNCONFIGURED_PROXY_STATUS,
  onSave,
  onClose,
}: ScannerSettingsModalProps) {
  const [keysText, setKeysText] = useState(() => settings.apiKeys.join('\n'));
  const [model, setModel] = useState(
    () => settings.model || DEFAULT_SCANNER_MODEL,
  );
  const [showKeys, setShowKeys] = useState(false);

  const parsedLocalKeys = useMemo(() => parseApiKeysInput(keysText), [keysText]);
  const isProxyActive = proxyStatus.configured && proxyStatus.keyCount > 0;
  const activeCount = isProxyActive
    ? proxyStatus.keyCount
    : parsedLocalKeys.length;
  const activeSourceLabel = isProxyActive
    ? 'secured on server'
    : parsedLocalKeys.length > 0
      ? 'from browser settings'
      : 'none configured';

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown, true);
    return () => document.removeEventListener('keydown', handleKeyDown, true);
  }, [onClose]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      apiKeys: parsedLocalKeys,
      model: model.trim() || DEFAULT_SCANNER_MODEL,
    });
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Scanner Settings"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="no-print safe-pb-modal fixed inset-0 z-[60] flex items-center justify-center bg-ink/50 p-4 backdrop-blur-[1px]"
    >
      <div className="max-h-[90dvh] w-full max-w-[560px] overflow-y-auto rounded-xl border border-border-strong bg-surface-elevated shadow-xl">
        <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <h2 className="text-[16px] font-bold text-ink">Scanner Settings</h2>
            <span
              data-testid="active-keys-badge"
              className={`tabular-nums rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${
                activeCount > 0
                  ? 'bg-ready-bg text-ready'
                  : 'bg-[#fef2f2] text-[#991b1b]'
              }`}
            >
              {isProxyActive
                ? `Server Proxy Active (${proxyStatus.keyCount} ${proxyStatus.keyCount === 1 ? 'key' : 'keys'} secured on server)`
                : `${activeCount} ${activeCount === 1 ? 'key' : 'keys'} active`}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close scanner settings"
            className="studio-transition rounded-md p-1 text-ink-muted hover:bg-surface hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 p-5">
          {/* Server Proxy Status or Optional Browser BYOK Fallback */}
          {isProxyActive ? (
            <div
              data-testid="server-proxy-banner"
              className="flex items-start gap-3 rounded-lg border border-ready/30 bg-ready-bg px-3.5 py-3 text-[13px] leading-relaxed text-ready"
            >
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <p className="font-semibold">
                  Server Proxy Active ({proxyStatus.keyCount}{' '}
                  {proxyStatus.keyCount === 1 ? 'key' : 'keys'} secured on server)
                </p>
                <p className="mt-0.5 text-[12.5px] opacity-90">
                  Scans, worksheet remixes, and lesson plan requests are routed securely through the server proxy (<code>/api/scan-marksheet</code>) with automatic round-robin rotation and HTTP 429/403 failover. No API keys are stored in or exposed to your browser.
                </p>
              </div>
            </div>
          ) : (
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label
                  htmlFor="scanner-api-keys-textarea"
                  className="flex items-center gap-1.5 text-[13.5px] font-semibold text-ink"
                >
                  <KeyRound className="h-4 w-4 text-ink-muted" />
                  <span>Gemini API key pool — local fallback (one key per line)</span>
                </label>
                <button
                  type="button"
                  onClick={() => setShowKeys((v) => !v)}
                  className="studio-transition inline-flex items-center gap-1 rounded px-2 py-0.5 text-[12.5px] font-medium text-ink-muted hover:bg-surface hover:text-ink"
                >
                  {showKeys ? (
                    <>
                      <EyeOff className="h-3.5 w-3.5" />
                      <span>Mask keys</span>
                    </>
                  ) : (
                    <>
                      <Eye className="h-3.5 w-3.5" />
                      <span>Show keys</span>
                    </>
                  )}
                </button>
              </div>

              <textarea
                id="scanner-api-keys-textarea"
                rows={5}
                value={keysText}
                onChange={(e) => setKeysText(e.target.value)}
                spellCheck={false}
                autoComplete="off"
                placeholder={'AIzaSy...\nAIzaSy...\nAIzaSy...'}
                style={
                  showKeys
                    ? undefined
                    : ({ WebkitTextSecurity: 'disc' } as React.CSSProperties)
                }
                className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-[13px] leading-relaxed text-ink placeholder:text-ink-muted/65 focus:border-accent focus:bg-surface-elevated focus:outline-none"
              />
              <p className="mt-1.5 text-[12.5px] text-ink-muted">
                Active pool: <strong className="font-semibold text-ink">{activeCount}</strong> ({activeSourceLabel}). Server proxy is unavailable; requests will rotate across your browser-saved keys and fail over on rate limits (HTTP 429 / 403).
              </p>
            </div>
          )}

          {/* Model Selector */}
          <div>
            <span className="mb-1.5 block text-[13.5px] font-semibold text-ink">
              Gemini model
            </span>
            <div
              role="radiogroup"
              aria-label="Preset Gemini models"
              className="grid grid-cols-2 gap-1.5 rounded-lg border border-border bg-surface p-1"
            >
              {PRESET_SCANNER_MODELS.map((preset) => {
                const active = model === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setModel(preset)}
                    className={`studio-transition rounded-md px-2.5 py-1.5 text-left text-[13px] font-medium ${
                      preset === DEFAULT_SCANNER_MODEL ? 'col-span-2' : ''
                    } ${
                      active
                        ? 'bg-ink text-white'
                        : 'text-ink-muted hover:bg-surface-elevated hover:text-ink'
                    }`}
                  >
                    {preset}
                    {preset === DEFAULT_SCANNER_MODEL && (
                      <span
                        className={`ml-1.5 text-[11.5px] ${
                          active ? 'text-white/80' : 'text-ink-muted'
                        }`}
                      >
                        (Default)
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="mt-2.5">
              <label
                htmlFor="scanner-custom-model"
                className="mb-1 block text-[12.5px] font-medium text-ink-muted"
              >
                Custom model override
              </label>
              <input
                id="scanner-custom-model"
                type="text"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                spellCheck={false}
                placeholder={DEFAULT_SCANNER_MODEL}
                className="w-full rounded-lg border border-border bg-surface px-3 py-1.5 text-[13px] font-medium text-ink focus:border-accent focus:bg-surface-elevated focus:outline-none"
              />
            </div>
          </div>

          {/* Privacy Note */}
          <div className="flex items-start gap-2.5 rounded-lg border border-border bg-surface px-3.5 py-3 text-[12.5px] leading-relaxed text-ink-muted">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
            <p>
              {isProxyActive
                ? 'Gemini API keys are stored strictly on the server and never sent to your browser. Marksheet photos, worksheet remix prompts, and lesson plan requests are routed transiently to Google Gemini and are never stored by Primary Hisaabu.'
                : 'Local fallback keys are saved only in this browser\u2019s local storage. Marksheet photos, worksheet remix prompts, and lesson plan requests are sent directly from your browser to the Google Gemini API and are never stored by Primary Hisaabu.'}
            </p>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
            <button
              type="button"
              onClick={onClose}
              className="studio-transition rounded-lg border border-border bg-surface px-3.5 py-2 text-[13px] font-medium text-ink hover:border-border-strong"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="studio-transition rounded-lg bg-accent px-4 py-2 text-[13px] font-semibold text-white hover:bg-accent-hover"
            >
              Save Settings
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
