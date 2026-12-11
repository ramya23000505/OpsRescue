import { Search, SlidersHorizontal, X } from 'lucide-react';
import { useEffect, useState } from 'react';

export type FilterChip = { id: string; label: string; onRemove: () => void };
export type FilterOption = { value: string; label: string };

type FilterBarProps = {
  queueLabel: string;
  search: string;
  onSearch: (value: string) => void;
  searchPlaceholder: string;
  severity: string;
  onSeverityChange: (value: string) => void;
  severityOptions: FilterOption[];
  status: string;
  onStatusChange: (value: string) => void;
  statusOptions: FilterOption[];
  sort: string;
  onSortChange: (value: string) => void;
  sortOptions: FilterOption[];
  countLabel: string;
  resetDisabled: boolean;
  onReset: () => void;
  chips?: FilterChip[];
  toggle?: { label: string; checked: boolean; onChange: (checked: boolean) => void };
};

export function FilterBar({
  queueLabel, search, onSearch, searchPlaceholder, severity, onSeverityChange, severityOptions,
  status, onStatusChange, statusOptions, sort, onSortChange, sortOptions,
  countLabel, resetDisabled, onReset, chips = [], toggle,
}: FilterBarProps) {
  const [draftSearch, setDraftSearch] = useState(search);

  useEffect(() => setDraftSearch(search), [search]);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (draftSearch !== search) onSearch(draftSearch);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [draftSearch, search, onSearch]);

  const clearSearch = () => {
    setDraftSearch('');
    onSearch('');
  };

  return (
    <div className="filter-bar-shell">
      <div className="filter-bar" role="group" aria-label={`${queueLabel} filters`}>
        <label className="filter-search">
          <Search size={14} aria-hidden="true" />
          <input
            value={draftSearch}
            onChange={(event) => setDraftSearch(event.target.value)}
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
          />
          {draftSearch && (
            <button type="button" className="filter-clear" onClick={clearSearch} aria-label={`Clear ${queueLabel} search`}>
              <X size={13} aria-hidden="true" />
            </button>
          )}
        </label>

        <label className="filter-control">
          <span className="sr-only">Severity</span>
          <select className="control-select filter-bar-select" value={severity} onChange={(event) => onSeverityChange(event.target.value)} aria-label={`Filter ${queueLabel} by severity`}>
            {severityOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </label>
        <label className="filter-control">
          <span className="sr-only">Status</span>
          <select className="control-select filter-bar-select" value={status} onChange={(event) => onStatusChange(event.target.value)} aria-label={`Filter ${queueLabel} by status`}>
            {statusOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </label>
        <label className="filter-control">
          <span className="sr-only">Sort</span>
          <select className="control-select filter-bar-select" value={sort} onChange={(event) => onSortChange(event.target.value)} aria-label={`Sort ${queueLabel}`}>
            {sortOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </label>

        {toggle && (
          <button
            type="button"
            className="filter-switch"
            role="switch"
            aria-checked={toggle.checked}
            aria-label={toggle.label}
            onClick={() => toggle.onChange(!toggle.checked)}
          >
            <span className={`switch-track ${toggle.checked ? 'is-on' : ''}`} aria-hidden="true"><span /></span>
            {toggle.label}
          </button>
        )}

        <button type="button" className="filter-reset" onClick={onReset} disabled={resetDisabled} aria-label={`Reset ${queueLabel} filters`}>
          Reset
        </button>
        <span className="filter-count" role="status" aria-live="polite">{countLabel}</span>
      </div>

      {chips.length > 0 && (
        <div className="filter-chips" role="group" aria-label={`Active ${queueLabel} filters`}>
          <SlidersHorizontal size={12} aria-hidden="true" />
          {chips.map((chip) => (
            <button type="button" className="filter-chip" key={chip.id} onClick={chip.onRemove} aria-label={`Remove ${chip.label} filter`}>
              {chip.label}<X size={11} aria-hidden="true" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
