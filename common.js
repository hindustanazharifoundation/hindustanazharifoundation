import { firebaseConfig, isConfigured, FB } from './firebase-config.js';
import { TEAMS, GAL, WORK, EVS } from './site-data.js';

export const $ = id => document.getElementById(id);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const qs = k => new URLSearchParams(location.search).get(k);
export const safeUrl = u => /^https?:\/\//i.test(u || '') ? u : '';
export const byOrder = (a, b) => (a.order ?? 999) - (b.order ?? 999);
export const newest = (a, b) => (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0);
export const moreBtn = (id, rest) => { $(id).innerHTML = rest > 0 ? `<button class="btn vm" type="button">View more (${rest})</button>` : ''; };

// ---- Firebase (loaded once, only when needed)
let fsP = null;
export function getFs() {
  if (!isConfigured) return Promise.resolve(null);
  if (!fsP) fsP = (async () => {
    try {
      const { initializeApp } = await import(FB + 'firebase-app.js');
      const m = await import(FB + 'firebase-firestore.js');
      return { db: m.getFirestore(initializeApp(firebaseConfig)), ...m };
    } catch (e) { console.error(e); return null; }
  })();
  return fsP;
}
export const list = (fs, name) => fs.getDocs(fs.collection(fs.db, name)).then(s => s.docs.map(d => ({ id: d.id, ...d.data() }))).catch(e => { console.error(e); return []; });

// ---- PDFs are stored in pieces in Firestore and joined on click
export async function openPdf(col, id) {
  const w = window.open('', '_blank');
  if (w) w.document.write('<p style="font:18px sans-serif;padding:24px">Loading PDF…</p>');
  try {
    const fs = await getFs(); if (!fs) throw new Error('offline');
    const snap = await fs.getDocs(fs.collection(fs.db, col, id, 'chunks'));
    const parts = snap.docs.map(d => d.data()).sort((a, b) => a.i - b.i).map(c => Uint8Array.from(atob(c.d), ch => ch.charCodeAt(0)));
    if (!parts.length) throw new Error('empty');
    const url = URL.createObjectURL(new Blob(parts, { type: 'application/pdf' }));
    if (w) w.location.href = url; else location.href = url;
  } catch (err) {
    console.error(err); if (w) w.close(); alert('Could not open the PDF. Please try again.');
  }
}

// ---- scroll reveal
const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); setTimeout(() => e.target.style.transitionDelay = '', 1000); }
}), { threshold: 0.12 }) : null;
export function reveal() {
  document.querySelectorAll('main h2,.v,.p,.motto,.goal,.tag,.ct>div,.gal button,.pj,.ev,.more,.fpc,.fp figure,blockquote,main section p,.tc,.dc').forEach((el, i) => {
    if (el.classList.contains('rv')) return;
    el.classList.add('rv'); el.style.transitionDelay = (i % 4) * 80 + 'ms';
    io ? io.observe(el) : el.classList.add('in');
  });
}

// ---- lightbox
let LB = { list: [], cur: 0 };
function lbShow(i) {
  const lb = $('lb'); lb.classList.remove('single');
  LB.cur = (i + LB.list.length) % LB.list.length; const p = LB.list[LB.cur];
  const im = lb.querySelector('img'); im.src = p.src; im.alt = p.alt || ''; lb.querySelector('figcaption').textContent = p.cap || '';
  lb.classList.add('on');
}
export const openPhotos = (list, i) => { LB = { list, cur: i }; lbShow(i); };
export function openOne(src, cap) {
  const lb = $('lb'), im = lb.querySelector('img');
  im.src = src; im.alt = cap || ''; lb.querySelector('figcaption').textContent = cap || ''; lb.classList.add('single', 'on');
}

