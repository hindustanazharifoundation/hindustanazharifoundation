import { firebaseConfig, isConfigured, FB } from './firebase-config.js';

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

// ---- courses (only courses the admin has published are shown)
let COURSES = [], PUB = '', cat = 'all', shown = 6, db = null, fsm = null;

const meta = c => [c.duration && ['Duration', c.duration], c.fees && ['Fees', c.fees], c.elig && ['Eligibility', c.elig]].filter(Boolean);

function drawFilters() {
  const cats = [...new Set(COURSES.map(c => c.cat).filter(Boolean))];
  $('cf').innerHTML = cats.length > 1 ? ['all', ...cats].map(x => `<button type="button" class="pill${x === cat ? ' on' : ''}" data-cat="${esc(x)}">${x === 'all' ? 'All courses' : esc(x)}</button>`).join('') : '';
}
function drawCourses() {
  const g = $('cg');
  if (!COURSES.length) { g.innerHTML = '<div class="soon" style="grid-column:1/-1">New courses will be announced here soon. Please check again shortly.</div>'; return; }
  const all = COURSES.filter(c => cat === 'all' || c.cat === cat), l = all.slice(0, shown);
  $('cmore').innerHTML = all.length > shown ? `<button type="button" class="btn g" id="cmb2">Show more courses (${all.length - shown})</button>` : '';
  g.innerHTML = l.map((c, i) => `<article class="cc" style="--d:${Math.min(i, 8) * 70}ms">
    <button type="button" class="cimg" data-view="${esc(c.id)}" aria-label="View ${esc(c.title)}">${c.photo ? `<img src="${c.photo}" alt="${esc(c.title)}" loading="lazy">` : `<span class="noimg">${esc((c.title || '?')[0])}</span>`}${c.cat ? `<em>${esc(c.cat)}</em>` : ''}</button>
    <div class="cb"><h3>${esc(c.title)}</h3>${c.short ? `<p>${esc(c.short)}</p>` : ''}
    <div class="chips">${meta(c).slice(0, 2).map(([k, v]) => `<span><b>${k}</b> ${esc(v)}</span>`).join('')}</div>
    <div class="cbt"><button type="button" class="btn g" data-view="${esc(c.id)}">View details</button><button type="button" class="btn" data-enrol="${esc(c.id)}">Enrol now</button></div></div></article>`).join('');
  requestAnimationFrame(() => g.querySelectorAll('.cc').forEach(el => el.classList.add('in')));
}
function fillSelect() {
  const s = $('c');
  s.innerHTML = COURSES.length ? '<option value="">Select a course</option>' + COURSES.map(c => `<option value="${esc(c.id)}">${esc(c.title)}</option>`).join('') : '<option value="">No course open right now</option>';
  $('sb').disabled = !COURSES.length;
}

