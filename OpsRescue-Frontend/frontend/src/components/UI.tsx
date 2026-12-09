import { X, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import type { IncidentStatus, Severity } from '../types';

export function PageHeading({ eyebrow, title, description, actions }: { eyebrow: string; title: string; description: string; actions?: ReactNode }) {
  return (
    <div className="page-heading">
      <div>
        <div className="eyebrow">{eyebrow}</div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </div>
  );
}

export function KpiCard({ label, value, detail, icon: Icon, tone = 'blue' }: { label: string; value: string; detail: string; icon: LucideIcon; tone?: 'blue' | 'red' | 'yellow' | 'green' }) {
  return (
    <article className="kpi-card">
      <div className={`kpi-icon kpi-icon-${tone}`}><Icon size={17} strokeWidth={1.7} /></div>
      <div className="kpi-label">{label}</div>
      <div className="kpi-value">{value}</div>
      <div className="kpi-detail">{detail}</div>
    </article>
  );
}

export function SeverityBadge({ severity }: { severity?: Severity | string | null }) {
  const label = typeof severity === 'string' && severity.trim() ? severity.trim() : 'UNKNOWN';
  const normalized = label.toUpperCase();
  const tone = normalized.includes('CRITICAL') ? 'critical' : normalized.includes('HIGH') ? 'high' : normalized.includes('MEDIUM') ? 'medium' : 'low';
  return <span className={`badge badge-${tone}`}><span className="badge-dot" />{label}</span>;
}

export function StatusBadge({ status }: { status?: IncidentStatus | string | null }) {
  const text = typeof status === 'string' && status.trim() ? status.trim() : 'UNKNOWN';
  const normalized = text.toUpperCase();
  const tone = normalized.includes('RESOLVED') || normalized.includes('TRIAGED') ? 'success'
    : normalized.includes('CRITICAL') || normalized.includes('ACTION') ? 'critical'
      : normalized.includes('PENDING') ? 'warning'
        : normalized.includes('MITIGAT') ? 'blue' : 'neutral';
  return <span className={`status-badge status-${tone}`}>{text}</span>;
}

export function Modal({ title, description, onClose, children, wide = false }: { title: string; description?: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className={`modal ${wide ? 'modal-wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <header className="modal-header">
          <div><h2>{title}</h2>{description && <p>{description}</p>}</div>
          <button className="icon-button" type="button" aria-label="Close dialog" onClick={onClose}><X size={18} /></button>
        </header>
        <div className="modal-content">{children}</div>
      </section>
    </div>
  );
}
