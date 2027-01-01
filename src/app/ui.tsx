import { Volume2, X } from 'lucide-react';
import { type ReactNode, useEffect, useRef } from 'react';
import { MAX_STAGE } from '../core/srs';
import { LANG_NAMES, type Lang, LEVEL_NAMES, type Level, type Origin } from '../core/types';
import { canSpeak, speak } from './device';
import { store } from './store';

export function LevelTag({ level, long }: { level: Level; long?: boolean }) {
  return (
    <span className="tag" title={LEVEL_NAMES[level]}>
      {level}
      {long && ` · ${LEVEL_NAMES[level]}`}
    </span>
  );
}

export function LangTag({ lang, kind }: { lang: Lang; kind: 'learn' | 'know' }) {
  return (
    <span className={`tag tag-${kind}`} title={LANG_NAMES[lang]}>
      {lang.toUpperCase()}
    </span>
  );
}

export function Strength({ stage }: { stage: number }) {
  return (
    <span
      className="strength"
      role="img"
      aria-label={`Strength ${stage} of ${MAX_STAGE}`}
      title={`Strength ${stage} of ${MAX_STAGE}`}
    >
      {Array.from({ length: MAX_STAGE }, (_, i) => (
        <i key={i} className={i < stage ? 'on' : ''} />
      ))}
    </span>
  );
}

export function Bar({ value, label }: { value: number; label: string }) {
  const pct = Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <div
      className="bar"
      role="progressbar"
      aria-label={label}
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <i style={{ width: `${pct}%` }} />
    </div>
  );
}

export function Speak({ text, lang, label = 'Listen' }: { text: string; lang: Lang; label?: string }) {
  if (!canSpeak()) return null;
  return (
    <button
      type="button"
      className="icon-btn"
      aria-label={`${label}: ${text.slice(0, 40)}`}
      title={label}
      onClick={() => speak(text, lang, store.state.settings.speechRate)}
    >
      <Volume2 size={18} />
    </button>
  );
}

export function Loading({ label = 'Loading' }: { label?: string }) {
  return (
    <div className="state" role="status">
      <div className="spinner" />
      <p>{label}…</p>
    </div>
  );
}

export function ErrorState({
  title = 'Something went wrong',
  detail,
  retry,
}: {
  title?: string;
  detail?: string;
  retry?: () => void;
}) {
  return (
    <div className="state" role="alert">
      <h2>{title}</h2>
      {detail && <p>{detail}</p>}
      <div className="row">
        {retry && (
          <button type="button" className="btn primary" onClick={retry}>
            Try again
          </button>
        )}
        <a className="btn" href="#/">
          Back to library
        </a>
      </div>
    </div>
  );
}

export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty">
      <h3>{title}</h3>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: [T, ReactNode][];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map(([v, l]) => (
        <button type="button" key={v} aria-pressed={v === value} onClick={() => onChange(v)}>
          {l}
        </button>
      ))}
    </div>
  );
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      className="modal"
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      aria-label={title}
    >
      <div className="modal-body">
        <header className="row between">
          <h2>{title}</h2>
          <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}>
            <X size={20} />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}

export function OriginTag({ origin }: { origin: Origin }) {
  const t = { local: 'On this device', fake: 'Demo model', ai: 'AI' }[origin];
  return <span className={`tag origin-${origin}`}>{t}</span>;
}

export function Toggle({
  checked,
  onChange,
  label,
  hint,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  hint?: string;
}) {
  return (
    <label className="toggle">
      <span>
        <strong>{label}</strong>
        {hint && <small>{hint}</small>}
      </span>
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        aria-checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
    </label>
  );
}

export function Field({ label, children, className = '' }: { label: string; children: ReactNode; className?: string }) {
  return (
    // biome-ignore lint/a11y/noLabelWithoutControl: the control is passed as a child
    <label className={`field ${className}`}>
      <span>{label}</span>
      {children}
    </label>
  );
}
