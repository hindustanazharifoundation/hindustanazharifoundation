// Shared by the HAF Academy page and its admin panel.
// The 5 standard categories (the admin can also add more). "code" is used in the Application ID, e.g. HAF-CMP-2027-0001.
export const DEFAULT_CATS = [
  { id: 'education', code: 'EDU', name: 'Education & Tuition', order: 1, desc: 'Spoken English, school subjects and tuition.' },
  { id: 'art', code: 'ART', name: 'Art & Creativity', order: 2, desc: 'Drawing, painting, craft and creative skills.' },
  { id: 'computer', code: 'CMP', name: 'Computer & Digital Education', order: 3, desc: 'Computer courses and digital literacy.' },
  { id: 'women', code: 'WOM', name: "Women's Empowerment", order: 4, desc: 'Stitching, tailoring and skills for self-reliance.' },
  { id: 'sports', code: 'SPT', name: 'Sports & Activities', order: 5, desc: 'Sports, games and physical activities.' }
];
export const STATUSES = ['Pending Verification', 'Approved', 'Rejected', 'On Hold', 'More Information Required'];
// "HAF-" + category code + "-" + year + "-" + running number
export const appId = (code, year, n) => `HAF-${code}-${year}-${String(n).padStart(4, '0')}`;
// India date helpers (admission dates are Indian dates)
export const IST = '+05:30';
export const fmtDate = ts => ts && ts.seconds ? new Date(ts.seconds * 1000).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }) : '';
export const toInput = ts => ts && ts.seconds ? new Date(ts.seconds * 1000).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }) : '';
// admission state of a course: { open, label }
export function admission(c, now = Date.now()) {
  if (c.admOpen !== true) return { open: false, label: 'Admission closed' };
  if (c.admStart && now < c.admStart.seconds * 1000) return { open: false, label: 'Admission opens on ' + fmtDate(c.admStart) };
  if (c.admEnd && now > c.admEnd.seconds * 1000) return { open: false, label: 'Admission closed' };
  return { open: true, label: c.admEnd ? 'Admission open till ' + fmtDate(c.admEnd) : 'Admission open' };
}
// Standard categories + whatever the admin saved (a saved one with the same id replaces the standard one; others are extra)
export function mergeCats(docs) {
  const m = new Map(DEFAULT_CATS.map(c => [c.id, { ...c, std: true }]));
  docs.forEach(d => { if (d.name) m.set(d.id, { ...(m.get(d.id) || {}), ...d, std: m.has(d.id) && m.get(d.id).std }); });
  return [...m.values()].sort((a, b) => (a.order ?? 999) - (b.order ?? 999) || String(a.name).localeCompare(String(b.name)));
}
