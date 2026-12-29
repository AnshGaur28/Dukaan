/** A message for the customer. The API writes its messages for people, so they can be shown. */
export const getErrorMessage = (error) => {
  if (error?.status === 'FETCH_ERROR') return 'No connection. Check your internet and try again.';
  if (error?.status === 'PARSING_ERROR' && error.originalStatus >= 429) return 'The shop is taking longer than usual to open. Please try again in a minute.';
  return error?.data?.error?.message || 'Something went wrong. Please try again.';
};

/** Shows the problems the API found next to the fields of a react-hook-form form. */
export const setFormErrors = (error, setError) => {
  const details = (error?.data?.error?.details ?? []).filter((detail) => detail.field);
  details.forEach(({ field, message }) => setError(field, { message }));
  if (details.length === 0) setError('root', { message: getErrorMessage(error) });
};
