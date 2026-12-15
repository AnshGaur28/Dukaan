import { Star } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { useLocation } from 'react-router';
import { toast } from 'sonner';
import { Button, Field, FormError, Modal, Pagination, Stars } from '../../components/ui';
import { getErrorMessage } from '../../lib/errors';
import { formatDate, plural } from '../../lib/format';
import { selectUser } from '../auth/authSlice';
import { useOwnReviewQuery, useReviewsQuery, useSaveReviewMutation } from './reviewApi';

const ReviewForm = ({ productId, review, onDone }) => {
  const [rating, setRating] = useState(review?.rating ?? 0);
  const [error, setError] = useState(null);
  const [saveReview, { isLoading }] = useSaveReviewMutation();

  const submit = async (event) => {
    event.preventDefault();
    if (!rating) return setError({ message: 'Choose how many stars you give' });
    try {
      await saveReview({ productId, rating, review: new FormData(event.currentTarget).get('review') }).unwrap();
      toast.success('Thank you for your review');
      onDone();
    } catch (failure) {
      setError({ message: getErrorMessage(failure) });
    }
  };

  return (
    <form onSubmit={submit} className="grid gap-5">
      <fieldset>
        <legend className="mb-1 text-sm font-semibold">Your rating</legend>
        <div className="flex">
          {[1, 2, 3, 4, 5].map((star) => (
            <label key={star} className="rounded-md p-1.5 has-focus-visible:outline-2">
              <input type="radio" name="rating" className="sr-only" checked={rating === star} onChange={() => setRating(star)} />
              <span className="sr-only">{plural(star, 'star')}</span>
              <Star aria-hidden="true" strokeWidth={1.5} className={`size-8 ${star <= rating ? 'fill-marigold text-saffron' : 'text-ink/30'}`} />
            </label>
          ))}
        </div>
      </fieldset>
      <Field as="textarea" label="Your review" name="review" optional maxLength={2000} defaultValue={review?.review} placeholder="How does it fit? How is the fabric?" />
      <FormError error={error} />
      <Button type="submit" loading={isLoading}>Save review</Button>
    </form>
  );
};

export const Reviews = ({ product }) => {
  const [page, setPage] = useState(1);
  const [isFormOpen, setFormOpen] = useState(false);
  const user = useSelector(selectUser);
  const { data } = useReviewsQuery({ productId: product._id, page });
  const { data: own } = useOwnReviewQuery(product._id, { skip: !user });
  const count = data?.total ?? 0;
  const section = useRef(null);
  const { hash } = useLocation();

  const isLoaded = Boolean(data);

  // The page grows while it loads, so the browser cannot jump to the right place itself
  useEffect(() => {
    if (isLoaded && hash === '#reviews') section.current.scrollIntoView({ behavior: 'instant' });
  }, [hash, isLoaded]);

  return (
    <section ref={section} className="mt-16 scroll-mt-16 border-t border-line pt-10" aria-labelledby="reviews">
      <div className="grid gap-10 lg:grid-cols-[18rem_1fr]">
        <div>
          <h2 id="reviews" className="display text-2xl">Reviews</h2>
          {count > 0 && (
            <>
              <p className="mt-4 flex items-center gap-3">
                <span className="text-4xl font-bold tabular-nums">{product.ratingAverage.toFixed(1)}</span>
                <span><Stars rating={product.ratingAverage} /><span className="block text-sm text-muted">{plural(count, 'review')}</span></span>
              </p>
              <dl className="mt-4 grid gap-1.5 text-sm">
                {[5, 4, 3, 2, 1].map((star) => (
                  <div key={star} className="flex items-center gap-3">
                    <dt className="w-12">{plural(star, 'star')}</dt>
                    <dd className="flex flex-1 items-center gap-3">
                      <span className="h-2 flex-1 overflow-hidden rounded-full bg-mist"><span className="block h-full rounded-full bg-marigold" style={{ width: `${((data.ratings[star] ?? 0) / count) * 100}%` }} /></span>
                      <span className="w-6 text-right tabular-nums">{data.ratings[star] ?? 0}</span>
                    </dd>
                  </div>
                ))}
              </dl>
            </>
          )}
          {own?.canReview && <Button look="outline" className="mt-6" onClick={() => setFormOpen(true)}>{own.review ? 'Change your review' : 'Write a review'}</Button>}
        </div>
        <div>
          {count === 0 && <p className="text-muted">No reviews yet. Everyone who bought this can write one once it has arrived.</p>}
          <ul className="divide-y divide-line">
            {data?.items.map((review) => (
              <li key={review._id} className="py-5 first:pt-0">
                <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <Stars rating={review.rating} />
                  <span className="font-semibold">{review.user?.firstName ?? 'A customer'}</span>
                  <span className="text-sm text-muted">{formatDate(review.createdAt)}</span>
                </p>
                {review.review && <p className="mt-2 max-w-prose whitespace-pre-line">{review.review}</p>}
              </li>
            ))}
          </ul>
          {data && <Pagination page={page} pages={data.pages} onChange={setPage} />}
        </div>
      </div>
      <Modal open={isFormOpen} onClose={() => setFormOpen(false)} title={product.title}>
        <ReviewForm productId={product._id} review={own?.review} onDone={() => setFormOpen(false)} />
      </Modal>
    </section>
  );
};
