/**
 * Visual identity per event category. Class names are written out in full so
 * Tailwind can detect them at build time.
 */
export const CATEGORIES = {
  concert: { label: 'Concert', emoji: '🎸', gradient: 'from-violet-600 via-fuchsia-600 to-pink-500' },
  conference: { label: 'Conference', emoji: '💡', gradient: 'from-sky-600 via-indigo-600 to-violet-600' },
  sports: { label: 'Sports', emoji: '🏟️', gradient: 'from-emerald-600 via-teal-600 to-cyan-600' },
  theatre: { label: 'Theatre', emoji: '🎭', gradient: 'from-amber-500 via-orange-600 to-rose-600' },
  comedy: { label: 'Comedy', emoji: '😂', gradient: 'from-yellow-500 via-amber-500 to-orange-500' },
  other: { label: 'Other', emoji: '✨', gradient: 'from-slate-600 via-slate-700 to-indigo-700' },
};

export const CATEGORY_KEYS = Object.keys(CATEGORIES);

export const categoryMeta = (key) => CATEGORIES[key] ?? CATEGORIES.other;
