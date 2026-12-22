import { firebaseConfig, isConfigured, FB } from '../firebase-config.js';
import { TEAMS, GAL, WORK, EVS, REPORT_TYPES, LEGAL, AWARDS } from '../site-data.js';
import { start as startAcademy } from './academy.js';
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const say = (id, t, err) => { const e = $(id); e.textContent = t; e.classList.toggle('err', !!err); };

// ---- password gate (stored as a SHA-256 hash, not plain text)
const PASS_HASH = '255ae9046a60af557aff05dee4fc59f6394e01235225d4ed88fc931641755ef9';
const sha = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, '0')).join('');
let started = false;
function unlock() {
  $('login').hidden = true; $('app').hidden = false;
  if (!isConfigured) { $('cfgwarn').hidden = false; return; }
  if (!started) { started = true; init(); }
}
async function tryLogin() {
  say('lmsg', '');
  if (await sha($('pw').value) === PASS_HASH) {
    try { sessionStorage.setItem('haf_admin', '1'); } catch (e) {}
    $('pw').value = ''; unlock();
  } else say('lmsg', 'Wrong password.', true);
}
$('go').onclick = tryLogin;
$('pw').onkeydown = e => { if (e.key === 'Enter') tryLogin(); };
$('out').onclick = () => { try { sessionStorage.removeItem('haf_admin'); } catch (e) {} location.reload(); };
try { if (sessionStorage.getItem('haf_admin') === '1') unlock(); } catch (e) {}

