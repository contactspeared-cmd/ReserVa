import React from 'react';
import { Icon } from './Icon';

const pad = (n) => String(n).padStart(2, '0');

export const DEFAULT_DATE_FILTER = { preset: 'all', month: '', year: '' };

const DAY_MS = 24 * 60 * 60 * 1000;

const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

/**
 * Returns true when `dateValue` falls inside the selected date filter.
 * `filter.preset` is one of: all | today | past-week | past-month |
 * this-month | this-year | month | year.
 */
export function matchesDateFilter(dateValue, filter) {
  if (!filter || filter.preset === 'all' || !dateValue) return true;

  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return false;

  const now = new Date();

  switch (filter.preset) {
    case 'today':
      return d >= startOfDay(now) && d < new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    case 'past-week':
      return d >= new Date(now.getTime() - 7 * DAY_MS) && d <= now;
    case 'past-month':
      return d >= new Date(now.getTime() - 30 * DAY_MS) && d <= now;
    case 'this-month':
      return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
    case 'this-year':
      return d.getFullYear() === now.getFullYear();
    case 'month': {
      if (!filter.month) return true;
      const [year, month] = filter.month.split('-').map(Number);
      return d.getFullYear() === year && d.getMonth() + 1 === month;
    }
    case 'year': {
      if (!filter.year) return true;
      return d.getFullYear() === Number(filter.year);
    }
    default:
      return true;
  }
}

export const DateFilter = ({
  value = DEFAULT_DATE_FILTER,
  onChange,
  yearOptions = [],
  ariaLabel = 'Filter by date',
  monthAriaLabel = 'Select month',
  yearAriaLabel = 'Select year',
}) => {
  const now = new Date();
  const currentMonth = `${now.getFullYear()}-${pad(now.getMonth() + 1)}`;
  const currentYear = String(now.getFullYear());

  const years = [...new Set([...yearOptions.map(Number), now.getFullYear()])]
    .filter((y) => !Number.isNaN(y))
    .sort((a, b) => b - a);

  const handlePresetChange = (preset) => {
    if (preset === 'month') {
      onChange({ ...value, preset, month: value.month || currentMonth });
    } else if (preset === 'year') {
      onChange({ ...value, preset, year: value.year || currentYear });
    } else {
      onChange({ ...value, preset });
    }
  };

  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' }}>
      <div style={{ position: 'relative', display: 'flex', alignItems: 'center', minWidth: '170px' }}>
        <select
          className="res-select-field"
          aria-label={ariaLabel}
          value={value.preset}
          onChange={(e) => handlePresetChange(e.target.value)}
        >
          <option value="all">All Time</option>
          <option value="today">Today</option>
          <option value="past-week">Past Week</option>
          <option value="past-month">Past Month</option>
          <option value="this-month">This Month</option>
          <option value="this-year">This Year</option>
          <option value="month">Selected Month</option>
          <option value="year">Selected Year</option>
        </select>
        <div style={{ position: 'absolute', right: '12px', pointerEvents: 'none', color: 'var(--color-text-muted)', display: 'flex' }}>
          <Icon name="chevronDown" size={16} />
        </div>
      </div>

      {value.preset === 'month' && (
        <input
          type="month"
          className="res-input-field"
          style={{ maxWidth: '180px' }}
          aria-label={monthAriaLabel}
          value={value.month}
          onChange={(e) => onChange({ ...value, month: e.target.value })}
        />
      )}

      {value.preset === 'year' && (
        <div style={{ position: 'relative', display: 'flex', alignItems: 'center', minWidth: '120px' }}>
          <select
            className="res-select-field"
            aria-label={yearAriaLabel}
            value={value.year}
            onChange={(e) => onChange({ ...value, year: e.target.value })}
          >
            {years.map((year) => (
              <option key={year} value={String(year)}>
                {year}
              </option>
            ))}
          </select>
          <div style={{ position: 'absolute', right: '12px', pointerEvents: 'none', color: 'var(--color-text-muted)', display: 'flex' }}>
            <Icon name="chevronDown" size={16} />
          </div>
        </div>
      )}
    </div>
  );
};
