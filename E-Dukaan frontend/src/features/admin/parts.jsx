import { Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { ErrorState, Pagination, Skeleton } from '../../components/ui';
import { useDebounced, useTitle } from '../../lib/hooks';

export const AdminHeader = ({ title, children }) => {
  useTitle(title);
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
      <h1 className="display text-2xl sm:text-3xl">{title}</h1>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
};

export const Panel = ({ title, action, className = '', children }) => (
  <section className={`rounded-lg border border-line bg-white p-5 ${className}`}>
    {title && <div className="mb-4 flex items-center justify-between gap-4"><h2 className="font-bold">{title}</h2>{action}</div>}
    {children}
  </section>
);

/** Search, filters and page of a list, kept in the address. */
export const useListParams = () => {
  const [params, setParams] = useSearchParams();
  const setParam = (name, value) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (name !== 'page') next.delete('page');
        if (value) next.set(name, value);
        else next.delete(name);
        return next;
      },
      { replace: name === 'search' },
    );
  return [Object.fromEntries(params), setParam];
};

export const SearchBox = ({ value = '', onChange, placeholder }) => {
  const [text, setText] = useState(value);
  const debounced = useDebounced(text.trim());
  useEffect(() => {
    if (debounced !== value) onChange(debounced);
    // Only what is typed may start a search, not a new page
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);
  return (
    <div className="relative">
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
      <input type="search" value={text} onChange={(event) => setText(event.target.value)} placeholder={placeholder} aria-label={placeholder} className="h-10 w-64 rounded-md border border-ink/25 bg-white pr-3 pl-9 text-sm focus:border-ink focus:ring-1 focus:ring-ink focus:outline-none" />
    </div>
  );
};

/** A table for a list of the API, with its loading, empty and error states. */
export const ListTable = ({ query, columns, empty, children, onPage }) => {
  const { data, error, isFetching, refetch } = query;
  if (error && !data) return <ErrorState error={error} onRetry={refetch} />;
  return (
    <>
      <div className="overflow-x-auto rounded-lg border border-line bg-white">
        <table className={`w-full text-left text-sm transition-opacity ${isFetching && data ? 'opacity-60' : ''}`}>
          <thead>
            <tr className="border-b border-line text-muted">
              {columns.map((column) => <th key={column} scope="col" className="px-4 py-3 font-semibold whitespace-nowrap">{column}</th>)}
            </tr>
          </thead>
          <tbody className="divide-y divide-line [&_td]:px-4 [&_td]:py-3">
            {!data && Array.from({ length: 6 }, (_, index) => <tr key={index}><td colSpan={columns.length}><Skeleton className="h-8" /></td></tr>)}
            {data?.items.map(children)}
            {data?.items.length === 0 && <tr><td colSpan={columns.length} className="py-12! text-center text-muted">{empty}</td></tr>}
          </tbody>
        </table>
      </div>
      {data && <Pagination page={data.page} pages={data.pages} onChange={onPage} />}
    </>
  );
};
