// HAF Academy mode of the admin panel: courses, categories, office info and enrolments.
// Enrolment details are encrypted in the visitor's browser (RSA + AES) so they are NOT readable by the public,
// even though the database is open. Only this panel can open them, with the passphrase set below.
import { mergeCats, STATUSES, IST, admission, toInput, fmtDate } from '../academy-data.js';

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const say = (id, t, err) => { const e = $(id); e.textContent = t; e.classList.toggle('err', !!err); };
const b64 = b => { let s = ''; new Uint8Array(b).forEach(x => s += String.fromCharCode(x)); return btoa(s); };
const ub64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const when = x => x && x.seconds ? new Date(x.seconds * 1000).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' }) : '';
const TABS = ['ac', 'ct', 'of', 'en'];

// ---- mode switch (Main Site / HAF Academy) and tabs: plain DOM, works before Firebase loads
const setMode = m => {
  const acad = m === 'acad';
  document.body.classList.toggle('acad', acad);
  $('siteMode').hidden = acad; $('acadMode').hidden = !acad;
  document.querySelectorAll('.ms').forEach(b => b.classList.toggle('on', b.dataset.m === m));
  $('vsite').href = acad ? '../hafacademy.html' : '../index.html';
  try { sessionStorage.setItem('haf_mode', m); } catch (_) {}
};
document.querySelectorAll('.ms').forEach(b => b.onclick = () => setMode(b.dataset.m));
document.querySelectorAll('.at').forEach(b => b.onclick = () => {
  document.querySelectorAll('.at').forEach(x => x.classList.toggle('on', x === b));
  TABS.forEach(id => $(id).hidden = id !== b.dataset.a);
});
try { if (sessionStorage.getItem('haf_mode') === 'acad') setMode('acad'); } catch (_) {}

// photo: shrink in the browser; small enough that the course text still has room in the 1 MB Firestore document
function shrink(file, max = 1400, LIM = 380000) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      let m = Math.min(max, Math.max(img.width, img.height));
      for (let i = 0; i < 14; i++, m *= 0.88) {
        const s = Math.min(1, m / Math.max(img.width, img.height)), c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.width * s)); c.height = Math.max(1, Math.round(img.height * s));
        const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, c.width, c.height);
        for (const q of [0.88, 0.8, 0.7, 0.6]) { const o = c.toDataURL('image/jpeg', q); if (o.length < LIM) return res(o); }
      }
      rej(new Error('too big'));
    };
    img.onerror = () => rej(new Error('not an image'));
    img.src = url;
  });
}

