import React from 'react';
import { Button } from './Button';

/**
 * Pager with a "Showing 26–50 of 132" summary. Pass `total` and `pageSize`
 * to show the summary; controls hide when there is only one page.
 */
export const Pagination = ({ currentPage, totalPages, onPageChange, total, pageSize, noun = 'result', className = '' }) => {
  const hasSummary = typeof total === 'number' && typeof pageSize === 'number';
  if (!hasSummary && totalPages <= 1) return null;

  const from = total === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const to = Math.min(currentPage * pageSize, total ?? 0);

  return (
    <nav className={`res-pagination ${className}`.trim()} aria-label="Pagination">
      {hasSummary ? (
        <span className="res-pagination__summary">
          {total === 0 ? `No ${noun}s` : `Showing ${from}–${to} of ${total} ${noun}${total === 1 ? '' : 's'}`}
        </span>
      ) : (
        <span />
      )}
      {totalPages > 1 && (
        <div className="res-pagination__controls">
          <Button
            variant="outline"
            size="sm"
            icon="chevronLeft"
            aria-label="Previous page"
            disabled={currentPage <= 1}
            onClick={() => onPageChange(currentPage - 1)}
          />
          <span className="res-pagination__page">
            Page {currentPage} of {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            icon="chevronRight"
            aria-label="Next page"
            disabled={currentPage >= totalPages}
            onClick={() => onPageChange(currentPage + 1)}
          />
        </div>
      )}
    </nav>
  );
};
