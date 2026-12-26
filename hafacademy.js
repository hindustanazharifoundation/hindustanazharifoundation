import { firebaseConfig, isConfigured, FB } from './firebase-config.js';
import { DEFAULT_CATS, mergeCats, admission, appId as makeAppId } from './academy-data.js';
import { MAIL_URL } from './academy-config.js';

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const paras = t => String(t || '').split(/\r?\n+/).filter(Boolean).map(x => `<p>${esc(x)}</p>`).join('');
const WA = '917278904786';

// ---- navbar + scroll animations
$('mb').onclick = () => { const o = $('lk').classList.toggle('on'); $('mb').setAttribute('aria-expanded', o); };
document.querySelectorAll('.dt').forEach(b => b.onclick = () => b.parentElement.classList.toggle('open'));
document.querySelectorAll('.links a').forEach(a => a.addEventListener('click', () => $('lk').classList.remove('on')));
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .08 });
const reveal = () => document.querySelectorAll('.rv:not(.in)').forEach(el => io.observe(el));
document.querySelectorAll('section > .wrap').forEach(w => w.classList.add('rv'));
reveal();

// ---- state (only courses the admin has published are shown)
let COURSES = [], CATS = DEFAULT_CATS.map(c => ({ ...c })), PUB = '', db = null, fsm = null;
let cat = new URLSearchParams(location.search).get('c') || 'all';                       // 'all', a category id, or 'other'
const counts = {};                     // how many courses are open in each group ("Show more")
const INFO = { address: '51/1 Bashiruddin Munshi Lane, Howrah 711101, West Bengal', mapUrl: '', hours: '', phone: '7278904786', note: '' };

const meta = c => [c.duration && ['Duration', c.duration], c.fees && ['Fees', c.fees], c.elig && ['Eligibility', c.elig]].filter(Boolean);
const catName = c => (CATS.find(x => x.id === c.catId) || {}).name || '';

// groups: one per category that has at least one live course, then "Other courses"
function groups() {
  const g = CATS.map(k => ({ key: k.id, name: k.name, desc: k.desc, list: COURSES.filter(c => c.catId === k.id) }));
  const known = new Set(CATS.map(k => k.id)), rest = COURSES.filter(c => !known.has(c.catId));
  if (rest.length) g.push({ key: 'other', name: CATS.length ? 'Other courses' : '', desc: '', list: rest });
  return g.filter(x => x.list.length);
}

function drawMenu() {
  $('cdm').innerHTML = [['all', 'All courses'], ...CATS.map(k => [k.id, k.name])].map(([k, n]) => `<a href="hafacademy${k === 'all' ? '' : '?c=' + encodeURIComponent(k)}#programmes" data-c="${esc(k)}"${k === cat ? ' class="on"' : ''}>${esc(n)}</a>`).join('');
}
function showCat(k, push) {
  cat = k; drawMenu(); drawFilters(); drawCourses();
  if (push) history.pushState({ c: k }, '', 'hafacademy' + (k === 'all' ? '' : '?c=' + encodeURIComponent(k)) + '#programmes');
  $('programmes').scrollIntoView({ behavior: 'smooth' });
}
window.addEventListener('popstate', () => { cat = new URLSearchParams(location.search).get('c') || 'all'; drawMenu(); drawFilters(); drawCourses(); });
function drawFilters() {
  const g = groups();
  $('cf').innerHTML = g.length > 1 ? [['all', 'All courses'], ...g.map(x => [x.key, x.name])].map(([k, n]) => `<button type="button" class="pill${k === cat ? ' on' : ''}" data-cat="${esc(k)}">${esc(n)}</button>`).join('') : '';
}
const card = (c, i) => { const a = admission(c); return `<article class="cc" style="--d:${Math.min(i, 8) * 70}ms">
    <button type="button" class="cimg" data-view="${esc(c.id)}" aria-label="View ${esc(c.title)}">${c.photo ? `<img src="${c.photo}" alt="${esc(c.title)}" loading="lazy">` : `<span class="noimg">${esc((c.title || '?')[0])}</span>`}${c.dept ? `<em>${esc(c.dept)}</em>` : ''}</button>
    <div class="cb"><span class="adm ${a.open ? 'on' : 'off'}">${esc(a.label)}</span><h3>${esc(c.title)}</h3>${c.short ? `<p>${esc(c.short)}</p>` : ''}
    <div class="chips">${meta(c).slice(0, 2).map(([k, v]) => `<span><b>${k}</b> ${esc(v)}</span>`).join('')}</div>
    <div class="cbt"><button type="button" class="btn g" data-view="${esc(c.id)}">View details</button>${a.open ? `<button type="button" class="btn" data-enrol="${esc(c.id)}">Apply now</button>` : `<button type="button" class="btn" disabled>${a.label.startsWith('Admission opens') ? 'Opens soon' : 'Closed'}</button>`}</div></div></article>`; };
