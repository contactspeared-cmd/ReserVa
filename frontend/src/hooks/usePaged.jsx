import React, { useEffect, useState } from 'react';
import { Pagination } from '../components/common/Pagination';

/**
 * Pages a list that is already loaded: { visible, pager }.
 * `pager` is null when everything fits. A changed `resetKey` returns to page 1.
 */
export function usePaged(items, pageSize, noun = 'result', resetKey) {
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [resetKey]);
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const current = Math.min(page, totalPages);
  return {
    total: items.length,
    visible: items.slice((current - 1) * pageSize, current * pageSize),
    pager:
      totalPages > 1 ? (
        <Pagination currentPage={current} totalPages={totalPages} total={items.length} pageSize={pageSize} noun={noun} onPageChange={setPage} />
      ) : null,
  };
}
