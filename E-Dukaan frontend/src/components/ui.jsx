import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from '@headlessui/react';
import { ChevronLeft, ChevronRight, LoaderCircle, Star, X } from 'lucide-react';
import { useId } from 'react';
import { Link } from 'react-router';
import { getErrorMessage } from '../lib/errors';
import { formatPrice } from '../lib/format';
import { Face } from './Logo';

const cx = (...names) => names.filter(Boolean).join(' ');

const BUTTONS = {
  primary: 'bg-brand-deep text-white hover:bg-ink',
  dark: 'bg-ink text-white hover:bg-ink/85',
  outline: 'border border-ink/25 bg-white text-ink hover:border-ink',
  quiet: 'text-ink hover:bg-mist',
  danger: 'border border-brand-deep/40 bg-white text-brand-deep hover:border-brand-deep',
};
const SIZES = { sm: 'h-9 px-3 text-sm', md: 'h-11 px-5', lg: 'h-13 px-7 text-lg' };

export const buttonClass = ({ look = 'primary', size = 'md', className } = {}) =>
  cx(
    'inline-flex items-center justify-center gap-2 rounded-md font-semibold whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-50',
    BUTTONS[look],
    SIZES[size],
    className,
  );

export const Button = ({ look, size, loading, className, children, type = 'button', disabled, ...props }) => (
  <button type={type} className={buttonClass({ look, size, className })} disabled={disabled || loading} aria-busy={loading || undefined} {...props}>
    {loading && <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />}
    {children}
  </button>
);

export const ButtonLink = ({ look, size, className, ...props }) => <Link className={buttonClass({ look, size, className })} {...props} />;

const INPUT =
  'rounded-md border border-ink/25 bg-white px-3 text-base text-ink placeholder:text-muted/70 hover:border-ink/50 focus:border-ink focus:outline-none focus:ring-1 focus:ring-ink [&[readonly]]:bg-mist [&[readonly]]:text-muted aria-invalid:border-brand-deep aria-invalid:ring-brand-deep';

/** A label, an input and its problem. Spread register('name') from react-hook-form into it. */
export const Field = ({ label, hint, error, as: Tag = 'input', className, optional, children, ...props }) => {
  const id = useId();
  const message = error?.message || hint;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">
        {label} {optional && <span className="font-normal text-muted">(optional)</span>}
      </label>
      <Tag
        id={id}
        className={cx(INPUT, 'w-full', Tag === 'textarea' ? 'min-h-28 py-2' : 'h-11')}
        aria-invalid={error ? true : undefined}
        aria-describedby={message ? `${id}-message` : undefined}
        {...props}
      >
        {children}
      </Tag>
      {message && (
        <p id={`${id}-message`} className={cx('mt-1 text-sm', error ? 'text-brand-deep' : 'text-muted')}>
          {message}
        </p>
      )}
    </div>
  );
};

export const Select = ({ label, className, children, ...props }) => (
  <select aria-label={label} className={cx(INPUT, 'h-10 text-sm', className)} {...props}>
    {children}
  </select>
);

export const FormError = ({ error }) =>
  error ? (
    <p role="alert" className="rounded-md bg-brand/10 px-4 py-3 text-sm font-medium text-brand-deep">
      {error.message}
    </p>
  ) : null;

export const Price = ({ price, discountedPrice, large }) => (
  <p className={cx('flex flex-wrap items-baseline gap-x-2 tabular-nums', large ? 'text-3xl' : 'text-base')}>
    <span className="font-bold">{formatPrice(discountedPrice)}</span>
    {price > discountedPrice && (
      <>
        <s className={cx('text-muted', large ? 'text-lg' : 'text-sm')}>
          <span className="sr-only">MRP </span>
          {formatPrice(price)}
        </s>
        <span className={cx('font-semibold text-leaf', large ? 'text-lg' : 'text-sm')}>{Math.round((1 - discountedPrice / price) * 100)}% off</span>
      </>
    )}
  </p>
);

export const Stars = ({ rating, className = 'size-4' }) => (
  <span className="inline-flex" role="img" aria-label={`${rating} out of 5 stars`}>
    {[1, 2, 3, 4, 5].map((star) => (
      <Star key={star} aria-hidden="true" strokeWidth={1.5} className={cx(className, star <= Math.round(rating) ? 'fill-marigold text-saffron' : 'text-ink/30')} />
    ))}
  </span>
);

export const Skeleton = ({ className }) => <div className={cx('animate-pulse rounded-md bg-mist', className)} />;

export const PageLoader = () => (
  <div className="grid min-h-[50vh] place-items-center" role="status">
    <Face className="size-12 animate-pulse text-saffron" />
    <span className="sr-only">Loading</span>
  </div>
);

export const EmptyState = ({ title, children, action }) => (
  <div className="mx-auto flex max-w-md flex-col items-center py-16 text-center">
    <Face className="mb-6 size-20 text-saffron" />
    <h2 className="text-2xl font-bold">{title}</h2>
    {children && <p className="mt-2 text-muted">{children}</p>}
    {action && <div className="mt-6">{action}</div>}
  </div>
);

export const ErrorState = ({ error, onRetry }) => (
  <EmptyState title={error?.status === 404 ? 'We could not find this' : 'This did not load'} action={onRetry && <Button look="dark" onClick={onRetry}>Try again</Button>}>
    {getErrorMessage(error)}
  </EmptyState>
);

export const Pagination = ({ page, pages, onChange }) =>
  pages > 1 ? (
    <nav className="mt-10 flex items-center justify-center gap-4" aria-label="Pages">
      <Button look="outline" size="sm" disabled={page <= 1} onClick={() => onChange(page - 1)}>
        <ChevronLeft className="size-4" aria-hidden="true" /> Previous
      </Button>
      <span className="text-sm tabular-nums">
        Page {page} of {pages}
      </span>
      <Button look="outline" size="sm" disabled={page >= pages} onClick={() => onChange(page + 1)}>
        Next <ChevronRight className="size-4" aria-hidden="true" />
      </Button>
    </nav>
  ) : null;

export const Modal = ({ open, onClose, title, children }) => (
  <Dialog open={open} onClose={onClose} className="relative z-50">
    <DialogBackdrop transition className="fixed inset-0 bg-ink/50 transition-opacity duration-150 data-closed:opacity-0" />
    <div className="fixed inset-0 overflow-y-auto">
      <div className="flex min-h-full items-end justify-center sm:items-center sm:p-6">
        <DialogPanel transition className="w-full max-w-lg rounded-t-xl bg-white p-6 transition duration-150 data-closed:translate-y-4 data-closed:opacity-0 sm:rounded-xl">
          <div className="mb-5 flex items-start justify-between gap-4">
            <DialogTitle className="text-xl font-bold">{title}</DialogTitle>
            <button type="button" onClick={onClose} className="-m-2 rounded-md p-2 hover:bg-mist" aria-label="Close">
              <X className="size-5" aria-hidden="true" />
            </button>
          </div>
          {children}
        </DialogPanel>
      </div>
    </div>
  </Dialog>
);

export const ConfirmModal = ({ open, onClose, onConfirm, loading, title, children, confirm }) => (
  <Modal open={open} onClose={onClose} title={title}>
    <p className="text-muted">{children}</p>
    <div className="mt-6 flex flex-wrap justify-end gap-3">
      <Button look="outline" onClick={onClose}>
        Keep it
      </Button>
      <Button loading={loading} onClick={onConfirm}>
        {confirm}
      </Button>
    </div>
  </Modal>
);