function drawCourses() {
  const el = $('cg');
  const all = groups(), g = cat === 'all' ? all : all.filter(x => x.key === cat);
  if (!all.length) { el.innerHTML = '<div class="soon">New courses will be announced here soon. Please check again shortly.</div>'; return; }
  if (cat !== 'all' && !g.length) { const k = CATS.find(x => x.id === cat); el.innerHTML = `<div class="soon">${k ? esc(k.name) + ': no courses yet. New courses will be announced here soon.' : 'This category was not found.'} <button type="button" class="btn g" data-c="all">View all courses</button></div>`; return; }
  el.innerHTML = g.map(x => {
    const lim = counts[x.key] ?? (cat === 'all' ? 3 : 6), l = x.list.slice(0, lim), left = x.list.length - l.length;
    return `<div class="cgrp">${x.name ? `<div class="cgh"><h3>${esc(x.name)}</h3>${x.desc ? `<p>${esc(x.desc)}</p>` : ''}<span>${x.list.length} course${x.list.length > 1 ? 's' : ''}</span></div>` : ''}
      <div class="cgrid">${l.map(card).join('')}</div>
      ${left > 0 ? `<div class="more"><button type="button" class="btn g" data-more="${esc(x.key)}">Show more${x.name ? ' in ' + esc(x.name) : ''} (${left})</button></div>` : ''}</div>`;
  }).join('');
  requestAnimationFrame(() => el.querySelectorAll('.cc').forEach(c => c.classList.add('in')));
}
// form: category first, then only the courses whose admission is open right now
const openCourses = k => COURSES.filter(c => admission(c).open && (k === 'other' ? !CATS.some(x => x.id === c.catId) : c.catId === k));
function fillSelect(keepCat) {
  const g = groups(), cs = $('cat'), prev = keepCat ?? cs.value;
  cs.innerHTML = g.length ? '<option value="">Select a category</option>' + g.map(x => `<option value="${esc(x.key)}">${esc(x.name || 'Courses')}${openCourses(x.key).length ? '' : ' (admission closed)'}</option>`).join('') : '<option value="">No category open right now</option>';
  if (g.some(x => x.key === prev)) cs.value = prev;
  fillCourses();
  $('sb').disabled = !COURSES.length;
}
function fillCourses(sel) {
  const k = $('cat').value, l = k ? openCourses(k) : [];
  $('c').innerHTML = !k ? '<option value="">Select a category first</option>' : l.length ? '<option value="">Select a course</option>' + l.map(c => `<option value="${esc(c.id)}">${esc(c.title)}${c.dept ? ' – ' + esc(c.dept) : ''}</option>`).join('') : '<option value="">Admission is not open in this category</option>';
  if (sel) $('c').value = sel;
}
$('cat').onchange = () => fillCourses();