const dlg = $('cm');
function openCourse(id) {
  const c = COURSES.find(x => x.id === id); if (!c) return;
  const syl = String(c.syllabus || '').split(/\r?\n/).map(x => x.trim()).filter(Boolean);
  $('cmb').innerHTML = `${c.photo ? `<img class="mimg" src="${c.photo}" alt="${esc(c.title)}">` : ''}
    <div class="mbd">${c.cat ? `<span class="eyebrow">${esc(c.cat)}</span>` : ''}<h2>${esc(c.title)}</h2><div class="rule"></div>
    ${meta(c).length ? `<div class="mmeta">${meta(c).map(([k, v]) => `<div><b>${k}</b><span>${esc(v)}</span></div>`).join('')}</div>` : ''}
    <div class="mtx${String(c.desc || '').length > 700 ? ' clamp' : ''}">${paras(c.desc || c.short)}</div>${String(c.desc || '').length > 700 ? '<button type="button" class="btn g" id="rmb">Read more</button>' : ''}
    ${syl.length ? `<h3>Syllabus</h3><ul class="checks">${syl.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
    <p style="margin-top:22px"><button type="button" class="btn" data-enrol="${esc(c.id)}">Enrol in this course</button></p></div>`;
  if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0;
}
$('cmx').onclick = () => dlg.close();
dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
function enrol(id) {
  if (dlg.open) dlg.close();
  $('c').value = id;
  $('admission').scrollIntoView({ behavior: 'smooth' });
  setTimeout(() => $('n').focus({ preventScroll: true }), 600);
}
document.addEventListener('click', e => {
  const v = e.target.closest('[data-view]'), n = e.target.closest('[data-enrol]'), p = e.target.closest('#cf .pill');
  if (v) openCourse(v.dataset.view);
  else if (n) enrol(n.dataset.enrol);
  else if (p) { cat = p.dataset.cat; shown = 6; drawFilters(); drawCourses(); }
  else if (e.target.id === 'cmb2') { shown += 6; drawCourses(); }
  else if (e.target.id === 'rmb') { const t = $('cmb').querySelector('.mtx'); t.classList.toggle('open'); e.target.textContent = t.classList.contains('open') ? 'Show less' : 'Read more'; }
});

async function load() {
  if (!isConfigured) { drawCourses(); fillSelect(); return; }
  try {
    const { initializeApp } = await import(FB + 'firebase-app.js');
    const fs = await import(FB + 'firebase-firestore.js');
    fsm = fs; db = fs.getFirestore(initializeApp(firebaseConfig));
    const [cs, st] = await Promise.all([fs.getDocs(fs.collection(db, 'courses')), fs.getDoc(fs.doc(db, 'academyset', 'main')).catch(() => null)]);
    PUB = st && st.exists() ? String(st.data().pub || '') : '';
    COURSES = cs.docs.map(d => ({ id: d.id, ...d.data() })).filter(c => c.published === true)
      .sort((a, b) => (a.order ?? 999) - (b.order ?? 999) || (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0));
    drawFilters(); drawCourses(); fillSelect();
  } catch (e) {
    console.error(e);
    $('cg').innerHTML = '<div class="soon" style="grid-column:1/-1">Courses could not be loaded right now. Please refresh, or contact us on WhatsApp.</div>';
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
const fx = (t, bad) => { $('fx').textContent = t; $('fx').style.color = bad ? '#b3261e' : ''; };
$('enq').onsubmit = async e => {
  e.preventDefault();
  if ($('hp').value) return fx('Thank you! Your enrolment has been received.');
  const course = COURSES.find(c => c.id === $('c').value), name = $('n').value.trim(), mobile = $('m').value.trim();
  if (!course) return fx('Please select a course.', true);
  if (!name || mobile.replace(/\D/g, '').length < 10) return fx('Please enter your name and a valid mobile number.', true);
  try { if (Date.now() - (+localStorage.getItem('haf_enrol') || 0) < 20000) return fx('Please wait a few seconds before submitting again.', true); } catch (_) {}
  const wa = 'https://wa.me/' + WA + '?text=' + encodeURIComponent(`Hello HAF Academy, I want to enrol in ${course.title}.\nName: ${name}\nMobile: ${mobile}`);
  if (!PUB || !db || !window.crypto || !crypto.subtle) {
    $('fx').innerHTML = 'Online enrolment is not open yet. Please <a href="' + wa + '" target="_blank" rel="noopener"><u>message us on WhatsApp</u></a>.';
    return;
  }
  $('sb').disabled = true; fx('Submitting…');
  try {
    const sealed = await seal({ name, mobile, email: $('e').value.trim(), dob: $('d').value, qualification: $('q').value.trim(), message: $('ms').value.trim() });
    await fsm.addDoc(fsm.collection(db, 'enrollments'), { courseId: course.id, course: course.title.slice(0, 150), ...sealed, createdAt: fsm.serverTimestamp() });
    $('enq').reset(); fillSelect();
    $('fx').innerHTML = 'Thank you, ' + esc(name) + '! Your enrolment for <b>' + esc(course.title) + '</b> has been received. Our team will contact you soon. <a href="' + wa + '" target="_blank" rel="noopener"><u>Message us on WhatsApp</u></a>';
    try { localStorage.setItem('haf_enrol', String(Date.now())); } catch (_) {}
  } catch (err) {
    console.error(err); fx('Sorry, could not submit right now. Please check your internet and try again.', true);
  }
  $('sb').disabled = !COURSES.length;
};

load();
