import { useState } from 'react';
import FormField from './FormField';
import { CATEGORIES, CATEGORY_KEYS } from '../utils/categories';

export const EMPTY_FILTERS = { name: '', venue: '', category: '', from: '', to: '', minPrice: '', maxPrice: '' };

/** Search/filter bar for events. Emits raw form values via onSearch. */
export default function SearchFilters({ onSearch, onReset }) {
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [expanded, setExpanded] = useState(false);

  const update = (field) => (e) => setFilters({ ...filters, [field]: e.target.value });

  const handleSubmit = (e) => {
    e.preventDefault();
    onSearch(filters);
  };

  const handleReset = () => {
    setFilters(EMPTY_FILTERS);
    onReset();
  };

  return (
    <form onSubmit={handleSubmit} className="card p-4 sm:p-5" role="search">
      <div className="grid gap-3 sm:grid-cols-[2fr_1.5fr_1fr_auto] sm:items-end">
        <FormField label="Event name" placeholder="Search events…" value={filters.name} onChange={update('name')} />
        <FormField label="Venue" placeholder="Any venue" value={filters.venue} onChange={update('venue')} />
        <div>
          <label htmlFor="filter-category" className="label">
            Category
          </label>
          <select id="filter-category" className="input" value={filters.category} onChange={update('category')}>
            <option value="">All categories</option>
            {CATEGORY_KEYS.map((key) => (
              <option key={key} value={key}>
                {CATEGORIES[key].label}
              </option>
            ))}
          </select>
        </div>
        <div className="flex gap-2">
          <button type="submit" className="btn-primary flex-1 sm:flex-none">
            Search
          </button>
          <button type="button" className="btn-ghost" onClick={handleReset}>
            Reset
          </button>
        </div>
      </div>

      <button
        type="button"
        className="mt-3 text-xs font-semibold text-violet-300 hover:text-violet-200"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
      >
        {expanded ? '− Fewer filters' : '+ Date & price filters'}
      </button>

      <div className={`mt-3 grid gap-3 sm:grid-cols-4 ${expanded ? '' : 'hidden'}`}>
        <FormField label="From" type="date" value={filters.from} onChange={update('from')} />
        <FormField label="To" type="date" value={filters.to} onChange={update('to')} />
        <FormField label="Min price" type="number" min="0" step="0.01" value={filters.minPrice} onChange={update('minPrice')} />
        <FormField label="Max price" type="number" min="0" step="0.01" value={filters.maxPrice} onChange={update('maxPrice')} />
      </div>
    </form>
  );
}