// ---- course details popup
const dlg = $('cm');
function openCourse(id) {
  const c = COURSES.find(x => x.id === id); if (!c) return;
  const syl = String(c.syllabus || '').split(/\r?\n/).map(x => x.trim()).filter(Boolean), long = String(c.desc || '').length > 700;
  $('cmb').innerHTML = `${c.photo ? `<img class="mimg" src="${c.photo}" alt="${esc(c.title)}">` : ''}
    <div class="mbd">${catName(c) ? `<span class="eyebrow">${esc(catName(c))}</span>` : ''}<h2>${esc(c.title)}</h2><div class="rule"></div>
    ${meta(c).length || c.dept ? `<div class="mmeta">${[c.dept && ['Department', c.dept], ...meta(c)].filter(Boolean).map(([k, v]) => `<div><b>${k}</b><span>${esc(v)}</span></div>`).join('')}</div>` : ''}
    <div class="mtx${long ? ' clamp' : ''}">${paras(c.desc || c.short)}</div>${long ? '<button type="button" class="btn g" id="rmb">Read more</button>' : ''}
    ${syl.length ? `<h3>Syllabus</h3><ul class="checks">${syl.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
    <p style="margin-top:22px"><span class="adm ${admission(c).open ? 'on' : 'off'}">${esc(admission(c).label)}</span></p>
    <p>${admission(c).open ? `<button type="button" class="btn" data-enrol="${esc(c.id)}">Apply for this course</button>` : ''}</p></div>`;
  if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0;
}
$('cmx').onclick = () => dlg.close();
dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
function enrol(id) {
  if (dlg.open) dlg.close();
  const c = COURSES.find(x => x.id === id);
  if (c) { const k = CATS.some(x => x.id === c.catId) ? c.catId : 'other'; $('cat').value = k; fillCourses(id); }
  $('admission').scrollIntoView({ behavior: 'smooth' });
  setTimeout(() => $('n').focus({ preventScroll: true }), 600);
}
document.addEventListener('click', e => {
  const t = e.target, v = t.closest('[data-view]'), n = t.closest('[data-enrol]'), p = t.closest('#cf .pill'), m = t.closest('[data-more]');
  const mc = t.closest('[data-c]');
  if (mc) { e.preventDefault(); $('lk').classList.remove('on'); document.querySelectorAll('.dd.open').forEach(x => x.classList.remove('open')); showCat(mc.dataset.c, true); }
  else if (v) openCourse(v.dataset.view);
  else if (n) enrol(n.dataset.enrol);
  else if (p) { cat = p.dataset.cat; drawFilters(); drawCourses(); }
  else if (m) { const k = m.dataset.more; counts[k] = (counts[k] ?? (cat === 'all' ? 3 : 6)) + 6; drawCourses(); }
  else if (t.id === 'rmb') { const x = $('cmb').querySelector('.mtx'); x.classList.toggle('open'); t.textContent = x.classList.contains('open') ? 'Show less' : 'Read more'; }
});

drawMenu();
async function load() {
  if (!isConfigured) { drawMenu(); drawCourses(); fillSelect(); return; }
  try {
    const { initializeApp } = await import(FB + 'firebase-app.js');
    const fs = await import(FB + 'firebase-firestore.js');
    fsm = fs; db = fs.getFirestore(initializeApp(firebaseConfig));
    const one = (c, id) => fs.getDoc(fs.doc(db, c, id)).catch(() => null);
    const [cs, ks, st, inf] = await Promise.all([fs.getDocs(fs.collection(db, 'courses')), fs.getDocs(fs.collection(db, 'categories')).catch(() => ({ docs: [] })), one('academyset', 'main'), one('academyinfo', 'main')]);
    PUB = st && st.exists() ? String(st.data().pub || '') : '';
    if (inf && inf.exists()) for (const [k, v] of Object.entries(inf.data())) if (k in INFO && String(v || '').trim()) INFO[k] = String(v).trim();
    CATS = mergeCats(ks.docs.map(d => ({ id: d.id, ...d.data() })));
    COURSES = cs.docs.map(d => ({ id: d.id, ...d.data() })).filter(c => c.published === true)
      .sort((a, b) => (a.order ?? 999) - (b.order ?? 999) || (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0));
    drawMenu(); drawFilters(); drawCourses(); fillSelect();
  } catch (e) {
    console.error(e);
    $('cg').innerHTML = '<div class="soon">Courses could not be loaded right now. Please refresh, or contact us on WhatsApp.</div>';
    fillSelect();
  }
}

// ---- enrolment: locked (encrypted) in the browser, so only the admin panel can read it
const b64 = b => { let t = ''; new Uint8Array(b).forEach(x => t += String.fromCharCode(x)); return btoa(t); };
async function seal(obj) {
  const pub = await crypto.subtle.importKey('spki', Uint8Array.from(atob(PUB), c => c.charCodeAt(0)), { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['encrypt']);
  const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt']), iv = crypto.getRandomValues(new Uint8Array(12));
  const d = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(obj)));
  const k = await crypto.subtle.encrypt({ name: 'RSA-OAEP' }, pub, await crypto.subtle.exportKey('raw', key));
  return { k: b64(k), iv: b64(iv), d: b64(d) };
}

// ---- "Application received" screen with the Application ID, office address and Google Maps link
const sd = $('sd');
function showSuccess(name, course, code, email, mailed) {
  const mapOk = /^https:\/\//i.test(INFO.mapUrl);
  const map = mapOk ? INFO.mapUrl : 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(INFO.address);
  const tel = INFO.phone.replace(/[^\d+]/g, ''), wa = 'https://wa.me/' + WA + '?text=' + encodeURIComponent(`Hello HAF Academy, I have applied for ${course}. My Application ID is ${code}.`);
  const note = String(INFO.note).split(/\r?\n/).map(x => x.trim()).filter(Boolean);
  $('sdb').innerHTML = `<div class="sdw">
    <svg class="chk" viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="24"/><path d="M14 27l8 8 16-17"/></svg>
    <h2>Application Submitted Successfully!</h2>
    <p class="sdp">Thank you, <b>${esc(name)}</b>. Your admission application for <b>${esc(course)}</b> has been received.</p>
    <div class="sref">Your Application ID<b>${esc(code)}</b><small>Status: Pending Verification</small></div>
    ${mailed ? `<p class="smail">A confirmation email is being sent to <b>${esc(email)}</b>. Please check your Spam folder too.</p>` : ''}
    <div class="svisit"><h3>Next step: please visit our office</h3>
      <p>Visit our office to collect your <b>admit card</b> and complete the remaining formalities. Please keep your Application ID with you.</p>
      <div class="saddr"><span class="pin">📍</span><div><b>HAF Academy Office</b><span>${esc(INFO.address)}</span>${INFO.hours ? `<small>Timing: ${esc(INFO.hours)}</small>` : ''}</div></div>
      ${note.length ? `<h4>Please bring</h4><ul class="checks">${note.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
      <div class="sgm"><iframe src="https://www.google.com/maps?q=${encodeURIComponent(INFO.address)}&output=embed" loading="lazy" referrerpolicy="no-referrer-when-downgrade" title="Office location"></iframe></div>
    </div>
    <p class="sbt"><a class="btn" href="${esc(map)}" target="_blank" rel="noopener">Open in Google Maps</a>${tel ? `<a class="btn g" href="tel:${esc(tel)}">Call office</a>` : ''}<a class="btn wa" href="${wa}" target="_blank" rel="noopener">WhatsApp</a></p>
    <button type="button" class="btn o dn" id="sdx">Close</button></div>`;
  sd.showModal(); sd.scrollTop = 0;
}
sd.addEventListener('click', e => { if (e.target === sd || e.target.id === 'sdx') sd.close(); });

const fx = (t, bad) => { $('fx').textContent = t; $('fx').style.color = bad ? '#b3261e' : ''; };
const istYear = d => +new Date(d).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }).slice(0, 4);
$('enq').onsubmit = async e => {
  e.preventDefault();
  if ($('hp').value) return fx('Thank you! Your application has been received.');
  const course = COURSES.find(c => c.id === $('c').value), name = $('n').value.trim(), mobile = $('m').value.trim(), email = $('e').value.trim();
  if (!$('cat').value) return fx('Please select a category.', true);
  if (!course) return fx('Please select a course.', true);
  if (!admission(course).open) return fx('Admission for this course is not open right now.', true);
  if (!name || mobile.replace(/\D/g, '').length < 10) return fx('Please enter your name and a valid mobile number.', true);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return fx('Please enter a valid email address. It is compulsory.', true);
  try { if (Date.now() - (+localStorage.getItem('haf_enrol') || 0) < 20000) return fx('Please wait a few seconds before submitting again.', true); } catch (_) {}
  const wa = 'https://wa.me/' + WA + '?text=' + encodeURIComponent(`Hello HAF Academy, I want to apply for ${course.title}.\nName: ${name}\nMobile: ${mobile}`);
  if (!PUB || !db || !window.crypto || !crypto.subtle) {
    $('fx').innerHTML = 'Online admission is not open yet. Please <a href="' + wa + '" target="_blank" rel="noopener"><u>message us on WhatsApp</u></a>.';
    return;
  }
  $('sb').disabled = true; fx('Submitting…');
  try {
    const sealed = await seal({ name, mobile, email, dob: $('d').value, qualification: $('q').value.trim(), message: $('ms').value.trim() });
    const code = (CATS.find(k => k.id === course.catId) || {}).code || 'GEN', year = course.admStart ? istYear(course.admStart.seconds * 1000) : istYear(Date.now());
    // running Application ID, e.g. HAF-CMP-2027-0001 (the counter and the application are saved together)
    const id = await fsm.runTransaction(db, async tx => {
      const cref = fsm.doc(db, 'counters', code + '-' + year), snap = await tx.get(cref);
      const n = (snap.exists() ? snap.data().n : 0) + 1, aid = makeAppId(code, year, n);
      tx.set(cref, { n });
      tx.set(fsm.doc(db, 'enrollments', aid), { appId: aid, courseId: course.id, course: course.title.slice(0, 150), status: 'Pending Verification', ...sealed, createdAt: fsm.serverTimestamp() });
      return aid;
    });
    $('enq').reset(); fillSelect(''); fx('');
    try { localStorage.setItem('haf_enrol', String(Date.now())); } catch (_) {}
    const mailed = /^https:\/\/script\.google\.com\//.test(MAIL_URL);
    if (mailed) fetch(MAIL_URL, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ to: email, appId: id, course: course.title }) }).catch(() => {});
    showSuccess(name, course.title, id, email, mailed);
  } catch (err) {
    console.error(err);
    fx(err && err.code === 'permission-denied' ? 'Admission for this course is closed right now. Please refresh the page.' : 'Sorry, could not submit right now. Please check your internet and try again.', true);
  }
  $('sb').disabled = !COURSES.length;
};

load();
