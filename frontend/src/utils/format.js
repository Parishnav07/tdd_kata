const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

/** Plain currency, e.g. "$40.00" (used for totals). */
export const formatCurrency = (amount) => currency.format(amount);

/** Ticket price; a zero price reads as "Free". */
export const formatPrice = (amount) => (Number(amount) === 0 ? 'Free' : formatCurrency(amount));

const dateTime = new Intl.DateTimeFormat('en-US', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});

export const formatDateTime = (iso) => dateTime.format(new Date(iso));

export const seatsLabel = (n) => {
  if (n <= 0) return 'Sold out';
  return `${n} seat${n === 1 ? '' : 's'} left`;
};

/** Parts used by the calendar-style date badge on event cards. */
export const dateParts = (iso) => {
  const d = new Date(iso);
  return {
    month: d.toLocaleString('en-US', { month: 'short' }).toUpperCase(),
    day: d.getDate(),
    time: d.toLocaleString('en-US', { hour: 'numeric', minute: '2-digit' }),
  };
};
