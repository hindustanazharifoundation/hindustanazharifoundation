import { $, esc, mountChrome, reveal, openOne, getFs, list, openPdf, byOrder, newest, moreBtn } from './common.js';
mountChrome(true);

const LIMIT_PROJECTS = 3;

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

// ---- past projects (first 3 + View more)
let PJ = [];
function renderProjects(l, all) {
  if (l) PJ = l;
  const g = $('projs');
  if (!PJ.length) { g.innerHTML = '<p class="empty">Project reports coming soon.</p>'; moreBtn('more-projs', 0); reveal(); return; }
  const shown = all ? PJ : PJ.slice(0, LIMIT_PROJECTS);
  g.innerHTML = shown.map(p => `<button class="pj" data-id="${esc(p.id)}"><span class="pdf">PDF</span><span class="pt">${esc(p.title)}</span>${p.date ? `<span class="pd">${esc(p.date)}</span>` : ''}${p.desc ? `<span class="pc">${esc(p.desc)}</span>` : ''}<span class="go">View PDF →</span></button>`).join('');
  moreBtn('more-projs', all ? 0 : PJ.length - shown.length);
  reveal();
}
$('projs').onclick = e => { const b = e.target.closest('.pj'); if (b) openPdf('projects', b.dataset.id); };
$('more-projs').onclick = e => { if (e.target.closest('button')) renderProjects(null, true); };

// ---- supporters & partners: logo-only auto-sliding strip (slow, right-to-left; draggable by hand)
let PTSET = false;
function renderPartners(l) {
  l = [...l].sort(byOrder);
  const track = $('ptrack');
  if (!l.length) { track.innerHTML = '<p class="empty" style="padding:0 20px">Our supporters and partners will appear here soon.</p>'; return; }
  const ini = n => String(n || '').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('');
  const item = x => `<div class="plogo">${x.logo ? `<img src="${x.logo}" alt="${esc(x.name || x.company)}">` : `<span>${esc(ini(x.name || x.company))}</span>`}</div>`;
  track.innerHTML = l.map(item).join('') + l.map(item).join(''); // doubled for a seamless loop
  if (PTSET) return; PTSET = true;
  const wrap = $('plogos');
  let paused = false, raf;
  const step = () => {
    if (!paused) {
      wrap.scrollLeft += 0.5;
      if (wrap.scrollLeft >= track.scrollWidth / 2) wrap.scrollLeft -= track.scrollWidth / 2;
    }
    raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);
  const pause = () => paused = true, resume = () => setTimeout(() => paused = false, 1200);
  wrap.addEventListener('pointerdown', pause); wrap.addEventListener('pointerup', resume);
  wrap.addEventListener('pointerleave', resume); wrap.addEventListener('touchstart', pause, { passive: true });
  wrap.addEventListener('touchend', resume);
}

// ---- load data from Firebase (falls back to defaults if not set up / offline)
async function load() {
  const fs = await getFs();
  if (!fs) { renderProjects([]); renderPartners([]); return; }
  const [ps, vs, fp] = await Promise.all([
    list(fs, 'projects'), list(fs, 'partners'),
    fs.getDoc(fs.doc(fs.db, 'site', 'future')).catch(() => null)
  ]);
  renderFuture(fp && fp.exists() ? fp.data() : null);
  renderProjects(ps.sort(newest)); renderPartners(vs);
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