// ---- header, footer, WhatsApp button and lightbox shared by every page
const SPRITE = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
<symbol id="i-ig" viewBox="0 0 24 24"><rect x="2.5" y="2.5" width="19" height="19" rx="5.5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="17.6" cy="6.4" r="1.3" fill="currentColor"/></symbol>
<symbol id="i-fb" viewBox="0 0 24 24"><path d="M14 8.5V6.8c0-.8.2-1.3 1.4-1.3H17V2.3C16.7 2.3 15.8 2.2 14.7 2.2 12.3 2.2 10.7 3.7 10.7 6.2v2.3H8v3.5h2.7v9.8h3.3V12h2.7l.4-3.5H14z" fill="currentColor"/></symbol>
<symbol id="i-wa" viewBox="0 0 24 24"><path d="M12 2.2A9.8 9.8 0 0 0 3.6 17l-1.4 4.8 4.9-1.3A9.8 9.8 0 1 0 12 2.2zm0 1.8a8 8 0 1 1-4.2 14.8l-.4-.2-2.8.8.8-2.7-.3-.4A8 8 0 0 1 12 4zm-3 3.5c-.2 0-.5.1-.7.4-.3.3-.9.9-.9 2.2s.9 2.5 1 2.7c.1.2 1.8 2.8 4.4 3.8 2.1.8 2.6.7 3 .6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.2-.2-.5-.3l-1.600-.8c-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1-.8-.4-1.700-.9-2.600-2-.2-.3-.7-1-.8-1.200-.1-.2 0-.3.1-.4l.5-.6c.1-.1.2-.3.2-.4l.1-.4c0-.2-.9-2-1-2.200-.1-.2-.3-.2-.5-.2z" fill="currentColor"/></symbol>
<symbol id="i-yt" viewBox="0 0 24 24"><path fill-rule="evenodd" d="M7 5h10a5 5 0 0 1 5 5v4a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5v-4a5 5 0 0 1 5-5zm3 4v6l5-3z" fill="currentColor"/></symbol>
<symbol id="i-mail" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="5" width="19" height="14" rx="3"/><path d="M3.5 7.5 12 13l8.500-5.500"/></symbol>
<symbol id="i-ph" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/></symbol>
<symbol id="i-pin" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></symbol>
<symbol id="i-id" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h8"/></symbol>
</defs></svg>`;
export function mountChrome(home) {
  const h = home ? '' : 'index.html';
  const dd = (label, items) => `<div class="dd"><button class="dt" type="button" aria-haspopup="true" aria-expanded="false">${label} <i aria-hidden="true">▾</i></button><div class="dm">${items.map(([href, t]) => `<a href="${href}">${esc(t)}</a>`).join('')}</div></div>`;
  const top = `${SPRITE}<div class="ribbon"></div>
<header><div class="wrap"><nav>
<a class="brand" href="${home ? '#top' : 'index.html'}"><img src="logo.jpg" alt="HAF logo"><span class="bt">Hindustan Azhari Foundation<small>Hope for People</small></span></a>
<button id="mb" aria-label="Menu" aria-expanded="false">☰</button>
<div class="links">${dd('Home', [[home ? '#top' : 'index.html', 'Home'], ['hafacademy', 'HAF Academy']])}
${dd('About HAF', [[h + '#about', 'About HAF'], ['story.html', 'Our Story'], [h + '#vision', 'Our Vision'], [h + '#values', 'Our Core Values']])}
${dd('Administration', TEAMS.map(t => [`team.html?t=${t[0]}`, t[1]]))}
${dd('Our Work', WORK.map(w => [`work.html?w=${w[0]}`, w[1]]))}
${dd('Events', EVS.map(e => [`events.html?s=${e[0]}`, e[1]]))}
${dd('Gallery', [['gallery.html', 'Gallery'], ['awards.html', 'Awards & Recognition']])}
<a class="l" href="${h}#valued" title="Our Supporters &amp; Partners">Partners</a>
<a class="l" href="legal.html" title="Legal &amp; Compliance">Legal</a>
<span class="soc"><a href="https://www.instagram.com/hindustanazharifoundation" target="_blank" rel="noopener" aria-label="Instagram"><svg><use href="#i-ig"/></svg></a><a href="https://www.facebook.com/share/1JaBMzHNDM/" target="_blank" rel="noopener" aria-label="Facebook"><svg><use href="#i-fb"/></svg></a><a href="https://wa.me/917278904786?text=Hello%20Hindustan%20Azhari%20Foundation" target="_blank" rel="noopener" aria-label="WhatsApp"><svg><use href="#i-wa"/></svg></a><a href="https://youtube.com/@hindustanazharifoundation?si=QUjRB6jg6p4l9Pss" target="_blank" rel="noopener" aria-label="YouTube"><svg><use href="#i-yt"/></svg></a></span>
<a class="btn" href="${h}#contact">Contact us</a>
<button class="btn" id="dnb" type="button" style="background:#d4a017;color:#1a1a1a;border:0;cursor:pointer">Donate</button></div>
</nav></div></header>`;
  const bottom = `<footer><div class="wrap">© 2026 Hindustan Azhari Foundation · Hope for People · <a href="https://www.instagram.com/hindustanazharifoundation" target="_blank" rel="noopener">Instagram</a> · <a href="https://www.facebook.com/share/1JaBMzHNDM/" target="_blank" rel="noopener">Facebook</a> · <a href="https://wa.me/917278904786?text=Hello%20Hindustan%20Azhari%20Foundation" target="_blank" rel="noopener">WhatsApp</a> · <a href="https://whatsapp.com/channel/0029VbCZEJDAzNbvonL2uA29" target="_blank" rel="noopener">Channel</a> · <a href="https://youtube.com/@hindustanazharifoundation?si=QUjRB6jg6p4l9Pss" target="_blank" rel="noopener">YouTube</a> · <a href="${h}#suggest">Suggestion box</a></div></footer>