async function init() {
  const { initializeApp } = await import(FB + 'firebase-app.js');
  const fs = await import(FB + 'firebase-firestore.js');
  const { getFirestore, collection, getDocs, getDoc, addDoc, setDoc, updateDoc, deleteDoc, deleteField, doc, serverTimestamp, query, where } = fs;
  const db = getFirestore(initializeApp(firebaseConfig));
  startAcademy({ db, fs });   // HAF Academy mode (courses + Google Sheet setup)

  loadSug();
  async function loadSug() {
    say('smsg', '');
    try {
      const s = await getDocs(collection(db, 'suggestions'));
      const l = s.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (b.createdAt?.seconds ?? 9e9) - (a.createdAt?.seconds ?? 9e9));
      $('slist').innerHTML = l.length ? l.map(x => `<div class="sg" data-id="${x.id}"><small>${x.createdAt ? new Date(x.createdAt.seconds * 1000).toLocaleString('en-IN') : ''} · ${esc(x.name) || 'Anonymous'}${x.contact ? ' · ' + esc(x.contact) : ''}</small><p>${esc(x.message)}</p><button class="b s d" data-sdel>Delete</button></div>`).join('') : '<p class="mut">No suggestions yet.</p>';
    } catch (e) { console.error(e); say('smsg', 'Could not load suggestions. Publish the latest firestore.rules and refresh.', true); }
  }
  $('slist').onclick = async e => {
    const row = e.target.closest('.sg'); if (!row || !e.target.hasAttribute('data-sdel') || !confirm('Delete this suggestion?')) return;
    await deleteDoc(doc(db, 'suggestions', row.dataset.id)); loadSug();
  };

  // ---- tabs
  document.querySelectorAll('.t').forEach(b => b.onclick = () => {
    document.querySelectorAll('.t').forEach(x => x.classList.toggle('on', x === b));
    ['ph', 'aw', 'tm', 'wk', 'ev', 'ar', 'lg', 'fp', 'pt', 'sug'].forEach(id => $(id).hidden = id !== b.dataset.t);
  });

  // ---- photos: shrink in the browser, store inside Firestore (no paid Storage plan needed)
  const byOrder = (a, b) => (a.order ?? 999) - (b.order ?? 999);
  const opts = (arr, sel) => arr.map(([s, l]) => `<option value="${s}"${s === sel ? ' selected' : ''}>${esc(l)}</option>`).join('');
  // Keeps photos sharp: up to 2400px and the highest JPEG quality that fits in one Firestore document (~900 KB). Logos keep transparency (PNG).
  function shrink(file, start = 2400, logo = false) {
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(file), img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        const LIM = 900000;
        const draw = max => {
          const s = Math.min(1, max / Math.max(img.width, img.height));
          const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.width * s)); c.height = Math.max(1, Math.round(img.height * s));
          const x = c.getContext('2d'); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
          if (!logo) { x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); }
          x.drawImage(img, 0, 0, c.width, c.height); return c;
        };
        let max = Math.min(start, Math.max(img.width, img.height)), last = null;
        for (let i = 0; i < 14; i++, max *= 0.9) {
          const c = draw(max);
          if (logo) { const p = c.toDataURL('image/png'); if (p.length < LIM) return res(p); }
          let lo = 0.7, hi = 0.98, best = null;               // best quality that still fits
          for (let k = 0; k < 7; k++) { const q = (lo + hi) / 2, o = c.toDataURL('image/jpeg', q); if (o.length < LIM) { best = o; lo = q; } else hi = q; }
          if (best) { last = best; if (lo >= 0.88) return res(best); }   // high quality: done, else try a slightly smaller size
        }
        last ? res(last) : rej(new Error('too big'));
      };
      img.onerror = () => rej(new Error('not an image'));
      img.src = url;
    });
  }
  $('pcat').innerHTML = opts(GAL);
  $('pfil').innerHTML = '<option value="all">All photos</option><option value="none">No category</option>' + opts(GAL);
  $('up').onclick = async () => {
    const files = [...$('files').files];
    if (!files.length) return say('umsg', 'Choose at least one photo.', true);
    $('up').disabled = true; let ok = 0;
    for (const [i, f] of files.entries()) {
      say('umsg', `Uploading ${i + 1} of ${files.length}…`);
      try {
        const data = await shrink(f);
        await addDoc(collection(db, 'gallery'), { data, caption: $('capt').value.trim(), cat: $('pcat').value, createdAt: serverTimestamp() });
        ok++;
      } catch (e) { console.error(e); say('umsg', `Could not upload "${f.name}": ${e.message}`, true); }
    }
    $('up').disabled = false; $('files').value = ''; $('capt').value = '';
    if (ok === files.length) say('umsg', `Done. ${ok} photo(s) uploaded.`);
    loadPhotos();
  };
  let PH = [];
  async function loadPhotos() {
    const s = await getDocs(collection(db, 'gallery'));
    PH = s.docs.map(d => ({ id: d.id, ...d.data() })).filter(p => p.cat !== AWARDS).sort((a, b) => (b.createdAt?.seconds ?? 9e9) - (a.createdAt?.seconds ?? 9e9));
    drawPhotos();
  }
  function drawPhotos() {
    const f = $('pfil').value, l = PH.filter(p => f === 'all' || (f === 'none' ? !p.cat : p.cat === f));
    $('plist').innerHTML = l.length ? l.map(p => `<div class="ph"><img src="${p.data}" alt=""><div>${esc(p.caption) || '&nbsp;'}<select data-cat="${p.id}"><option value=""${p.cat ? '' : ' selected'}>— No category —</option>${opts(GAL, p.cat)}</select><button class="b d" data-del="${p.id}">Delete</button></div></div>`).join('') : '<p class="mut">No photos here.</p>';
  }
  $('pfil').onchange = drawPhotos;
  $('plist').onchange = async e => {
    const id = e.target.dataset.cat; if (!id) return;
    try { await updateDoc(doc(db, 'gallery', id), { cat: e.target.value }); say('umsg', 'Category saved.'); loadPhotos(); } catch (err) { console.error(err); say('umsg', 'Could not save the category.', true); }
  };
  $('plist').onclick = async e => {
    const id = e.target.dataset.del; if (!id || !confirm('Delete this photo from the site?')) return;
    await deleteDoc(doc(db, 'gallery', id)); loadPhotos();
  };
  loadPhotos();

  // ---- awards & recognition (stored in the "gallery" collection with cat = awards, shown on their own page)
  $('awup').onclick = async () => {
    const files = [...$('awf').files];
    if (!files.length) return say('awmsg', 'Choose at least one photo.', true);
    $('awup').disabled = true; let ok = 0;
    for (const [i, f] of files.entries()) {
      say('awmsg', `Uploading ${i + 1} of ${files.length}…`);
      try { await addDoc(collection(db, 'gallery'), { data: await shrink(f), caption: $('awc').value.trim(), cat: AWARDS, createdAt: serverTimestamp() }); ok++; }
      catch (e) { console.error(e); say('awmsg', `Could not upload "${f.name}": ${e.message}`, true); }
    }
    $('awup').disabled = false; $('awf').value = ''; $('awc').value = '';
    if (ok === files.length) say('awmsg', `Done. ${ok} photo(s) uploaded.`);
    loadAwards();
  };
  async function loadAwards() {
    let l = [];
    try { l = (await getDocs(query(collection(db, 'gallery'), where('cat', '==', AWARDS)))).docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (b.createdAt?.seconds ?? 9e9) - (a.createdAt?.seconds ?? 9e9)); }
    catch (e) { console.error(e); say('awmsg', 'Could not load awards.', true); }
    $('awlist').innerHTML = l.length ? l.map(x => `<div class="evrow" data-id="${x.id}"><img src="${x.data}" alt="" style="object-fit:contain;background:#fff"><div>
      <input class="awt" value="${esc(x.caption)}" placeholder="Award title / caption" maxlength="120" aria-label="Caption">
      <div class="btns"><button class="b s" data-awsave>Save</button><button class="b s d" data-awrm>Delete</button></div></div></div>`).join('') : '<p class="mut">No awards added yet.</p>';
  }
  $('awlist').onclick = async e => {
    const row = e.target.closest('.evrow'); if (!row) return; const id = row.dataset.id;
    try {
      if (e.target.hasAttribute('data-awsave')) { await updateDoc(doc(db, 'gallery', id), { caption: row.querySelector('.awt').value.trim() }); say('awmsg', 'Saved.'); loadAwards(); }
      else if (e.target.hasAttribute('data-awrm') && confirm('Delete this photo from the site?')) { await deleteDoc(doc(db, 'gallery', id)); say('awmsg', 'Deleted.'); loadAwards(); }
    } catch (err) { console.error(err); say('awmsg', 'Could not save. Try again.', true); }
  };
  loadAwards();

  // ---- PDF helpers (PDF split into 600 KB pieces, stored in Firestore)
  const CHUNK = 600000, MAXPDF = 10 * 1024 * 1024;
  const readB64 = blob => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result.split(',')[1]); r.onerror = rej; r.readAsDataURL(blob); });
  const mb = n => (n / 1048576).toFixed(1) + ' MB';

  // ---- programmes & events (Upcoming/Ongoing: poster image. Completed: PDF report)
  $('es').innerHTML = opts(EVS.map(e => [e[0], e[1]]));
  const wipeEv = async id => { const s = await getDocs(collection(db, 'events', id, 'chunks')); for (const d of s.docs) await deleteDoc(d.ref); };
  const why = e => e && e.code === 'permission-denied' ? ' Firestore rules are not published yet: Firebase Console > Firestore > Rules > paste firestore.rules > Publish.' : e && (e.code || e.message) ? ` (${e.code || e.message})` : '';
  const pdfErr = f => (f.type !== 'application/pdf' && !/\.pdf$/i.test(f.name)) ? 'Only PDF files are allowed.' : f.size > MAXPDF ? `This PDF is ${mb(f.size)}. Please compress it below 10 MB (ilovepdf.com / smallpdf.com) and try again.` : '';
  async function putEvPdf(id, f) {
    await wipeEv(id);
    const n = Math.ceil(f.size / CHUNK);
    for (let i = 0; i < n; i++) {
      say('emsg', `Uploading PDF part ${i + 1} of ${n}…`);
      const d = await readB64(f.slice(i * CHUNK, (i + 1) * CHUNK));
      await setDoc(doc(db, 'events', id, 'chunks', String(i).padStart(3, '0')), { i, d });
    }
    return { fileName: f.name, size: f.size, chunks: n };
  }
  const evToggle = () => { const c = $('es').value === 'completed'; $('epw').hidden = c; $('epdw').hidden = !c; };
  $('es').onchange = evToggle; evToggle();
  $('eup').onclick = async () => {
    const t = $('et').value.trim(), done = $('es').value === 'completed', f = (done ? $('epd') : $('ep')).files[0];
    if (!t) return say('emsg', 'Enter the title.', true);
    if (!f) return say('emsg', done ? 'Choose the PDF file for this completed project.' : 'Choose a poster image.', true);
    if (done && pdfErr(f)) return say('emsg', pdfErr(f), true);
    let y = $('ey').value.trim(); if (y && !/^https?:\/\//i.test(y)) y = 'https://' + y;
    $('eup').disabled = true; say('emsg', 'Uploading…');
    const ref = doc(collection(db, 'events'));
    try {
      const data = { title: t, desc: $('ed').value.trim(), youtube: y, status: $('es').value, createdAt: serverTimestamp() };
      if (done) Object.assign(data, await putEvPdf(ref.id, f)); else data.poster = await shrink(f);
      await setDoc(ref, data);
      $('et').value = ''; $('ed').value = ''; $('ey').value = ''; $('ep').value = ''; $('epd').value = '';
      say('emsg', 'Done. Event added to the site.');
    } catch (e) { console.error(e); try { await wipeEv(ref.id); } catch (_) {} say('emsg', 'Upload failed.' + why(e), true); }
    $('eup').disabled = false; loadEvents();
  };
  let EV = [];
  const evSync = row => { const c = row.querySelector('.es').value === 'completed'; row.querySelector('.evimg').hidden = c; row.querySelector('.evpdf').hidden = !c; };
  async function loadEvents() {
    const s = await getDocs(collection(db, 'events'));
    EV = s.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (b.createdAt?.seconds ?? 9e9) - (a.createdAt?.seconds ?? 9e9));
    $('elist').innerHTML = EV.length ? EV.map(x => `<div class="evrow" data-id="${x.id}">${x.poster ? `<img src="${x.poster}" alt="">` : `<div class="mut">${x.chunks > 0 ? 'PDF' : 'No image'}</div>`}<div>
      <select class="es" aria-label="Type">${opts(EVS.map(e => [e[0], e[1]]), x.status || 'upcoming')}</select>
      <input class="et" value="${esc(x.title)}" aria-label="Title"><input class="ey" value="${esc(x.youtube)}" placeholder="YouTube link" aria-label="YouTube link"><input class="ed" value="${esc(x.desc)}" placeholder="Short description" aria-label="Description">
      <label class="evimg">Poster image${x.poster ? ' (choose only to replace)' : ''}<input class="ep" type="file" accept="image/*"></label>
      <label class="evpdf">PDF report${x.chunks > 0 ? ` – current: ${esc(x.fileName)} · ${mb(x.size || 0)} (choose only to replace)` : ' – not added yet'}<input class="epd" type="file" accept="application/pdf"></label>
      <div class="btns"><button class="b s" data-esave>Save</button><button class="b s d" data-erm>Delete</button></div></div></div>`).join('') : '<p class="mut">No events yet.</p>';
    document.querySelectorAll('#elist .evrow').forEach(evSync);
  }
  $('elist').onchange = e => { if (e.target.classList.contains('es')) evSync(e.target.closest('.evrow')); };
  $('elist').onclick = async e => {
    const row = e.target.closest('.evrow'); if (!row) return; const id = row.dataset.id;
    if (e.target.hasAttribute('data-esave')) {
      let y = row.querySelector('.ey').value.trim(); if (y && !/^https?:\/\//i.test(y)) y = 'https://' + y;
      const title = row.querySelector('.et').value.trim(); if (!title) return say('emsg', 'Title cannot be empty.', true);
      const cur = EV.find(v => v.id === id) || {}, status = row.querySelector('.es').value;
      const upd = { title, youtube: y, desc: row.querySelector('.ed').value.trim(), status };
      const imgF = row.querySelector('.ep').files[0], pdfF = row.querySelector('.epd').files[0];
      try {
        if (status === 'completed') {
          if (pdfF) { if (pdfErr(pdfF)) return say('emsg', pdfErr(pdfF), true); say('emsg', 'Uploading…'); Object.assign(upd, await putEvPdf(id, pdfF)); }
          else if (!(cur.chunks > 0)) return say('emsg', 'Choose the PDF file for a completed project.', true);
          upd.poster = deleteField();
        } else if (imgF) upd.poster = await shrink(imgF);
        else if (!cur.poster) return say('emsg', 'Choose a poster image for this type.', true);
        await updateDoc(doc(db, 'events', id), upd);
        say('emsg', 'Saved.');
      } catch (err) { console.error(err); say('emsg', 'Could not save.' + why(err), true); }
      loadEvents();
    } else if (e.target.hasAttribute('data-erm') && confirm('Delete this event?')) {
      try { await wipeEv(id); await deleteDoc(doc(db, 'events', id)); say('emsg', 'Deleted.'); } catch (err) { console.error(err); say('emsg', 'Could not delete.', true); }
      loadEvents();
    }
  };

  // ---- supporters & partners (logo only, shown as a circle on the home page)
  $('ptadd').onclick = async () => {
    const f = $('ptf').files[0];
    if (!f) return say('ptmsg', 'Choose a logo.', true);
    $('ptadd').disabled = true; say('ptmsg', 'Saving…');
    try {
      await addDoc(collection(db, 'partners'), { logo: await shrink(f, 600, true), order: +$('pto').value || 10, createdAt: serverTimestamp() });
      $('ptf').value = ''; say('ptmsg', 'Added.');
    } catch (e) { console.error(e); say('ptmsg', 'Could not save. Check your internet and Firestore rules, then try again.', true); }
    $('ptadd').disabled = false; loadPartners();
  };
  async function loadPartners() {
    let l = [];
    try { l = (await getDocs(collection(db, 'partners'))).docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (a.order ?? 999) - (b.order ?? 999)); }
    catch (e) { console.error(e); say('ptmsg', 'Could not load. Publish the latest firestore.rules and refresh.', true); }
    $('ptlist').innerHTML = l.length ? l.map(x => `<div class="evrow" data-id="${x.id}">${x.logo ? `<img src="${x.logo}" alt="" style="object-fit:contain;background:#fff">` : '<div class="mut">No logo</div>'}<div>
      <div class="row cr"><input class="pto" type="number" value="${x.order ?? 10}" aria-label="Order"></div>
      <input class="ptf" type="file" accept="image/*" aria-label="New logo">
      <div class="btns"><button class="b s" data-ptsave>Save</button><button class="b s d" data-ptrm>Delete</button></div></div></div>`).join('') : '<p class="mut">Nothing added yet.</p>';
  }
  $('ptlist').onclick = async e => {
    const row = e.target.closest('.evrow'); if (!row) return; const id = row.dataset.id;
    try {
      if (e.target.hasAttribute('data-ptsave')) {
        const upd = { order: +row.querySelector('.pto').value || 10 };
        const f = row.querySelector('.ptf').files[0]; if (f) upd.logo = await shrink(f, 600, true);
        await updateDoc(doc(db, 'partners', id), upd); say('ptmsg', 'Saved.'); loadPartners();
      } else if (e.target.hasAttribute('data-ptrm') && confirm('Delete this logo?')) {
        await deleteDoc(doc(db, 'partners', id)); say('ptmsg', 'Deleted.'); loadPartners();
      }
    } catch (err) { console.error(err); say('ptmsg', 'Could not save. Try again.', true); }
  };
  loadEvents(); loadPartners();

  // ---- future plans: image + project PDF (one document: site/future, PDF pieces in site/future/chunks)
  const FP = doc(db, 'site', 'future'), FP_CAP = 'Concept design of our planned HAF Kidzee centre';
  const wipeFp = async () => { const s = await getDocs(collection(db, 'site', 'future', 'chunks')); for (const d of s.docs) await deleteDoc(d.ref); };
  async function loadFp() {
    let d = {};
    try { const s = await getDoc(FP); if (s.exists()) d = s.data(); } catch (e) { console.error(e); say('fpmsg', 'Could not load. Publish the latest firestore.rules and refresh.', true); }
    const shown = d.image || (d.hideImage ? '' : '../kidzee.jpg');
    $('fpprev').innerHTML = shown ? `<img src="${shown}" alt=""><p class="mut">${d.image ? 'Your uploaded image.' : 'Default Kidzee image (nothing uploaded yet).'}</p>` : '<p class="mut">No image is shown on the site right now.</p>';
    $('fpdel').hidden = !shown;
    $('fpc').value = typeof d.caption === 'string' ? d.caption : FP_CAP;
    $('fppinfo').textContent = d.pdfChunks ? `Current PDF: ${d.pdfName} · ${mb(d.pdfSize || 0)}` : 'No PDF added yet, so the button is hidden on the site.';
    $('fppdel').hidden = !d.pdfChunks;
  }
  $('fpup').onclick = async () => {
    const f = $('fpf').files[0]; if (!f) return say('fpmsg', 'Choose an image first.', true);
    $('fpup').disabled = true; say('fpmsg', 'Uploading…');
    try {
      const image = await shrink(f);
      await setDoc(FP, { image, hideImage: false, updatedAt: serverTimestamp() }, { merge: true });
      $('fpf').value = ''; say('fpmsg', 'Done. Image updated on the site.');
    } catch (e) { console.error(e); say('fpmsg', 'Upload failed. Check your internet and Firestore rules, then try again.', true); }
    $('fpup').disabled = false; loadFp();
  };
  $('fpdel').onclick = async () => {
    if (!confirm('Remove the image from the Future Plans section?')) return;
    try { await setDoc(FP, { image: deleteField(), hideImage: true, updatedAt: serverTimestamp() }, { merge: true }); say('fpmsg', 'Image removed.'); }
    catch (e) { console.error(e); say('fpmsg', 'Could not remove. Try again.', true); }
    loadFp();
  };
  $('fpcs').onclick = async () => {
    try { await setDoc(FP, { caption: $('fpc').value.trim(), updatedAt: serverTimestamp() }, { merge: true }); say('fpmsg', 'Caption saved.'); }
    catch (e) { console.error(e); say('fpmsg', 'Could not save the caption.', true); }
    loadFp();
  };
  $('fppup').onclick = async () => {
    const f = $('fppf').files[0];
    if (!f) return say('fppmsg', 'Choose a PDF file.', true);
    if (f.type !== 'application/pdf' && !/\.pdf$/i.test(f.name)) return say('fppmsg', 'Only PDF files are allowed.', true);
    if (f.size > MAXPDF) return say('fppmsg', `This PDF is ${mb(f.size)}. Please compress it below 10 MB (ilovepdf.com / smallpdf.com) and try again.`, true);
    $('fppup').disabled = true; const n = Math.ceil(f.size / CHUNK);
    try {
      await wipeFp();
      for (let i = 0; i < n; i++) {
        say('fppmsg', `Uploading part ${i + 1} of ${n}…`);
        const d = await readB64(f.slice(i * CHUNK, (i + 1) * CHUNK));
        await setDoc(doc(db, 'site', 'future', 'chunks', String(i).padStart(3, '0')), { i, d });
      }
      await setDoc(FP, { pdfName: f.name, pdfSize: f.size, pdfChunks: n, updatedAt: serverTimestamp() }, { merge: true });
      $('fppf').value = ''; say('fppmsg', 'Done. PDF button is now live under the image.');
    } catch (e) {
      console.error(e);
      try { await wipeFp(); await setDoc(FP, { pdfName: deleteField(), pdfSize: deleteField(), pdfChunks: deleteField() }, { merge: true }); } catch (_) {}
      say('fppmsg', 'Upload failed. Check your internet and Firestore rules, then try again.', true);
    }
    $('fppup').disabled = false; loadFp();
  };
  $('fppdel').onclick = async () => {
    if (!confirm('Delete the PDF? The button will disappear from the site.')) return;
    say('fppmsg', 'Deleting…');
    try { await wipeFp(); await setDoc(FP, { pdfName: deleteField(), pdfSize: deleteField(), pdfChunks: deleteField(), updatedAt: serverTimestamp() }, { merge: true }); say('fppmsg', 'PDF deleted.'); }
    catch (e) { console.error(e); say('fppmsg', 'Could not delete. Try again.', true); }
    loadFp();
  };
  loadFp();

  // ---- audit & financial reports (collection "reports", PDF pieces in reports/<id>/chunks)
  $('art').innerHTML = opts(REPORT_TYPES);
  const wipeRep = async id => { const s = await getDocs(collection(db, 'reports', id, 'chunks')); for (const d of s.docs) await deleteDoc(d.ref); };
  $('arup').onclick = async () => {
    const title = $('arh').value.trim(), f = $('arf').files[0];
    if (!title) return say('armsg', 'Enter the heading (e.g. Financial Year 2025-26).', true);
    if (!f) return say('armsg', 'Choose a PDF file.', true);
    if (f.type !== 'application/pdf' && !/\.pdf$/i.test(f.name)) return say('armsg', 'Only PDF files are allowed.', true);
    if (f.size > MAXPDF) return say('armsg', `This PDF is ${mb(f.size)}. Please compress it below 10 MB (ilovepdf.com / smallpdf.com) and try again.`, true);
    $('arup').disabled = true;
    const ref = doc(collection(db, 'reports')), n = Math.ceil(f.size / CHUNK);
    try {
      for (let i = 0; i < n; i++) {
        say('armsg', `Uploading part ${i + 1} of ${n}…`);
        const d = await readB64(f.slice(i * CHUNK, (i + 1) * CHUNK));
        await setDoc(doc(db, 'reports', ref.id, 'chunks', String(i).padStart(3, '0')), { i, d });
      }
      await setDoc(ref, { title, type: $('art').value, fileName: f.name, size: f.size, chunks: n, createdAt: serverTimestamp() });
      $('arh').value = ''; $('arf').value = ''; say('armsg', 'Done. Report added to the site.');
    } catch (e) {
      console.error(e); try { await wipeRep(ref.id); } catch (_) {}
      say('armsg', 'Upload failed. Check your internet and Firestore rules, then try again.', true);
    }
    $('arup').disabled = false; loadReports();
  };
  async function loadReports() {
    let l = [];
    try {
      const s = await getDocs(collection(db, 'reports'));
      l = s.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => String(a.type || 'financial').localeCompare(String(b.type || 'financial')) || String(b.title).localeCompare(String(a.title), undefined, { numeric: true }));
    } catch (e) { console.error(e); say('armsg', 'Could not load. Publish the latest firestore.rules and refresh.', true); }
    $('arlist').innerHTML = l.length ? l.map(p => `<div class="mrow" data-id="${p.id}"><div class="row cr"><select class="rtype" aria-label="Type">${opts(REPORT_TYPES, p.type || 'financial')}</select><input class="rt" value="${esc(p.title)}" aria-label="Heading"><button class="b s" data-rsave>Save</button><button class="b s d" data-rrm>Delete</button></div><small class="mut">${esc(p.fileName)} · ${mb(p.size || 0)}</small></div>`).join('') : '<p class="mut">No reports yet.</p>';
  }
  $('arlist').onclick = async e => {
    const row = e.target.closest('.mrow'); if (!row) return; const id = row.dataset.id;
    if (e.target.hasAttribute('data-rsave')) {
      const title = row.querySelector('.rt').value.trim(); if (!title) return say('armsg', 'Heading cannot be empty.', true);
      try { await updateDoc(doc(db, 'reports', id), { title, type: row.querySelector('.rtype').value }); say('armsg', 'Saved.'); } catch (err) { console.error(err); say('armsg', 'Could not save.', true); }
      loadReports();
    } else if (e.target.hasAttribute('data-rrm') && confirm('Delete this report and its PDF?')) {
      say('armsg', 'Deleting…');
      try { await wipeRep(id); await deleteDoc(doc(db, 'reports', id)); say('armsg', 'Deleted.'); } catch (err) { console.error(err); say('armsg', 'Could not delete.', true); }
      loadReports();
    }
  };
  loadReports();

  // ---- team pages (collection "people": name, description, photo, team, order)
  $('tg').innerHTML = opts(TEAMS); $('tf').innerHTML = opts(TEAMS);
  $('tadd').onclick = async () => {
    const name = $('tn').value.trim(), f = $('tp').files[0];
    if (!name) return say('tmsg', 'Enter the name.', true);
    $('tadd').disabled = true; say('tmsg', 'Saving…');
    try {
      const data = { name, desc: $('td').value.trim(), group: $('tg').value, order: +$('to').value || 10, createdAt: serverTimestamp() };
      if (f) data.photo = await shrink(f, 1000);
      await addDoc(collection(db, 'people'), data);
      $('tn').value = ''; $('td').value = ''; $('tp').value = ''; $('tf').value = data.group; say('tmsg', 'Added.');
    } catch (e) { console.error(e); say('tmsg', 'Could not save. Check your internet and Firestore rules, then try again.', true); }
    $('tadd').disabled = false; loadTeam();
  };
  async function loadTeam() {
    let l = [];
    try { l = (await getDocs(collection(db, 'people'))).docs.map(d => ({ id: d.id, ...d.data() })).filter(x => x.group === $('tf').value).sort(byOrder); }
    catch (e) { console.error(e); say('tmsg', 'Could not load. Publish the latest firestore.rules and refresh.', true); }
    $('seedm').hidden = !($('tf').value === 'management' && !l.length);
    $('tlist').innerHTML = l.length ? l.map(x => `<div class="evrow" data-id="${x.id}">${x.photo ? `<img src="${x.photo}" alt="">` : '<div class="mut">No photo</div>'}<div>
      <input class="tn" value="${esc(x.name)}" aria-label="Name"><textarea class="td" rows="2" maxlength="600" aria-label="Description">${esc(x.desc)}</textarea>
      <div class="row cr"><select class="tgs" aria-label="Team">${opts(TEAMS, x.group)}</select><input class="to" type="number" value="${x.order ?? 10}" aria-label="Order"></div>
      <input class="tp" type="file" accept="image/*" aria-label="New photo">
      <div class="btns"><button class="b s" data-tsave>Save</button>${x.photo ? '<button class="b s" data-tph>Remove photo</button>' : ''}<button class="b s d" data-trm>Delete</button></div></div></div>`).join('') : '<p class="mut">Nobody added to this team yet.</p>';
  }
  $('tf').onchange = loadTeam;
  $('seedm').onclick = async () => {
    $('seedm').disabled = true;
    for (const [name, desc, order] of [['Aqib Rashid', 'President', 1], ['Mohammed Asif', 'Secretary', 2], ['Md Safee Khan', 'Treasurer', 3]]) await addDoc(collection(db, 'people'), { name, desc, group: 'management', order, createdAt: serverTimestamp() });
    $('seedm').disabled = false; say('tmsg', 'Imported.'); loadTeam();
  };
  $('tlist').onclick = async e => {
    const row = e.target.closest('.evrow'); if (!row) return; const id = row.dataset.id;
    try {
      if (e.target.hasAttribute('data-tsave')) {
        const name = row.querySelector('.tn').value.trim(); if (!name) return say('tmsg', 'Name cannot be empty.', true);
        const upd = { name, desc: row.querySelector('.td').value.trim(), group: row.querySelector('.tgs').value, order: +row.querySelector('.to').value || 10 };
        const f = row.querySelector('.tp').files[0]; if (f) upd.photo = await shrink(f, 1000);
        await updateDoc(doc(db, 'people', id), upd); say('tmsg', 'Saved.'); loadTeam();
      } else if (e.target.hasAttribute('data-tph') && confirm('Remove this photo?')) {
        await updateDoc(doc(db, 'people', id), { photo: deleteField() }); say('tmsg', 'Photo removed.'); loadTeam();
      } else if (e.target.hasAttribute('data-trm') && confirm('Delete this person?')) {
        await deleteDoc(doc(db, 'people', id)); say('tmsg', 'Deleted.'); loadTeam();
      }
    } catch (err) { console.error(err); say('tmsg', 'Could not save. Try again.', true); }
  };
  loadTeam();

  // ---- Our Work page texts (collection "work", one document per page)
  $('wsel').innerHTML = WORK.map(([s, l]) => `<option value="${s}">${esc(l)}</option>`).join('');
  async function loadWork() {
    const W = WORK.find(x => x[0] === $('wsel').value); let d = '';
    try { const r = await getDoc(doc(db, 'work', W[0])); if (r.exists()) d = r.data().desc || ''; } catch (e) { console.error(e); say('wmsg', 'Could not load. Publish the latest firestore.rules and refresh.', true); }
    $('wd').value = d || W[2];
  }
  $('wsel').onchange = () => { say('wmsg', ''); loadWork(); };
  $('wsave').onclick = async () => {
    const desc = $('wd').value.trim(); if (!desc) return say('wmsg', 'Write the description.', true);
    try { await setDoc(doc(db, 'work', $('wsel').value), { desc }); say('wmsg', 'Saved.'); } catch (e) { console.error(e); say('wmsg', 'Could not save.', true); }
  };
  $('wreset').onclick = async () => {
    if (!confirm('Reset this page to the default text?')) return;
    try { await deleteDoc(doc(db, 'work', $('wsel').value)); say('wmsg', 'Reset.'); } catch (e) { console.error(e); say('wmsg', 'Could not reset.', true); }
    loadWork();
  };
  $('wsel').addEventListener('change', loadWorkPhotos);
  loadWork();

  // ---- photos for each Our Work page (collection "workphotos", tagged by page slug)
  $('wpup').onclick = async () => {
    const files = [...$('wpf').files];
    if (!files.length) return say('wpmsg', 'Choose at least one photo.', true);
    $('wpup').disabled = true; let ok = 0;
    for (const [i, f] of files.entries()) {
      say('wpmsg', `Uploading ${i + 1} of ${files.length}…`);
      try { await addDoc(collection(db, 'workphotos'), { data: await shrink(f), work: $('wsel').value, createdAt: serverTimestamp() }); ok++; }
      catch (e) { console.error(e); say('wpmsg', `Could not upload "${f.name}": ${e.message}`, true); }
    }
    $('wpup').disabled = false; $('wpf').value = '';
    if (ok === files.length) say('wpmsg', `Done. ${ok} photo(s) uploaded.`);
    loadWorkPhotos();
  };
  async function loadWorkPhotos() {
    let l = [];
    try { l = (await getDocs(collection(db, 'workphotos'))).docs.map(d => ({ id: d.id, ...d.data() })).filter(x => x.work === $('wsel').value).sort((a, b) => (b.createdAt?.seconds ?? 9e9) - (a.createdAt?.seconds ?? 9e9)); }
    catch (e) { console.error(e); say('wpmsg', 'Could not load. Publish the latest firestore.rules and refresh.', true); }
    $('wplist').innerHTML = l.length ? l.map(p => `<div class="ph"><img src="${p.data}" alt=""><div>&nbsp;<button class="b d" data-wpdel="${p.id}">Delete</button></div></div>`).join('') : '<p class="mut">No photos on this page yet.</p>';
  }
  $('wplist').onclick = async e => {
    const id = e.target.dataset.wpdel; if (!id || !confirm('Delete this photo from the site?')) return;
    await deleteDoc(doc(db, 'workphotos', id)); loadWorkPhotos();
  };
  loadWorkPhotos();

  // ---- Legal & Compliance details (site/legal)
  const LG = doc(db, 'site', 'legal');
  $('lgf').innerHTML = LEGAL.map(([k, l]) => `<label>${esc(l)}<input data-k="${k}" maxlength="80"></label>`).join('');
  async function loadLegal() {
    let m = {};
    try { const s = await getDoc(LG); if (s.exists()) m = s.data().legal || {}; } catch (e) { console.error(e); say('lgmsg', 'Could not load. Publish the latest firestore.rules and refresh.', true); }
    LEGAL.forEach(([k, , d]) => { document.querySelector(`#lgf input[data-k="${k}"]`).value = m[k] || d; });
  }
  $('lgsave').onclick = async () => {
    const legal = {}; document.querySelectorAll('#lgf input').forEach(i => { legal[i.dataset.k] = i.value.trim(); });
    try { await setDoc(LG, { legal, updatedAt: serverTimestamp() }, { merge: true }); say('lgmsg', 'Saved.'); } catch (e) { console.error(e); say('lgmsg', 'Could not save.', true); }
  };
  loadLegal();
}
