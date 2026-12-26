import { $, esc, qs, mountChrome, reveal, openPhotos, openOne, getFs, list, openPdf, safeUrl, moreBtn, byOrder, newest } from './common.js';
import { TEAMS, GAL, WORK, EVS, LEGAL, AWARDS } from './site-data.js';
mountChrome(false);

const setHead = (title, sub, crumb) => {
  $('ph').textContent = title; $('pp').textContent = sub || '';
  document.title = title + ' – Hindustan Azhari Foundation';
  $('cr').innerHTML = '<a href="index.html">Home</a> / ' + esc(crumb);
};
const pills = (items, href, active) => `<nav class="pills" aria-label="Pages">${items.map(([s, l]) => `<a class="pill${s === active ? ' on' : ''}" href="${href(s)}">${esc(l)}</a>`).join('')}</nav>`;
const paras = t => String(t || '').split(/\r?\n+/).filter(Boolean).map(x => `<p>${esc(x)}</p>`).join('');
// fetch only the documents we need (saves a lot of data on photo pages)
const listBy = (fs, col, field, val) => fs.getDocs(fs.query(fs.collection(fs.db, col), fs.where(field, '==', val))).then(s => s.docs.map(d => ({ id: d.id, ...d.data() }))).catch(e => { console.error(e); return []; });
const byTitle = (a, b) => String(b.title).localeCompare(String(a.title), undefined, { numeric: true });

// ---- photo grid with lightbox (first 15 + View more)
function photoGrid(photos, limit) {
  const g = $('gal'); let all = false;
  const arr = photos.map(p => ({ src: p.data, alt: p.caption || 'Gallery photo', cap: p.caption || '' }));
  const draw = () => {
    const shown = all ? arr : arr.slice(0, limit);
    g.innerHTML = shown.map((p, i) => `<button class="${i % 7 === 0 ? 'w t' : i % 7 === 3 ? 'w' : ''}" data-i="${i}" aria-label="Open photo ${i + 1}"><img src="${p.src}" alt="${esc(p.alt)}" loading="lazy"></button>`).join('');
    moreBtn('more-gal', all ? 0 : arr.length - shown.length); reveal();
  };
  g.onclick = e => { const b = e.target.closest('button'); if (b) openPhotos(arr, +b.dataset.i); };
  $('more-gal').onclick = e => { if (e.target.closest('button')) { all = true; draw(); } };
  draw();
}

// ---- About: team pages
const DEFAULT_MGMT = [{ name: 'Aqib Rashid', desc: 'President' }, { name: 'Mohammed Asif', desc: 'Secretary' }, { name: 'Md Safee Khan', desc: 'Treasurer' }];
const ini = n => String(n).split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('');
async function team() {
  const T = TEAMS.find(x => x[0] === qs('t')) || TEAMS[0];
  setHead(T[1], T[2], 'Administration');
  const fs = await getFs();
  let l = fs ? (await list(fs, 'people')).filter(x => x.group === T[0]).sort(byOrder) : [];
  if (!l.length && T[0] === 'management') l = DEFAULT_MGMT;
  $('pc').innerHTML = pills(TEAMS, s => `team.html?t=${s}`, T[0]) + (l.length
    ? `<div class="tgrid" id="tg">${l.map((x, i) => `<article class="tc">${x.photo ? `<img class="tph" src="${x.photo}" alt="${esc(x.name)}" data-i="${i}" loading="lazy">` : `<div class="tph ini" aria-hidden="true">${esc(ini(x.name))}</div>`}<div class="tb"><h3>${esc(x.name)}</h3>${x.desc ? `<p>${esc(x.desc)}</p>` : ''}</div></article>`).join('')}</div>`
    : '<p class="empty">Details coming soon.</p>');
  const tg = $('tg');
  if (tg) tg.onclick = e => { const im = e.target.closest('img[data-i]'); if (im) openOne(im.src, l[+im.dataset.i].name); };
  reveal();
}


