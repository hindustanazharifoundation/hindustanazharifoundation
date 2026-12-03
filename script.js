import { $, esc, mountChrome, reveal, openOne, getFs, list, openPdf, byOrder } from './common.js';
mountChrome(true);

// ---- future plans: image + PDF button (managed from the admin panel; defaults to the Kidzee concept image)
$('fppdf').onclick = () => openPdf('site', 'future');
function renderFuture(d) {
  if (!d) return;
  const hasImg = !!d.image || !d.hideImage, hasPdf = d.pdfChunks > 0;
  if (d.image) $('fpimg').src = d.image;
  if (typeof d.caption === 'string') { $('fpcap').textContent = d.caption; $('fpimg').alt = d.caption || 'Future plan image'; }
  $('fpimg').style.display = hasImg ? '' : 'none';
  $('fpcap').style.display = hasImg && $('fpcap').textContent ? '' : 'none';
  $('fpb').hidden = !hasPdf;
  $('fpfig').hidden = !hasImg && !hasPdf;
}

// click-to-enlarge for single images (e.g. Kidzee concept design)
document.querySelectorAll('img.zoomable').forEach(im => im.onclick = () => openOne(im.src, im.alt));

// ---- supporters & partners: logo-only strip. Scrolls slowly only when the logos do not fit; otherwise shown once, centred.
let PL = [], PTSET = false, PTRAF = 0, paused = false;
function renderPartners(l) {
  if (l) PL = [...l].sort(byOrder);
  const track = $('ptrack'), wrap = $('plogos');
  cancelAnimationFrame(PTRAF); wrap.scrollLeft = 0;
  if (!PL.length) { track.innerHTML = '<p class="empty" style="padding:0 20px">Our supporters and partners will appear here soon.</p>'; return; }
  const ini = n => String(n || '').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('');
  const item = (x, dup) => `<div class="plogo"${dup ? ' aria-hidden="true"' : ''}>${x.logo ? `<img src="${x.logo}" alt="${dup ? '' : esc(x.name || x.company || 'Partner logo')}">` : `<span>${esc(ini(x.name || x.company))}</span>`}</div>`;
  track.innerHTML = PL.map(x => item(x)).join('');
  if (track.scrollWidth <= wrap.clientWidth + 1) return;            // fits on screen: no copy, no sliding
  track.innerHTML += PL.map(x => item(x, true)).join('');            // copy only for the seamless loop
  const step = () => {
    if (!paused) {
      wrap.scrollLeft += 0.5;
      if (wrap.scrollLeft >= track.scrollWidth / 2) wrap.scrollLeft -= track.scrollWidth / 2;
    }
    PTRAF = requestAnimationFrame(step);
  };
  PTRAF = requestAnimationFrame(step);
  if (PTSET) return; PTSET = true;
  const pause = () => paused = true, resume = () => setTimeout(() => paused = false, 1200);
  wrap.addEventListener('pointerdown', pause); wrap.addEventListener('pointerup', resume);
  wrap.addEventListener('pointerleave', resume); wrap.addEventListener('touchstart', pause, { passive: true });
  wrap.addEventListener('touchend', resume);
}
let rz; window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => renderPartners(), 250); });

// ---- load data from Firebase (falls back to defaults if not set up / offline)
async function load() {
  const fs = await getFs();
  if (!fs) { renderPartners([]); return; }
  const [vs, fp] = await Promise.all([
    list(fs, 'partners'),
    fs.getDoc(fs.doc(fs.db, 'site', 'future')).catch(() => null)
  ]);
  renderFuture(fp && fp.exists() ? fp.data() : null);
  renderPartners(vs);
}

// ---- private suggestion box (saved in Firestore, visible only in the admin panel)
const sx = $('sx');
const note = (t, bad) => { sx.textContent = t; sx.className = 'sx' + (bad ? ' bad' : ' ok'); };
$('sf').onsubmit = async e => {
  e.preventDefault();
  if ($('hp').value) { note('Thank you! Your suggestion has been sent.'); return; } // bots fill the hidden field
  const message = $('sm').value.trim();
  if (message.length < 3) return note('Please write your suggestion first.', true);
  try { if (Date.now() - (+localStorage.getItem('haf_sug') || 0) < 30000) return note('Please wait a little before sending another one.', true); } catch (_) {}
  $('sb').disabled = true; note('Sending…');
  try {
    const fs = await getFs();
    if (!fs) throw new Error('not ready');
    await fs.addDoc(fs.collection(fs.db, 'suggestions'), { name: $('sn').value.trim(), contact: $('sc').value.trim(), message, createdAt: fs.serverTimestamp() });
    $('sf').reset(); note('Thank you! Your suggestion has been sent privately to our team.');
    try { localStorage.setItem('haf_sug', String(Date.now())); } catch (_) {}
  } catch (err) {
    console.error(err); note('Sorry, could not send right now. Please try again later.', true);
  }
  $('sb').disabled = false;
};

reveal();
load();