export function start({ db, fs }) {
  const { collection, getDocs, getDoc, addDoc, setDoc, updateDoc, deleteDoc, deleteField, doc, serverTimestamp, Timestamp } = fs;
  const why = e => e && e.code === 'permission-denied' ? ' Publish the latest firestore.rules (Firebase Console > Firestore > Rules > Publish).' : e && (e.code || e.message) ? ` (${e.code || e.message})` : '';
  const opts = (arr, sel) => arr.map(([v, l]) => `<option value="${esc(v)}"${v === sel ? ' selected' : ''}>${esc(l)}</option>`).join('');

  // ================= CATEGORIES =================
  let K = mergeCats([]), RAW = [];
  const catName = id => (K.find(k => k.id === id) || {}).name || '';
  async function loadCats() {
    try { RAW = (await getDocs(collection(db, 'categories'))).docs.map(d => ({ id: d.id, ...d.data() })); }
    catch (e) { console.error(e); say('kmsg', 'Could not load categories.' + why(e), true); RAW = []; }
    K = mergeCats(RAW);
    drawCats(); fillCatSelect();
  }
  function fillCatSelect(sel) {
    const cur = sel ?? $('ccatsel').value;
    $('ccatsel').innerHTML = '<option value="">Select a category</option>' + opts(K.map(k => [k.id, k.name]), cur);
  }
  function drawCats() {
    $('klist').innerHTML = K.map(k => `<div class="mrow" data-id="${esc(k.id)}" data-std="${k.std ? 1 : 0}"><div class="row cr"><input class="kn" value="${esc(k.name)}" aria-label="Name"><input class="kc" value="${esc(k.code)}" maxlength="4" aria-label="Code" style="flex:0 0 80px"><input class="ko" type="number" value="${k.order ?? 10}" aria-label="Order"></div>
      <input class="kd" value="${esc(k.desc || '')}" placeholder="Short description" aria-label="Description" maxlength="200" style="margin-top:6px">
      <div class="btns" style="display:flex;gap:8px;margin-top:6px"><button class="b s" data-ksave>Save</button><button class="b s d" data-krm>${k.std ? 'Reset to standard' : 'Delete'}</button>${k.std ? '<span class="badge">Standard</span>' : ''}<span class="mut">${L.filter(c => c.catId === k.id).length} course(s)</span></div></div>`).join('');
  }
  $('kadd').onclick = async () => {
    const name = $('kname').value.trim(), code = $('kcode').value.trim().toUpperCase();
    if (!name) return say('kmsg', 'Enter the category name.', true);
    if (!/^[A-Z]{2,4}$/.test(code)) return say('kmsg', 'The code must be 2 to 4 letters, e.g. CMP.', true);
    try {
      await addDoc(collection(db, 'categories'), { name, code, desc: $('kdesc').value.trim(), order: +$('kord').value || 10, createdAt: serverTimestamp() });
      $('kname').value = ''; $('kcode').value = ''; $('kdesc').value = ''; say('kmsg', 'Added.'); loadCats();
    } catch (e) { console.error(e); say('kmsg', 'Could not save.' + why(e), true); }
  };
  $('klist').onclick = async e => {
    const row = e.target.closest('.mrow'); if (!row) return; const id = row.dataset.id, std = row.dataset.std === '1';
    try {
      if (e.target.hasAttribute('data-ksave')) {
        const name = row.querySelector('.kn').value.trim(), code = row.querySelector('.kc').value.trim().toUpperCase();
        if (!name) return say('kmsg', 'Name cannot be empty.', true);
        if (!/^[A-Z]{2,4}$/.test(code)) return say('kmsg', 'The code must be 2 to 4 letters.', true);
        await setDoc(doc(db, 'categories', id), { name, code, desc: row.querySelector('.kd').value.trim(), order: +row.querySelector('.ko').value || 10, updatedAt: serverTimestamp() });
        say('kmsg', 'Saved.'); loadCats();
      } else if (e.target.hasAttribute('data-krm')) {
        const n = L.filter(c => c.catId === id).length;
        if (!confirm(std ? 'Reset this category to its standard name and order?' : `Delete this category?${n ? ` Its ${n} course(s) will show under "Other courses" until you move them.` : ''}`)) return;
        await deleteDoc(doc(db, 'categories', id)); say('kmsg', std ? 'Reset.' : 'Deleted.'); loadCats();
      }
    } catch (err) { console.error(err); say('kmsg', 'Could not save.' + why(err), true); }
  };

  // ================= COURSES =================
  let L = [], editing = null, cshown = 8;
  async function load() {
    try {
      L = (await getDocs(collection(db, 'courses'))).docs.map(d => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (a.order ?? 999) - (b.order ?? 999) || (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0));
    } catch (e) { console.error(e); say('cmsg', 'Could not load courses.' + why(e), true); L = []; }
    drawCourses(); drawCats();
  }
  function drawCourses() {
    const l = L.slice(0, cshown);
    $('clist').innerHTML = l.length ? l.map(c => { const a = admission(c); return `<div class="crow" data-id="${c.id}">${c.photo ? `<img src="${c.photo}" alt="">` : '<div class="nophoto">No photo</div>'}<div>
      <b>${esc(c.title)}</b><div><span class="badge${c.published ? '' : ' off'}">${c.published ? 'Live on website' : 'Hidden'}</span><span class="badge${a.open ? '' : ' warn'}">${esc(a.label)}</span></div>
      <div class="mut">${esc(catName(c.catId) || 'No category')}${c.dept ? ' › ' + esc(c.dept) : ''}</div>
      <div class="btns"><button class="b s" data-edit>Edit</button><button class="b s" data-toggle>${c.published ? 'Hide' : 'Show'}</button><button class="b s d" data-del>Delete</button></div></div></div>`; }).join('') : '<p class="mut">No courses yet. Add your first course above.</p>';
    $('clmore').innerHTML = L.length > cshown ? `<button class="b s" id="clm">Show more (${L.length - cshown} more)</button>` : '';
    if ($('clm')) $('clm').onclick = () => { cshown += 8; drawCourses(); };
  }

  const fields = { title: 'ctitle', dept: 'cdept', short: 'cshort', desc: 'cdesc', duration: 'cdur', fees: 'cfee', elig: 'celig', syllabus: 'csyl' };
  function reset() {
    editing = null; $('cfh').textContent = 'Add a course';
    Object.values(fields).forEach(id => $(id).value = '');
    fillCatSelect(''); $('cadm').checked = true; $('cstart').value = ''; $('cend').value = '';
    $('cord').value = 10; $('cpub').checked = true; $('cphoto').value = ''; $('crm').checked = false;
    $('crmw').hidden = true; $('cprev').innerHTML = ''; $('ccancel').hidden = true; $('csave').textContent = 'Save course';
  }
  $('ccancel').onclick = () => { reset(); say('cmsg', ''); };
  $('cphoto').onchange = () => {
    const f = $('cphoto').files[0];
    if (f) $('cprev').innerHTML = `<img src="${URL.createObjectURL(f)}" alt="" style="max-height:200px"><p class="mut">New photo selected.</p>`;
  };
  const day = (d, end) => Timestamp.fromDate(new Date(`${d}T${end ? '23:59:59' : '00:00:00'}${IST}`));
  $('csave').onclick = async () => {
    const title = $('ctitle').value.trim(), catId = $('ccatsel').value, s = $('cstart').value, en = $('cend').value;
    if (!title) return say('cmsg', 'Enter the course title.', true);
    if (!catId) return say('cmsg', 'Select the category for this course.', true);
    if (s && en && en < s) return say('cmsg', 'The admission end date cannot be before the start date.', true);
    const data = { catId, cat: catName(catId), published: $('cpub').checked, admOpen: $('cadm').checked, order: +$('cord').value || 10, updatedAt: serverTimestamp() };
    for (const [k, id] of Object.entries(fields)) data[k] = $(id).value.trim();
    if (s) data.admStart = day(s); else if (editing) data.admStart = deleteField();
    if (en) data.admEnd = day(en, true); else if (editing) data.admEnd = deleteField();
    $('csave').disabled = true; say('cmsg', 'Saving…');
    try {
      const f = $('cphoto').files[0];
      if (f) data.photo = await shrink(f);
      else if (editing && $('crm').checked) data.photo = deleteField();
      if (JSON.stringify(data).length > 960000) throw Object.assign(new Error('The text is too long for one course (about 900,000 characters is the maximum).'), { code: 'too-long' });
      if (editing) await updateDoc(doc(db, 'courses', editing), data);
      else { data.createdAt = serverTimestamp(); await addDoc(collection(db, 'courses'), data); }
      say('cmsg', data.published ? 'Saved. The course is live on the HAF Academy page.' : 'Saved (hidden from the website).');
      reset();
    } catch (e) { console.error(e); say('cmsg', 'Could not save.' + why(e), true); }
    $('csave').disabled = false; load();
  };
  $('clist').onclick = async e => {
    const row = e.target.closest('.crow'); if (!row) return;
    const c = L.find(x => x.id === row.dataset.id); if (!c) return;
    try {
      if (e.target.hasAttribute('data-edit')) {
        editing = c.id; $('cfh').textContent = 'Edit course';
        Object.entries(fields).forEach(([k, id]) => $(id).value = c[k] || '');
        fillCatSelect(c.catId || '');
        $('cadm').checked = c.admOpen === true; $('cstart').value = toInput(c.admStart); $('cend').value = toInput(c.admEnd);
        $('cord').value = c.order ?? 10; $('cpub').checked = !!c.published; $('cphoto').value = ''; $('crm').checked = false;
        $('crmw').hidden = !c.photo; $('cprev').innerHTML = c.photo ? `<img src="${c.photo}" alt="" style="max-height:200px"><p class="mut">Current photo. Choose a new file only to replace it.</p>` : '';
        $('ccancel').hidden = false; $('csave').textContent = 'Save changes'; say('cmsg', '');
        $('ac').scrollIntoView({ behavior: 'smooth' });
      } else if (e.target.hasAttribute('data-toggle')) {
        await updateDoc(doc(db, 'courses', c.id), { published: !c.published, updatedAt: serverTimestamp() }); load();
      } else if (e.target.hasAttribute('data-del') && confirm('Delete this course permanently? Applications already received for it are kept.')) {
        await deleteDoc(doc(db, 'courses', c.id)); if (editing === c.id) reset(); load();
      }
    } catch (err) { console.error(err); say('cmsg', 'Could not update.' + why(err), true); }
  };

  // ================= OFFICE & MAP =================
  const OF = doc(db, 'academyinfo', 'main'), OFD = { address: '51/1 Bashiruddin Munshi Lane, Howrah 711101, West Bengal', mapUrl: '', hours: '', phone: '7278904786', note: '' };
  const ofIds = { address: 'ofaddr', mapUrl: 'ofmap', hours: 'ofhrs', phone: 'ofphone', note: 'ofnote' };
  (async () => {
    let d = {};
    try { const s = await getDoc(OF); if (s.exists()) d = s.data(); } catch (e) { console.error(e); say('ofmsg', 'Could not load.' + why(e), true); }
    for (const [k, id] of Object.entries(ofIds)) $(id).value = d[k] ?? OFD[k];
  })();
  $('ofsave').onclick = async () => {
    const data = { updatedAt: serverTimestamp() };
    for (const [k, id] of Object.entries(ofIds)) data[k] = $(id).value.trim();
    if (!data.address) return say('ofmsg', 'Enter the office address.', true);
    if (data.mapUrl && !/^https:\/\//i.test(data.mapUrl)) return say('ofmsg', 'The map link must start with https://', true);
    try { await setDoc(OF, data); say('ofmsg', 'Saved. Students will see this after they apply.'); }
    catch (e) { console.error(e); say('ofmsg', 'Could not save.' + why(e), true); }
  };

  // ================= ENROLMENTS (encrypted) =================
  const SET = doc(db, 'academyset', 'main');
  let CFG = null, PRIV = null, EN = [], eshown = 10, efil = 'all', estf = 'all';
  const wrapKey = async (pass, salt) => crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 250000, hash: 'SHA-256' },
    await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  const show = id => ['esetup', 'elock', 'eopen'].forEach(x => $(x).hidden = x !== id);
  $('estf').innerHTML = '<option value="all">All statuses</option>' + opts(STATUSES.map(x => [x, x]));

  async function loadCfg() {
    try { const s = await getDoc(SET); CFG = s.exists() && s.data().pub ? s.data() : null; }
    catch (e) { console.error(e); say('emsg2', 'Could not load.' + why(e), true); return; }
    show(PRIV ? 'eopen' : CFG ? 'elock' : 'esetup');
    if (PRIV) loadEn();
  }
  $('esetbtn').onclick = async () => {
    const p1 = $('epass').value, p2 = $('epass2').value;
    if (p1.length < 8) return say('emsg2', 'Passphrase must be at least 8 characters.', true);
    if (p1 !== p2) return say('emsg2', 'The two passphrases do not match.', true);
    $('esetbtn').disabled = true; say('emsg2', 'Setting up…');
    try {
      const kp = await crypto.subtle.generateKey({ name: 'RSA-OAEP', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['encrypt', 'decrypt']);
      const salt = crypto.getRandomValues(new Uint8Array(16)), wiv = crypto.getRandomValues(new Uint8Array(12));
      const wrap = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: wiv }, await wrapKey(p1, salt), await crypto.subtle.exportKey('pkcs8', kp.privateKey));
      await setDoc(SET, { pub: b64(await crypto.subtle.exportKey('spki', kp.publicKey)), wrap: b64(wrap), salt: b64(salt), wiv: b64(wiv), updatedAt: serverTimestamp() });
      $('epass').value = ''; $('epass2').value = ''; say('emsg2', 'Done. Admission is now open on the website.');
      CFG = null; await loadCfg(); if (CFG) await unlockWith(p1);
    } catch (e) { console.error(e); say('emsg2', 'Could not set up.' + why(e), true); }
    $('esetbtn').disabled = false;
  };
  async function unlockWith(pass) {
    try {
      const pk = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: ub64(CFG.wiv) }, await wrapKey(pass, ub64(CFG.salt)), ub64(CFG.wrap));
      PRIV = await crypto.subtle.importKey('pkcs8', pk, { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['decrypt']);
    } catch (e) { say('emsg2', 'Wrong passphrase.', true); return false; }
    say('emsg2', ''); show('eopen'); loadEn(); return true;
  }
  $('eunlock').onclick = async () => { if (!$('enpw').value) return; $('eunlock').disabled = true; await unlockWith($('enpw').value); $('enpw').value = ''; $('eunlock').disabled = false; };
  $('enpw').onkeydown = e => { if (e.key === 'Enter') $('eunlock').click(); };
  $('elockb').onclick = () => { PRIV = null; EN = []; show('elock'); };

  async function decryptRec(r) {
    try {
      const raw = await crypto.subtle.decrypt({ name: 'RSA-OAEP' }, PRIV, ub64(r.k));
      const aes = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
      return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: ub64(r.iv) }, aes, ub64(r.d))));
    } catch (_) { return null; }
  }
  async function loadEn() {
    say('emsg3', 'Loading…');
    try {
      const raw = (await getDocs(collection(db, 'enrollments'))).docs.map(d => ({ id: d.id, ...d.data() }));
      EN = await Promise.all(raw.map(async r => ({ ...r, p: await decryptRec(r) })));
      EN.sort((a, b) => (b.createdAt?.seconds ?? 9e9) - (a.createdAt?.seconds ?? 9e9));
      say('emsg3', '');
    } catch (e) { console.error(e); say('emsg3', 'Could not load applications.' + why(e), true); EN = []; }
    const seen = new Map(); EN.forEach(r => seen.set(r.courseId, r.course));
    $('efil').innerHTML = '<option value="all">All courses</option>' + [...seen].map(([id, t]) => `<option value="${esc(id)}"${id === efil ? ' selected' : ''}>${esc(t)}</option>`).join('');
    if (!seen.has(efil)) efil = 'all'; $('efil').value = efil;
    drawEn();
  }
  const stat = r => r.status || 'Pending Verification';
  const view = () => EN.filter(r => (efil === 'all' || r.courseId === efil) && (estf === 'all' || stat(r) === estf));
  function drawEn() {
    const l = view(), shown = l.slice(0, eshown);
    $('ecount').textContent = l.length ? `${l.length} application${l.length > 1 ? 's' : ''}` : '';
    $('enlist').innerHTML = shown.length ? shown.map(r => {
      const p = r.p;
      return `<div class="erow" data-id="${esc(r.id)}"><div class="eh"><div><b>${p ? esc(p.name) : '<i>Could not decrypt</i>'}</b>${p ? ` · <a href="tel:${esc(p.mobile)}">${esc(p.mobile)}</a>` : ''}<br><small class="mut">${esc(r.appId || '')} · ${esc(r.course)} · ${when(r.createdAt)}</small></div>
        <div class="btns"><select class="est" aria-label="Status">${opts(STATUSES.map(x => [x, x]), stat(r))}</select><button class="b s" data-det>Details</button><button class="b s d" data-erm>Delete</button></div></div>
        ${p ? `<dl class="edet" hidden><dt>Application ID</dt><dd>${esc(r.appId || '-')}</dd><dt>Course</dt><dd>${esc(r.course)}</dd><dt>Name</dt><dd>${esc(p.name)}</dd><dt>Mobile</dt><dd>${esc(p.mobile)}</dd><dt>Email</dt><dd>${esc(p.email) || '-'}</dd><dt>Date of birth</dt><dd>${esc(p.dob) || '-'}</dd><dt>Qualification</dt><dd>${esc(p.qualification) || '-'}</dd><dt>Message</dt><dd style="white-space:pre-wrap">${esc(p.message) || '-'}</dd></dl>` : ''}</div>`;
    }).join('') : '<p class="mut">No applications here.</p>';
    $('emore').innerHTML = l.length > eshown ? `<button class="b s" id="emb">Show more (${l.length - eshown} more)</button>` : '';
    if ($('emb')) $('emb').onclick = () => { eshown += 10; drawEn(); };
  }
  $('efil').onchange = () => { efil = $('efil').value; eshown = 10; drawEn(); };
  $('estf').onchange = () => { estf = $('estf').value; eshown = 10; drawEn(); };
  $('erefresh').onclick = loadEn;
  $('enlist').onchange = async e => {
    if (!e.target.classList.contains('est')) return;
    const row = e.target.closest('.erow'), r = EN.find(x => x.id === row.dataset.id); if (!r) return;
    try { await updateDoc(doc(db, 'enrollments', r.id), { status: e.target.value }); r.status = e.target.value; say('emsg3', `${r.appId || 'Application'}: status set to "${e.target.value}".`); }
    catch (err) { console.error(err); e.target.value = stat(r); say('emsg3', 'Could not change the status.' + why(err), true); }
  };
  $('enlist').onclick = async e => {
    const row = e.target.closest('.erow'); if (!row) return;
    if (e.target.hasAttribute('data-det')) { const d = row.querySelector('.edet'); if (d) { d.hidden = !d.hidden; e.target.textContent = d.hidden ? 'Details' : 'Hide'; } }
    else if (e.target.hasAttribute('data-erm') && confirm('Delete this application permanently?')) {
      try { await deleteDoc(doc(db, 'enrollments', row.dataset.id)); EN = EN.filter(r => r.id !== row.dataset.id); drawEn(); } catch (err) { console.error(err); say('emsg3', 'Could not delete.' + why(err), true); }
    }
  };
  $('ecsv').onclick = () => {
    const l = view().filter(r => r.p); if (!l.length) return say('emsg3', 'Nothing to download.', true);
    const cell = v => { v = String(v ?? ''); if (/^[=+\-@]/.test(v) && !/^[+\-]?[0-9 \-]+$/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; };
    const rows = [['Application ID', 'Status', 'Date', 'Course', 'Name', 'Mobile', 'Email', 'Date of birth', 'Qualification', 'Message']].concat(l.map(r => [r.appId, stat(r), when(r.createdAt), r.course, r.p.name, r.p.mobile, r.p.email, r.p.dob, r.p.qualification, r.p.message]));
    const blob = new Blob(['\ufeff' + rows.map(r => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'HAF-Academy-applications.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };

  (async () => { await load(); await loadCats(); reset(); })(); loadCfg();
}