// ---- About HAF: Our Story
const STORY = [
  ['h', 'A Dream Born from Struggle. A Mission Built for Generations.'],
  ['p', 'Every great change begins with a dream, and sometimes the strongest dreams are born from the struggles we experience ourselves.'],
  ['p', 'The story of Hindustan Azhari Foundation began in 2015, when a small group of friends came together with a simple belief: humanity is not just something we talk about; it is something we must practise. Contributing from their own pockets, they began distributing food to poor and needy people on the streets and to the families of patients waiting outside hospitals. There was no organisation, no recognition and no institutional support — only a sincere desire to help.'],
  ['q', 'But behind these acts of kindness, a much bigger dream was taking shape.'],
  ['p', 'Coming from financially modest families and having received our own education in government schools, we understand the importance of quality education. We know how a strong educational foundation can shape a child’s confidence, thinking ability and future opportunities. We also understand that talent and dreams are not limited by financial circumstances, yet opportunities often are.'],
  ['p', 'We look at countries like Japan and China, where early childhood learning, discipline, curiosity, practical understanding and strong educational foundations receive considerable importance. This inspires us to dream of a future where children from underprivileged families can also receive a strong educational beginning.'],
  ['p', 'Our greatest dream is to establish a Free Preschool and Early Learning School where children from economically weaker families can experience the quality of early education that is often accessible to children from financially privileged families.'],
  ['p', 'We want every child to develop curiosity, logical thinking, creativity, confidence and a love for learning from an early age. We believe that when a child’s foundation is strong, the doors to future possibilities become wider.'],
  ['p', 'This vision became one of the driving forces behind the establishment of Hindustan Azhari Foundation. With the vision of President Aqib Rashid and the collective determination of its members, the years of effort finally took an official shape. On 13 August 2026, Hindustan Azhari Foundation was officially registered. On 15 August 2026, we organised our first official programme under the Foundation’s name — a Drawing Competition for children.'],
  ['fig'],
  ['p', 'Today, our mission goes beyond immediate social assistance. We aspire to build an educational institution where financial limitations will never decide how well a child can learn, grow or dream.'],
  ['p', 'We know this dream will not be fulfilled overnight. It will require years of hard work, resources, dedication and the support of people who believe in equal opportunities for every child. But we are determined to keep moving forward, step by step, until this dream becomes reality.'],
  ['p', 'One day, we hope to build a school where children from poor families receive quality education completely free of cost, develop the confidence to compete with the world and grow into the doctors, engineers, scientists, innovators and leaders of tomorrow.'],
  ['q', 'Because we do not believe a child’s future should be determined by the financial condition of their family.'],
  ['p', 'We were inspired by the struggles we experienced. We were united by the responsibility to serve humanity. And we established Hindustan Azhari Foundation with one dream — to give every child a stronger beginning and a brighter future.']
];
function story() {
  setHead('Our Story', '', 'Our Story');
  const body = STORY.map(([t, x]) => t === 'h' ? '' : t === 'q' ? `<blockquote>${esc(x)}</blockquote>`
    : t === 'fig' ? '<figure class="sfig"><img class="zoomable" id="simg" src="story.jpg" alt="Foundation Day, 15 August 2026 – our first programme, a Drawing Competition for children" loading="lazy"><figcaption>15 August 2026 – our first official programme: a Drawing Competition for children</figcaption></figure>'
    : `<p>${esc(x)}</p>`).join('');
  $('pc').innerHTML = `<div class="story"><p class="lead">${esc(STORY[0][1])}</p>${body}<p class="goal sign">HINDUSTAN AZHARI FOUNDATION<br>HOPE FOR PEOPLE<br><small>Humanity Service Our Ultimate Goal.</small></p><p><a class="btn" href="index.html#csr">Partner with us</a> <a class="btn o" style="color:var(--navy)" href="index.html#contact">Get in touch</a></p></div>`;
  $('simg').onclick = e => openOne(e.target.src, e.target.alt);
  reveal();
}