<a class="wafab" href="https://whatsapp.com/channel/0029VbCZEJDAzNbvonL2uA29" target="_blank" rel="noopener" aria-label="Join our WhatsApp channel" title="Join our WhatsApp channel"><svg><use href="#i-wa"/></svg></a>
<div id="lb" role="dialog" aria-label="Photo viewer"><button class="x" aria-label="Close">×</button><button class="pv" aria-label="Previous">‹</button><figure><img alt=""><figcaption></figcaption></figure><button class="nx" aria-label="Next">›</button></div>`;
  document.body.insertAdjacentHTML('afterbegin', top);
  document.body.insertAdjacentHTML('beforeend', bottom);

  // donate: online donations coming soon
  $('dnb').onclick = () => {
    let t = $('dnt');
    if (!t) { document.body.insertAdjacentHTML('beforeend', '<div id="dnt" role="status" style="position:fixed;left:50%;top:90px;transform:translateX(-50%);z-index:9999;background:#fff;color:#222;border:2px solid #d4a017;border-radius:14px;padding:18px 26px;font:600 17px sans-serif;text-align:center;box-shadow:0 12px 30px rgba(0,0,0,.25);max-width:90vw">Online donation is coming soon.<br><span style="font-weight:400;font-size:15px">Stay tuned! 🙏</span></div>'); t = $('dnt'); }
    t.style.display = 'block'; clearTimeout(t._t); t._t = setTimeout(() => t.style.display = 'none', 3500);
  };

  // menu + dropdowns
  const mb = $('mb'), ln = document.querySelector('.links');
  const closeDd = () => ln.querySelectorAll('.dd.open').forEach(x => { x.classList.remove('open'); x.firstChild.setAttribute('aria-expanded', 'false'); });
  mb.onclick = () => { const o = ln.classList.toggle('on'); mb.setAttribute('aria-expanded', o); };
  ln.onclick = e => {
    const t = e.target.closest('.dt');
    if (t) { const d = t.parentElement, open = !d.classList.contains('open'); closeDd(); d.classList.toggle('open', open); t.setAttribute('aria-expanded', open); return; }
    if (e.target.closest('a')) { ln.classList.remove('on'); mb.setAttribute('aria-expanded', 'false'); closeDd(); }
  };
  document.addEventListener('click', e => { if (!e.target.closest('.dd')) closeDd(); });

  // lightbox
  const lb = $('lb');
  lb.querySelector('.x').onclick = () => lb.classList.remove('on');
  lb.querySelector('.pv').onclick = e => { e.stopPropagation(); lbShow(LB.cur - 1); };
  lb.querySelector('.nx').onclick = e => { e.stopPropagation(); lbShow(LB.cur + 1); };
  lb.onclick = e => { if (e.target === lb) lb.classList.remove('on'); };
  document.addEventListener('keydown', e => {
    if (!lb.classList.contains('on')) return;
    if (e.key === 'Escape') lb.classList.remove('on');
    if (lb.classList.contains('single')) return;
    if (e.key === 'ArrowLeft') lbShow(LB.cur - 1);
    if (e.key === 'ArrowRight') lbShow(LB.cur + 1);
  });
}