// ---- Our Work pages
async function work() {
  const W = WORK.find(x => x[0] === qs('w')) || WORK[0];
  setHead(W[1], '', 'Our Work');
  const fs = await getFs(); let desc = W[2], photos = [];
  if (fs) {
    try { const s = await fs.getDoc(fs.doc(fs.db, 'work', W[0])); if (s.exists() && s.data().desc) desc = s.data().desc; } catch (e) { console.error(e); }
    photos = (await listBy(fs, 'workphotos', 'work', W[0])).sort(newest);
  }
  const WS = { 'education-initiatives': ['📚', '#e8780f', '#14307a'], 'healthcare-services': ['🩺', '#e62117', '#0e5a73'], 'food-distribution': ['🍱', '#f59a1b', '#1c6b2c'], 'social-welfare': ['🤝', '#c13584', '#14307a'], 'art-creativity': ['🎨', '#c13584', '#e8780f'], 'vocational-training': ['🛠️', '#1c8a30', '#0e5a73'], 'sports-games': ['⚽', '#1877f2', '#1c6b2c'] };
  const [ico, c1, c2] = WS[W[0]] || ['✨', '#e8780f', '#1c6b2c'];
  const num = String(WORK.indexOf(W) + 1).padStart(2, '0');
  $('pc').innerHTML = pills(WORK, s => `work.html?w=${s}`, W[0])
    + (photos.length ? `<div class="gal wgal" id="gal"></div><div class="more" id="more-gal"></div>` : '')
    + `<div class="wcard" style="--c1:${c1};--c2:${c2}"><span class="wtag">// Our Work · ${num}</span><div class="wbadge" aria-hidden="true">${ico}</div><h2>What we do</h2><div class="wbar"></div>${paras(desc)}</div>`
    + `<p style="margin-top:26px"><a class="btn" href="index.html#csr">Partner with us</a> <a class="btn o" style="color:var(--navy)" href="index.html#contact">Get in touch</a></p>`;
  if (photos.length) photoGrid(photos, 8);
  reveal();
}

// ---- Events (upcoming / ongoing / completed)
const EMPTY = { upcoming: 'Upcoming programmes will be announced here soon. Stay tuned!', ongoing: 'There are no ongoing programmes right now.', completed: 'Completed programmes will appear here.' };
async function events() {
  const E = EVS.find(x => x[0] === qs('s')) || EVS[0];
  setHead(E[1], E[2], 'Events');
  const fs = await getFs();
  const l = fs ? (await list(fs, 'events')).filter(x => (x.status || 'upcoming') === E[0]).sort(newest) : [];
  $('pc').innerHTML = pills(EVS, s => `events.html?s=${s}`, E[0]) + (l.length
    ? `<div class="evs" id="evs">${l.map((x, i) => `<article class="ev">${x.poster ? `<img src="${x.poster}" alt="${esc(x.title)} poster" data-i="${i}" loading="lazy">` : ''}<div class="evb"><h3>${esc(x.title)}</h3>${x.desc ? `<p>${esc(x.desc)}</p>` : ''}${x.chunks > 0 ? `<button class="btn" type="button" data-pdf="${esc(x.id)}">View PDF →</button>` : ''}${safeUrl(x.youtube) ? `<a class="btn yt" href="${esc(safeUrl(x.youtube))}" target="_blank" rel="noopener">Watch on YouTube</a>` : ''}</div></article>`).join('')}</div>`
    : `<p class="empty">${EMPTY[E[0]]}</p>`)
    + '<p style="margin-top:26px"><a class="btn yt" href="https://youtube.com/@hindustanazharifoundation?si=QUjRB6jg6p4l9Pss" target="_blank" rel="noopener">Visit our YouTube channel</a></p>';
  const g = $('evs');
  if (g) g.onclick = e => { const pb = e.target.closest('[data-pdf]'); if (pb) return openPdf('events', pb.dataset.pdf); const im = e.target.closest('img[data-i]'); if (im) openOne(im.src, l[+im.dataset.i].title); };
  reveal();
}

// ---- Gallery (one page per programme)
async function gallery() {
  const C = GAL.find(x => x[0] === qs('c')) || GAL[0];
  setHead(C[1], 'Moments from our ' + C[1].toLowerCase() + ' programmes. Tap any photo to enlarge.', 'Gallery');
  const fs = await getFs();
  const l = fs ? (await listBy(fs, 'gallery', 'cat', C[0])).sort(newest) : [];
  $('pc').innerHTML = pills(GAL, s => `gallery.html?c=${s}`, C[0]) + (l.length ? '<div class="gal" id="gal"></div><div class="more" id="more-gal"></div>' : '<p class="empty">Photos coming soon.</p>')
    + '<p style="margin-top:26px"><a class="btn ig" href="https://www.instagram.com/hindustanazharifoundation" target="_blank" rel="noopener">See more on Instagram</a> <a class="btn fb" href="https://www.facebook.com/share/1JaBMzHNDM/" target="_blank" rel="noopener">Follow on Facebook</a></p>';
  if (l.length) photoGrid(l, 15);
  reveal();
}

// ---- Awards & Recognition (photos with a caption)
async function awards() {
  setHead('Awards & Recognition', 'Honours and recognition received by Hindustan Azhari Foundation. Tap any photo to enlarge.', 'Gallery');
  const fs = await getFs();
  const l = fs ? (await listBy(fs, 'gallery', 'cat', AWARDS)).sort(newest) : [];
  $('pc').innerHTML = l.length ? '<div class="awg" id="awg"></div><div class="more" id="more-aw"></div>' : '<p class="empty">Awards and recognition will be shown here soon.</p>';
  if (!l.length) return;
  const arr = l.map(p => ({ src: p.data, alt: p.caption || 'Award', cap: p.caption || '' })); let all = false;
  const draw = () => {
    const shown = all ? arr : arr.slice(0, 12);
    $('awg').innerHTML = shown.map((p, i) => `<button class="aw" type="button" data-i="${i}"><img src="${p.src}" alt="${esc(p.alt)}" loading="lazy">${p.cap ? `<span class="awc">${esc(p.cap)}</span>` : ''}</button>`).join('');
    moreBtn('more-aw', all ? 0 : arr.length - shown.length);
  };
  $('awg').onclick = e => { const b = e.target.closest('.aw'); if (b) openPhotos(arr, +b.dataset.i); };
  $('more-aw').onclick = e => { if (e.target.closest('button')) { all = true; draw(); } };
  draw();
}

// ---- Supporters & Partners
async function partners() {
  setHead('Our Supporters & Partners', 'Thank you to everyone who stands with us in serving humanity.', 'Supporters & Partners');
  const fs = await getFs();
  const l = fs ? (await list(fs, 'partners')).sort(byOrder) : [];
  const nm = x => x.name || x.company || 'Partner';
  $('pc').innerHTML = (l.length ? `<div class="plg" id="plg">${l.map((x, i) => `<button class="plg-i" type="button" data-i="${i}" aria-label="${esc(nm(x))}">${x.logo ? `<img src="${x.logo}" alt="${esc(nm(x))}" loading="lazy">` : `<span>${esc(ini(nm(x)))}</span><em>${esc(nm(x))}</em>`}</button>`).join('')}</div>` : '<p class="empty">Our supporters and partners will be listed here soon.</p>')
    + '<p style="margin-top:30px"><a class="btn" href="index.html#csr">Become a partner</a> <a class="btn vm" href="index.html#valued">← Back to home</a></p>';
  const g = $('plg');
  if (g) g.onclick = e => { const b = e.target.closest('button[data-i]'); const x = b && l[+b.dataset.i]; if (x && x.logo) openOne(x.logo, x.name || x.company || ''); };
  reveal();
}

// ---- Legal & Compliance
function reportBlock(items, gid, mid) {
  const g = $(gid); let all = false;
  const draw = () => {
    if (!items.length) { g.innerHTML = '<p class="empty">Reports will be published here soon.</p>'; moreBtn(mid, 0); return; }
    const shown = all ? items : items.slice(0, 2);
    g.innerHTML = shown.map(p => `<button class="pj" data-id="${esc(p.id)}"><span class="pdf">PDF</span><span class="pt">${esc(p.title)}</span><span class="go">View report →</span></button>`).join('');
    moreBtn(mid, all ? 0 : items.length - shown.length); reveal();
  };
  g.onclick = e => { const b = e.target.closest('.pj'); if (b) openPdf('reports', b.dataset.id); };
  $(mid).onclick = e => { if (e.target.closest('button')) { all = true; draw(); } };
  draw();
}
async function legal() {
  setHead('Legal & Compliance', 'Our registrations and financial reports, shared openly.', 'Legal & Compliance');
  const fs = await getFs(); let saved = {}, reps = [];
  if (fs) {
    try { const s = await fs.getDoc(fs.doc(fs.db, 'site', 'legal')); if (s.exists()) saved = s.data().legal || {}; } catch (e) { console.error(e); }
    reps = (await list(fs, 'reports')).sort(byTitle);
  }
  const val = ([k, , d]) => String(saved[k] || '').trim() || d;
  const L = Object.fromEntries(LEGAL.map(x => [x[0], x]));
  const card = k => { const v = val(L[k]); return `<div class="dc"><b>${esc(L[k][1])}</b>${v ? `<span>${esc(v)}</span>` : '<span class="na">Details will be updated soon</span>'}</div>`; };
  const policy = (title, text) => `<div class="fpc"><h3>${esc(title)}</h3><p style="white-space:pre-line">${esc(text)}</p></div>`;
  $('pc').innerHTML = `
<h2 class="lh"><span>01</span>Organisation Registration</h2>
<div class="dgrid">${card('trust')}${card('pan')}</div>
<h2 class="lh"><span>02</span>Government Registrations</h2>
<div class="dgrid">${['darpan', 'r12a', 'r80g', 'csr', 'fcra'].map(card).join('')}</div>
<h2 class="lh"><span>03</span>Financial Compliance</h2>
<h3 class="lsub">Annual Audit Reports</h3>
<div class="projs" id="aud"></div><div class="more" id="more-aud"></div>
<h3 class="lsub">Annual Financial Reports</h3>
<p class="gold">This report is not just paper. It is the trust of those who believed in us.</p>
<p class="gold">Every donation accounted for. Every expense answered. That is why we are transparent.</p>
<div class="projs" id="fin"></div><div class="more" id="more-fin"></div>
<h2 class="lh"><span>04</span>Donation &amp; Fund Utilisation Policy</h2>
<p>Hindustan Azhari Foundation is committed to ensuring the transparent, accountable and lawful receipt, management and utilisation of all donations and financial contributions.</p>
<div class="plist">
${policy('1. Acceptance of Donations', "All donations shall be received through authorised channels and duly recorded in the Foundation's financial records. Appropriate receipts shall be issued in accordance with applicable procedures.")}
${policy('2. Purpose of Utilisation', "All funds shall be utilised exclusively towards the Foundation's charitable objectives and approved programmes, in accordance with applicable laws and regulations.")}
${policy('3. Restricted Donations', "Contributions designated for specific projects or purposes shall be utilised in accordance with the donor's stated conditions and applicable requirements.")}
${policy('4. Financial Accountability', 'The Foundation shall maintain accurate records of all donations, income, expenditure and financial transactions.')}
${policy('5. Transparency and Disclosure', 'Relevant financial statements, audit reports and fund utilisation information shall be maintained and disclosed as required by applicable laws.')}
${policy('6. Compliance', 'All financial activities shall be conducted in accordance with applicable statutory, regulatory and governance requirements.')}
</div>
<p>The Foundation undertakes to uphold the highest standards of integrity, financial responsibility and public trust in the management of donated funds.</p>
<p class="goal">Hindustan Azhari Foundation — Hope for People</p>
<h3 class="lsub">Bank Details</h3>
<div class="dgrid">${[['Account Name', 'Hindustan Azhari Foundation'], ['Account Number', '50200127896917'], ['IFSC Code', 'HDFC0007420'], ['Bank / Branch', 'HDFC Bank, Kadamtala']].map(([a, b]) => `<div class="dc"><b>${esc(a)}</b><span>${esc(b)}</span></div>`).join('')}</div>
<h2 class="lh"><span>05</span>Donation Refund &amp; Cancellation Policy</h2>
<p>Hindustan Azhari Foundation accepts voluntary donations to support its charitable, educational, healthcare and social welfare initiatives.</p>
<div class="plist">
${policy('1. General Policy', 'All donations are voluntary and generally non-refundable once successfully received.')}
${policy('2. Duplicate Payments', 'Verified duplicate transactions may be considered for a refund.')}
${policy('3. Incorrect Transactions', 'Refund requests arising from genuine payment errors or unauthorised transactions will be reviewed and verified.')}
${policy('4. Refund Requests', 'Donors should submit refund requests within 7 days of the transaction, along with relevant payment details and proof.')}
${policy('5. Refund Processing', 'Approved refunds will ordinarily be processed through the original payment method, subject to verification and applicable banking procedures.')}
${policy('6. Final Decision', 'Every refund request shall be reviewed by the Foundation in accordance with applicable laws and internal financial policies.')}
</div>
<p><b>Transparency Commitment:</b> Hindustan Azhari Foundation is committed to responsible financial management, transparency and the proper utilisation of donated funds.</p>`;
  reportBlock(reps.filter(r => r.type === 'audit'), 'aud', 'more-aud');
  reportBlock(reps.filter(r => r.type !== 'audit'), 'fin', 'more-fin');
  reveal();
}

({ team, story, work, events, gallery, awards, partners, legal })[document.body.dataset.page]();
