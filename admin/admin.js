/* =====================================================================
   OMR Association – Administration des contenus (v8)
   Modifie content/site.json, régénère le HTML et publie sur GitHub.
   ===================================================================== */
'use strict';
const GEN = window.OMRGenerator;
const LS_CFG = 'omr-admin-config', LS_DRAFT = 'omr-admin-draft';
let S = null, cfg = {}, baseSha = null, dirty = false, current = 'dashboard';
const pending = new Map(); // chemin -> { b64, dataUrl, size }

/* ---------- Images d'illustration par défaut (libres de droits) ---------- */
const PX = i => `https://images.pexels.com/photos/${i}/pexels-photo-${i}.jpeg?auto=compress&cs=tinysrgb&w=1800`;
const DEF = {
  hero: PX(14552791), edr: 'https://cdn.pixabay.com/photo/2020/09/09/02/27/kids-5556307_1280.jpg', jeunes: PX(34085839), jeunes2: PX(33879951),
  seniors: PX(20192745), seniors2: PX(20192761), training: PX(19082794), ball: 'https://images.unsplash.com/photo-1698746019802-ec43b1b0db29?fm=jpg&q=70&w=1800', match: PX(35102701)
};

/* ---------- Utilitaires ---------- */
const $ = (s, el = document) => el.querySelector(s);
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'html') el.innerHTML = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat()) if (k != null && k !== false) el.append(k.nodeType ? k : document.createTextNode(k));
  return el;
}
const getP = (o, p) => p.split('.').reduce((a, k) => a == null ? a : a[k], o);
function setP(o, p, v) { const ks = p.split('.'); const last = ks.pop(); const t = ks.reduce((a, k) => (a[k] == null ? (a[k] = {}) : a[k]), o); t[last] = v; }
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function toast(msg, kind) { const t = h('div', { class: 'toast ' + (kind || '') }, msg); $('#toasts').append(t); setTimeout(() => t.remove(), kind === 'err' ? 9000 : 5000); }
const fmtSize = n => n > 1048576 ? (n / 1048576).toFixed(1) + ' Mo' : Math.round(n / 1024) + ' Ko';
const isRemote = p => /^https?:/.test(p || '');
const siteBase = () => new URL('../', location.href).href;

/* ---------- Stockage local des fichiers en attente (IndexedDB) ---------- */
const idb = (() => {
  let dbp;
  const db = () => dbp || (dbp = new Promise((res, rej) => { const r = indexedDB.open('omr-admin', 1); r.onupgradeneeded = () => r.result.createObjectStore('pending'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }));
  const tx = async (mode, fn) => { const d = await db(); return new Promise((res, rej) => { const t = d.transaction('pending', mode); const st = t.objectStore('pending'); const out = fn(st); t.oncomplete = () => res(out && out.result); t.onerror = () => rej(t.error); }); };
  return {
    put: (k, v) => tx('readwrite', s => s.put(v, k)).catch(() => {}),
    clear: () => tx('readwrite', s => s.clear()).catch(() => {}),
    all: async () => { try { const d = await db(); return await new Promise(res => { const out = []; const c = d.transaction('pending').objectStore('pending').openCursor(); c.onsuccess = () => { const cur = c.result; if (cur) { out.push([cur.key, cur.value]); cur.continue(); } else res(out); }; c.onerror = () => res([]); }); } catch (e) { return []; } }
  };
})();

/* ---------- Configuration GitHub ---------- */
function loadCfg() {
  try { cfg = JSON.parse(localStorage.getItem(LS_CFG)) || {}; } catch (e) { cfg = {}; }
  cfg.branch = cfg.branch || 'main';
  const host = location.hostname;
  if (/\.github\.io$/i.test(host) && (!cfg.owner || !cfg.repo)) {
    cfg.owner = cfg.owner || host.split('.')[0];
    const seg = location.pathname.split('/').filter(Boolean)[0];
    cfg.repo = cfg.repo || (seg && seg !== 'admin' ? seg : `${cfg.owner}.github.io`);
  }
}
const saveCfg = () => localStorage.setItem(LS_CFG, JSON.stringify(cfg));
const repoPath = () => `/repos/${cfg.owner}/${cfg.repo}`;
const liveUrl = () => (location.protocol === 'https:' && !/^(localhost|127\.)/.test(location.hostname)) ? siteBase() : (cfg.repo && cfg.repo.toLowerCase() === `${(cfg.owner || '').toLowerCase()}.github.io` ? `https://${cfg.owner}.github.io/` : `https://${cfg.owner}.github.io/${cfg.repo}/`);

async function gh(path, opt = {}) {
  let r;
  try {
    r = await fetch('https://api.github.com' + path, {
      method: opt.method || 'GET', body: opt.body ? JSON.stringify(opt.body) : undefined, cache: 'no-store',
      headers: Object.assign({ Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + cfg.token, 'X-GitHub-Api-Version': '2022-11-28' }, opt.body ? { 'Content-Type': 'application/json' } : {}, opt.headers || {})
    });
  } catch (e) { throw new Error('Connexion à GitHub impossible. Vérifiez votre connexion Internet.'); }
  if (!r.ok) {
    let m = ''; try { m = (await r.json()).message; } catch (e) {}
    const msg = { 401: 'Clé d’accès invalide ou expirée. Créez une nouvelle clé (rubrique Connexion GitHub).', 403: 'Droits insuffisants : la clé doit avoir la permission « Contents : Read and write » sur le dépôt.', 404: 'Dépôt introuvable, ou clé sans accès à ce dépôt. Vérifiez le propriétaire, le nom du dépôt et la branche.', 409: 'Conflit avec une autre publication en cours. Réessayez dans quelques secondes.', 422: 'GitHub a refusé la demande (' + m + ').' }[r.status];
    throw new Error(msg || `Erreur GitHub ${r.status} : ${m}`);
  }
  return opt.raw ? r.text() : r.json();
}
async function gitSha(bytes) {
  const head = new TextEncoder().encode(`blob ${bytes.length}\0`);
  const all = new Uint8Array(head.length + bytes.length); all.set(head); all.set(bytes, head.length);
  const d = await crypto.subtle.digest('SHA-1', all);
  return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, '0')).join('');
}
const b64bytes = b64 => Uint8Array.from(atob(b64), c => c.charCodeAt(0));

/* ---------- Brouillon ---------- */
let saveT;
function markDirty() {
  dirty = true; updateStatus();
  clearTimeout(saveT);
  saveT = setTimeout(() => { try { localStorage.setItem(LS_DRAFT, JSON.stringify({ S, baseSha, at: Date.now() })); } catch (e) { toast('Brouillon trop volumineux pour être sauvegardé localement : publiez rapidement.', 'err'); } }, 500);
}
function updateStatus() {
  const st = $('#status');
  st.className = 'status ' + (dirty ? 'dirty' : 'ok');
  st.textContent = dirty ? `● Modifications non publiées${pending.size ? ` (${pending.size} fichier${pending.size > 1 ? 's' : ''})` : ''}` : '✓ À jour';
}
window.addEventListener('beforeunload', e => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });

/* ---------- Traitement des images et PDF ---------- */
function loadImg(file) { return new Promise((res, rej) => { const u = URL.createObjectURL(file); const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Image illisible')); i.src = u; }); }
async function processImage(file, o) {
  const img = await loadImg(file);
  const max = o.max || 1920;
  const sc = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement('canvas'); c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc);
  const png = o.png && /png|svg|gif|webp/.test(file.type);
  const ctx = c.getContext('2d');
  if (!png) { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); }
  ctx.drawImage(img, 0, 0, c.width, c.height);
  const dataUrl = c.toDataURL(png ? 'image/png' : 'image/jpeg', 0.82);
  const b64 = dataUrl.split(',')[1];
  return { dataUrl, b64, size: Math.round(b64.length * 0.75), w: c.width, h: c.height, ext: png ? 'png' : 'jpg', ow: img.width, oh: img.height };
}
function readB64(file) { return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(file); }); }
function adminSrc(p) { if (!p) return ''; if (pending.has(p)) return pending.get(p).dataUrl; return isRemote(p) ? p : '../' + p; }

/* ---------- Moteur de formulaires ---------- */
const F = {
  text: (k, l, o) => Object.assign({ t: 'text', k, l }, o), area: (k, l, o) => Object.assign({ t: 'textarea', k, l }, o),
  num: (k, l, o) => Object.assign({ t: 'number', k, l }, o), date: (k, l, o) => Object.assign({ t: 'date', k, l }, o),
  time: (k, l, o) => Object.assign({ t: 'time', k, l }, o), email: (k, l, o) => Object.assign({ t: 'email', k, l }, o),
  url: (k, l, o) => Object.assign({ t: 'url', k, l }, o), sel: (k, l, options, o) => Object.assign({ t: 'select', k, l, options }, o),
  img: (k, l, o) => Object.assign({ t: 'image', k, l }, o), pdf: (k, l, o) => Object.assign({ t: 'pdf', k, l }, o),
  strs: (k, l, o) => Object.assign({ t: 'strings', k, l }, o), list: (k, l, fields, o) => Object.assign({ t: 'list', k, l, fields }, o),
  title: (l, o) => Object.assign({ t: 'title', l }, o)
};
const MD = 'Mise en forme : ligne vide = nouveau paragraphe · « - » en début de ligne = liste à puces · **texte** = gras · [texte](lien) = lien.';

function renderFields(parent, obj, fields, onAny) { for (const f of fields) parent.append(renderField(obj, f, onAny)); }
function changed(onAny) { markDirty(); if (onAny) onAny(); }

function renderField(obj, f, onAny) {
  if (f.t === 'title') return h('h2', { class: 'sect' }, f.l, f.help ? h('small', { class: 'help', html: f.help }) : null);
  const w = h('div', { class: `fld fld-${f.t}${f.full ? ' full' : ''}` });
  if (f.l) w.append(h('label', {}, f.l));
  let v = getP(obj, f.k), help = f.help;
  const mark = (el, val) => { if (f.todo) el.classList.toggle('todo', f.todo(val)); };
  switch (f.t) {
    case 'text': case 'email': case 'url': case 'number': case 'date': case 'time': {
      const i = h('input', { type: f.t, value: v == null ? '' : v, placeholder: f.ph || '', step: f.t === 'time' ? 300 : null, min: f.min, max: f.max });
      i.addEventListener('input', () => { setP(obj, f.k, f.t === 'number' ? (i.value === '' ? '' : Number(i.value)) : i.value); mark(i, i.value); changed(onAny); });
      mark(i, v); w.append(i); break;
    }
    case 'textarea': {
      const i = h('textarea', { rows: f.rows || 4, placeholder: f.ph || '' }); i.value = v || '';
      i.addEventListener('input', () => { setP(obj, f.k, i.value); mark(i, i.value); changed(onAny); });
      mark(i, v); w.append(i); if (f.md !== false) help = help ? help + ' ' + MD : MD; break;
    }
    case 'select': {
      const opts = typeof f.options === 'function' ? f.options() : f.options;
      const i = h('select', {}, opts.map(o => h('option', { value: o, selected: o === v }, o)));
      if (v && !opts.includes(v)) i.prepend(h('option', { value: v, selected: true }, v + ' (ancienne valeur)'));
      if (!v && opts.length) setP(obj, f.k, i.value);
      i.addEventListener('change', () => { setP(obj, f.k, i.value); changed(onAny); }); w.append(i); break;
    }
    case 'strings': {
      if (!Array.isArray(v)) { v = []; setP(obj, f.k, v); }
      const box = h('div', { class: 'strings' });
      const draw = () => {
        box.innerHTML = '';
        v.forEach((s, i) => {
          const inp = h('input', { type: 'text', value: s });
          inp.addEventListener('input', () => { v[i] = inp.value; changed(onAny); });
          box.append(h('div', { class: 'srow' }, inp,
            h('div', { class: 'tools' }, h('button', { type: 'button', title: 'Monter', onclick: () => { if (i) { [v[i - 1], v[i]] = [v[i], v[i - 1]]; draw(); changed(onAny); } } }, '↑'),
              h('button', { type: 'button', class: 'del', title: 'Supprimer', onclick: () => { v.splice(i, 1); draw(); changed(onAny); } }, '✕'))));
        });
        box.append(h('div', {}, h('button', { type: 'button', class: 'b light sm', onclick: () => { v.push(''); draw(); changed(onAny); box.querySelectorAll('input')[v.length - 1].focus(); } }, '＋ ' + (f.add || 'Ajouter'))));
      };
      draw(); w.append(box); break;
    }
    case 'list': {
      if (!Array.isArray(v)) { v = []; setP(obj, f.k, v); }
      w.append(renderList(v, f, onAny)); break;
    }
    case 'image': w.append(renderImage(obj, f, onAny)); break;
    case 'pdf': w.append(renderPdf(obj, f, onAny)); break;
  }
  if (help) w.append(h('small', { class: 'help', html: help }));
  return w;
}

const openItems = new WeakSet();
function renderList(arr, f, onAny) {
  const box = h('div', { class: 'list' });
  const draw = () => {
    box.innerHTML = '';
    arr.forEach((item, i) => {
      const label = h('span', { class: 'item-t' });
      const thumb = f.thumb ? h('span', { class: 'item-thumb' }) : null;
      const relabel = () => {
        label.textContent = (f.label && f.label(item, i)) || '(sans titre)';
        if (thumb) { const s = adminSrc(item[f.thumb]); thumb.style.backgroundImage = s ? `url('${s}')` : ''; }
      };
      relabel();
      const mv = (d) => ev => { ev.preventDefault(); ev.stopPropagation(); const j = i + d; if (j < 0 || j >= arr.length) return; [arr[i], arr[j]] = [arr[j], arr[i]]; draw(); changed(onAny); };
      const det = h('details', { class: 'item', open: openItems.has(item) });
      det.addEventListener('toggle', () => det.open ? openItems.add(item) : openItems.delete(item));
      const body = h('div', { class: 'item-body' });
      renderFields(body, item, f.fields, () => { relabel(); if (onAny) onAny(); });
      det.append(h('summary', {}, thumb, label, h('div', { class: 'tools' },
        h('button', { type: 'button', title: 'Monter', onclick: mv(-1) }, '↑'), h('button', { type: 'button', title: 'Descendre', onclick: mv(1) }, '↓'),
        f.dup ? h('button', { type: 'button', title: 'Dupliquer', onclick: ev => { ev.preventDefault(); ev.stopPropagation(); const c = JSON.parse(JSON.stringify(item)); delete c.slug; arr.splice(i + 1, 0, c); openItems.add(c); draw(); changed(onAny); } }, '⧉') : null,
        h('button', { type: 'button', class: 'del', title: 'Supprimer', onclick: ev => { ev.preventDefault(); ev.stopPropagation(); if (confirm(`Supprimer « ${label.textContent} » ?`)) { arr.splice(i, 1); draw(); changed(onAny); } } }, '✕'))), body);
      box.append(det);
    });
    box.append(h('div', {}, h('button', { type: 'button', class: 'b blue sm', onclick: () => { const n = f.make ? f.make() : {}; f.addFirst ? arr.unshift(n) : arr.push(n); openItems.add(n); draw(); changed(onAny); } }, '＋ ' + (f.add || 'Ajouter'))));
  };
  draw();
  return box;
}

function renderImage(obj, f, onAny) {
  const box = h('div', { class: 'imgbox' });
  const prev = h('div', { class: 'imgprev' + (f.png ? ' contain' : '') });
  const meta = h('div', { class: 'imgmeta' });
  const file = h('input', { type: 'file', accept: 'image/*', hidden: true });
  const draw = (info) => {
    const v = getP(obj, f.k);
    prev.style.backgroundImage = v ? `url('${adminSrc(v)}')` : ''; prev.textContent = v ? '' : 'Aucune image';
    meta.innerHTML = '';
    const tags = h('div', { class: 'row' });
    if (!v) tags.append(h('span', { class: 'badge' }, 'Aucune image'));
    else if (pending.has(v)) tags.append(h('span', { class: 'badge new' }, 'Nouvelle image – sera envoyée à la publication'));
    else if (isRemote(v)) tags.append(h('span', { class: 'badge warn' }, 'Photo d’illustration libre de droits – à remplacer'));
    else tags.append(h('span', { class: 'badge' }, 'Photo du club'));
    meta.append(tags);
    if (info) meta.append(h('small', { class: 'help' }, info));
    if (f.hint) meta.append(h('small', { class: 'help' }, f.hint));
    meta.append(h('div', { class: 'row' },
      h('button', { type: 'button', class: 'b blue sm', onclick: () => file.click() }, v ? '🖼 Remplacer la photo' : '🖼 Choisir une photo'),
      f.def && v !== f.def ? h('button', { type: 'button', class: 'b light sm', onclick: () => { setP(obj, f.k, f.def); draw(); changed(onAny); } }, '↺ Image par défaut') : null,
      v && f.optional ? h('button', { type: 'button', class: 'b red sm', onclick: () => { setP(obj, f.k, ''); draw(); changed(onAny); } }, 'Retirer') : null));
  };
  file.addEventListener('change', async () => {
    const fl = file.files[0]; file.value = '';
    if (!fl) return;
    if (!/^image\//.test(fl.type)) return toast('Ce fichier n’est pas une image.', 'err');
    try {
      const r = await processImage(fl, { max: f.max || 1920, png: f.png });
      const base = GEN.slugify(fl.name.replace(/\.[^.]+$/, '')).slice(0, 40);
      const path = `${f.dir || 'photos'}/${base}-${Date.now().toString(36)}.${r.ext}`;
      pending.set(path, { b64: r.b64, dataUrl: r.dataUrl, size: r.size });
      idb.put(path, { b64: r.b64, dataUrl: r.dataUrl, size: r.size });
      setP(obj, f.k, path);
      if (r.ow < (f.minW || 1200) && !f.png) toast(`Attention : photo de petite taille (${r.ow} px de large). Elle risque d’être floue en grand format.`, 'err');
      draw(`Optimisée automatiquement : ${r.ow}×${r.oh} px → ${r.w}×${r.h} px, ${fmtSize(fl.size)} → ${fmtSize(r.size)}.`); changed(onAny);
    } catch (e) { toast(e.message, 'err'); }
  });
  draw(); box.append(prev, meta, file);
  return box;
}

function renderPdf(obj, f, onAny) {
  const box = h('div', { class: 'imgbox' });
  const file = h('input', { type: 'file', accept: 'application/pdf,.pdf', hidden: true });
  const draw = () => {
    const v = getP(obj, f.k);
    box.innerHTML = '';
    box.append(h('div', { class: 'imgprev contain', style: 'width:70px;height:86px;background:#0b2945;color:#ffe600;font-weight:900;border:0' }, 'PDF'),
      h('div', { class: 'imgmeta' },
        v ? h('div', { class: 'path' }, v.split('/').pop(), ' ', pending.has(v) ? h('span', { class: 'badge new' }, 'Nouveau – envoyé à la publication') : h('a', { href: '../' + v, target: '_blank' }, 'ouvrir')) : h('span', { class: 'badge warn' }, 'Aucun fichier'),
        h('div', { class: 'row' }, h('button', { type: 'button', class: 'b blue sm', onclick: () => file.click() }, v ? '📄 Remplacer le PDF' : '📄 Choisir un PDF')),
        h('small', { class: 'help' }, 'Format PDF uniquement, 10 Mo maximum. Le document sera public.')), file);
  };
  file.addEventListener('change', async () => {
    const fl = file.files[0]; file.value = '';
    if (!fl) return;
    if (!/pdf$/i.test(fl.type) && !/\.pdf$/i.test(fl.name)) return toast('Seuls les fichiers PDF sont acceptés.', 'err');
    if (fl.size > 10 * 1048576) return toast('Fichier trop lourd (10 Mo maximum).', 'err');
    const dataUrl = await readB64(fl);
    const path = `documents/${GEN.slugify(fl.name.replace(/\.pdf$/i, '')).slice(0, 50)}-${Date.now().toString(36)}.pdf`;
    const rec = { b64: dataUrl.split(',')[1], dataUrl, size: fl.size };
    pending.set(path, rec); idb.put(path, rec);
    setP(obj, f.k, path); draw(); changed(onAny);
  });
  draw(); return box;
}

/* ---------- Définition des rubriques ---------- */
const NIV = () => (S.club.comite.niveaux || []).filter(Boolean);
const JOURS = GEN.DAYS;
const TODO = v => !v || /compl[ée]ter/i.test(v);
const praticeFields = (i) => [
  F.text(`pratiques.${i}.titre`, 'Nom du parcours (menu et cartes)'), F.text(`pratiques.${i}.surTitre`, 'Surtitre de la page'),
  F.text(`pratiques.${i}.heroTitre`, 'Grand titre de la page', { full: true }), F.area(`pratiques.${i}.intro`, 'Texte d’introduction', { md: false }),
  F.text(`pratiques.${i}.public`, 'Public concerné (pastille jaune)'), F.text(`pratiques.${i}.chip`, 'Étiquette de la carte d’accueil'),
  F.area(`pratiques.${i}.resume`, 'Résumé affiché sur la carte de l’accueil', { rows: 2, md: false }),
  F.text(`pratiques.${i}.lieu`, 'Lieu d’entraînement principal', { full: true, todo: v => !v, ph: 'Ex. : Hippodrome de Marcq-en-Barœul' }),
  F.title('Label fédéral', { help: 'Mettez 0 étoile pour masquer le label. Le label s’affiche sur la page, sur la carte de l’accueil et dans un encadré dédié.' }),
  F.num(`pratiques.${i}.label.etoiles`, 'Nombre d’étoiles (0 à 3)', { min: 0, max: 3 }), F.text(`pratiques.${i}.label.titre`, 'Intitulé du label', { ph: 'Label École de rugby FFR' }),
  F.area(`pratiques.${i}.label.texte`, 'Texte de présentation du label', { rows: 4 }),
  F.list(`pratiques.${i}.categories`, 'Catégories et horaires d’entraînement', [
    F.text('nom', 'Nom de la catégorie'), F.text('lieu', 'Lieu spécifique (si différent du lieu principal)'),
    F.list('horaires', 'Créneaux', [F.sel('jour', 'Jour', JOURS), F.time('debut', 'Début'), F.time('fin', 'Fin')],
      { label: x => `${x.jour || '?'} ${x.debut ? x.debut.replace(':', 'h') : ''}${x.fin ? ' – ' + x.fin.replace(':', 'h') : ''}`, add: 'Ajouter un créneau', make: () => ({ jour: 'Mercredi', debut: '14:00', fin: '15:30' }) })
  ], { label: c => `${c.nom || 'Catégorie'} · ${(c.horaires || []).length ? (c.horaires || []).length + ' créneau(x)' : '⚠ horaires à compléter'}`, add: 'Ajouter une catégorie', make: () => ({ nom: 'Nouvelle catégorie', lieu: '', horaires: [] }) }),
  F.list(`pratiques.${i}.sections`, 'Blocs d’information', [F.text('titre', 'Titre', { full: true }), F.area('texte', 'Texte')], { label: x => x.titre, add: 'Ajouter un bloc', make: () => ({ titre: 'Nouveau bloc', texte: '' }) }),
  F.img(`pratiques.${i}.image`, 'Photo d’en-tête et de la carte d’accueil', { def: [DEF.edr, DEF.jeunes, DEF.seniors][i] }),
  F.img(`pratiques.${i}.image2`, 'Photo de la section « Les catégories »', { def: [DEF.ball, DEF.jeunes2, DEF.seniors2][i] })
];
const TOKENS = 'Champs automatiques utilisables dans les textes : <code>{{nom}}</code> <code>{{siege}}</code> <code>{{rna}}</code> <code>{{directeur}}</code> <code>{{email}}</code> <code>{{domaine}}</code>. Ils sont remplacés par les valeurs saisies dans « Identité du club » et ci-dessus.';

const SECTIONS = [
  { g: 'Pilotage' },
  { id: 'dashboard', ico: '🏠', l: 'Tableau de bord', render: renderDashboard },
  { g: 'Contenus' },
  { id: 'general', ico: '⚙️', l: 'Identité du club', sub: 'Nom, devise et informations légales affichées en bas de chaque page.', fields: () => [
    F.text('general.nom', 'Nom de l’association'), F.text('general.sousTitre', 'Sous-titre'), F.text('general.devise', 'Devise / message d’accroche', { full: true, help: 'Sur l’accueil, la partie après la virgule s’affiche en jaune.' }),
    F.text('general.surTitre', 'Surtitre de l’accueil'), F.text('general.annee', 'Année de fondation'),
    F.title('Pied de page (toutes les pages)'),
    F.text('general.rna', 'Numéro RNA', { todo: v => !v, help: 'Affiché : « Association loi 1901 enregistrée sous le numéro … ».' }),
    F.area('general.presentationCourte', 'Objet de l’association', { rows: 2, md: false }),
    F.area('general.siege', 'Adresse du siège', { rows: 2, md: false, todo: v => !v })] },
  { id: 'accueil', ico: '⭐', l: 'Page d’accueil', fields: () => [
    F.area('accueil.intro', 'Texte d’introduction', { rows: 3, md: false }), F.text('accueil.boutonPrincipal', 'Texte du bouton principal'),
    F.list('accueil.stats', 'Chiffres clés', [F.text('valeur', 'Valeur'), F.text('label', 'Libellé')], { label: x => `${x.valeur} ${x.label}`, add: 'Ajouter un chiffre', make: () => ({ valeur: '0', label: 'libellé' }) }),
    F.strs('accueil.bandeau', 'Mots du bandeau jaune défilant', { add: 'Ajouter un mot' }),
    F.text('accueil.association.titre', 'Bloc association : titre', { full: true }), F.area('accueil.association.texte', 'Bloc association : texte'),
    F.strs('accueil.association.valeurs', 'Valeurs (accueil et page Le club)', { add: 'Ajouter une valeur' }), F.text('accueil.association.badge', 'Pastille sur la photo'),
    F.list('accueil.infos', 'Vignettes « Infos licenciés »', [F.text('icone', 'Icône (emoji)'), F.text('titre', 'Titre'), F.text('sousTitre', 'Sous-titre'), F.text('lien', 'Lien (ex. documents.html)')], { label: x => `${x.icone || ''} ${x.titre}`, add: 'Ajouter une vignette', make: () => ({ icone: '📌', titre: 'Nouvelle vignette', sousTitre: '', lien: 'index.html' }) }),
    F.text('accueil.parcoursTitre', 'Titre de la section parcours'), F.text('accueil.parcoursTexte', 'Texte de la section parcours'),
    F.area('accueil.rejoindre.titre', 'Bloc « Nous rejoindre » : titre', { rows: 2, md: false }),
    F.list('accueil.rejoindre.etapes', 'Bloc « Nous rejoindre » : étapes', [F.text('titre', 'Titre'), F.area('texte', 'Texte', { rows: 2, md: false })], { label: x => x.titre, add: 'Ajouter une étape', make: () => ({ titre: 'Étape', texte: '' }) }),
    F.img('accueil.heroImage', 'Grande photo d’accueil', { def: DEF.hero, hint: 'Format paysage, 1920 px de large idéalement. Le texte s’affiche à gauche : privilégiez une photo dont le sujet est à droite.' }),
    F.img('accueil.association.image', 'Photo du bloc association', { def: DEF.training }), F.img('accueil.association.image2', 'Petite photo superposée', { def: DEF.ball, optional: true }),
    F.img('accueil.rejoindre.image', 'Photo du bloc « Nous rejoindre »', { def: DEF.seniors2 })] },
  { id: 'club', ico: '🏛️', l: 'Le club & présidence', sub: 'Page « Le club » : histoire, valeurs et présidence. Pour afficher un organigramme complet, ajoutez des membres et des niveaux.', fields: () => [
    F.text('club.titre', 'Grand titre de la page', { full: true }), F.area('club.intro', 'Introduction', { rows: 2, md: false }),
    F.text('club.histoireTitre', 'Titre de la partie histoire', { full: true }), F.area('club.histoire', 'Histoire du club', { rows: 8, todo: TODO }), F.text('club.valeursTexte', 'Texte de la partie valeurs', { full: true }),
    F.title('Gouvernance'),
    F.text('club.comite.titre', 'Titre de la section'), F.text('club.comite.intro', 'Introduction de la section'),
    F.strs('club.comite.niveaux', 'Niveaux de l’organigramme (du haut vers le bas)', { add: 'Ajouter un niveau', help: 'Avec un seul membre, une carte unique est affichée.' }),
    F.list('club.comite.membres', 'Membres', [F.text('prenom', 'Prénom'), F.text('nom', 'Nom'), F.text('role', 'Rôle'), F.sel('niveau', 'Niveau', NIV),
      F.img('photo', 'Photo (facultative)', { optional: true, max: 500, minW: 200, dir: 'photos/comite', hint: 'Photo portrait, visage centré. Sans photo, les initiales s’affichent.' })],
      { label: m => `${m.prenom} ${m.nom} – ${m.role}`, thumb: 'photo', add: 'Ajouter un membre', make: () => ({ prenom: '', nom: '', role: '', niveau: NIV()[NIV().length - 1] || '', photo: '' }) }),
    F.img('club.image', 'Photo d’en-tête', { def: DEF.match }), F.img('club.image2', 'Photo de la partie histoire', { def: DEF.training })] },
  { id: 'p0', ico: '🧒', l: () => S.pratiques[0].titre, fields: () => praticeFields(0) },
  { id: 'p1', ico: '🏉', l: () => S.pratiques[1].titre, fields: () => praticeFields(1) },
  { id: 'p2', ico: '💪', l: () => S.pratiques[2].titre, fields: () => praticeFields(2) },
  { id: 'cfl', ico: '🎓', l: 'Centre de formation (CFL)', sub: 'Page dédiée au Centre de Formation Labellisé, accessible depuis le menu « Pratiquer » et depuis la page Jeunes.', fields: () => [
    F.text('cfl.menu', 'Nom dans le menu'), F.text('cfl.badge', 'Pastille d’en-tête'), F.text('cfl.titre', 'Grand titre de la page', { full: true }),
    F.area('cfl.intro', 'Introduction', { rows: 3, md: false }), F.text('cfl.bandeau', 'Accroche du bandeau affiché sur la page Jeunes', { full: true }),
    F.title('Qu’est-ce qu’un CFL ?'),
    F.text('cfl.definitionTitre', 'Titre', { full: true }), F.area('cfl.definition', 'Texte de présentation', { rows: 8 }),
    F.url('cfl.sourceUrl', 'Lien vers la source (FFR)', { full: true }), F.text('cfl.sourceLibelle', 'Libellé de la source', { full: true }),
    F.title('Le double projet'),
    F.text('cfl.piliersTitre', 'Titre'), F.text('cfl.piliersTexte', 'Texte d’introduction'),
    F.list('cfl.piliers', 'Piliers', [F.text('titre', 'Titre', { full: true }), F.area('texte', 'Texte', { rows: 3 })], { label: x => x.titre, add: 'Ajouter un pilier', make: () => ({ titre: 'Nouveau pilier', texte: '' }) }),
    F.title('Établissements partenaires'),
    F.text('cfl.partenairesTitre', 'Titre'), F.text('cfl.partenairesTexte', 'Texte d’introduction'),
    F.list('cfl.partenaires', 'Établissements', [
      F.text('nom', 'Nom de l’établissement'), F.text('ville', 'Ville (facultatif)'),
      F.sel('type', 'Type', ['Collège', 'Lycée général', 'Lycée professionnel', 'Université', 'École d’ingénieurs', 'École de management', 'Autre']),
      F.text('niveaux', 'Niveaux / filières', { ph: 'Ex. : de la 2nde à la Terminale' }),
      F.strs('atouts', 'Atouts (pastilles jaunes)', { add: 'Ajouter un atout', help: 'Ex. : Internat, Salle de musculation.' })
    ], { label: x => `${x.nom || 'Établissement'}${x.ville ? ' · ' + x.ville : ''}`, add: 'Ajouter un établissement', make: () => ({ nom: '', ville: '', type: 'Lycée général', niveaux: '', atouts: [] }) }),
    F.title('Le CFL de l’OMR'),
    F.text('cfl.omrTitre', 'Titre', { full: true }), F.area('cfl.omrTexte', 'Présentation du centre de formation de l’OMR', { rows: 6, todo: TODO }),
    F.list('cfl.infos', 'Informations clés', [F.text('label', 'Intitulé'), F.text('valeur', 'Valeur', { todo: TODO })], { label: x => `${x.label} : ${x.valeur}`, add: 'Ajouter une information', make: () => ({ label: '', valeur: '' }) }),
    F.title('La filière fédérale', { help: 'L’étape contenant « CFL » ou « formation labellisée » est mise en valeur en jaune avec la mention OMR.' }),
    F.text('cfl.filiereTitre', 'Titre'), F.area('cfl.filiereTexte', 'Texte', { rows: 3 }), F.strs('cfl.filiere', 'Étapes de la filière (du plus jeune au plus haut niveau)', { add: 'Ajouter une étape' }),
    F.title('Candidater'),
    F.text('cfl.candidatureTitre', 'Titre'), F.text('cfl.candidatureTexte', 'Texte d’introduction'),
    F.list('cfl.etapes', 'Étapes de candidature', [F.text('titre', 'Titre', { full: true }), F.area('texte', 'Texte', { rows: 2, md: false })], { label: x => x.titre, add: 'Ajouter une étape', make: () => ({ titre: '', texte: '' }) }),
    F.img('cfl.image', 'Photo d’en-tête', { def: DEF.jeunes }), F.img('cfl.image2', 'Photo de la section « Qu’est-ce qu’un CFL ? »', { def: DEF.training })] },
  { id: 'actus', ico: '📰', l: 'Actualités', sub: 'Les 3 actualités les plus récentes apparaissent sur l’accueil. Chaque actualité a sa propre page.', fields: () => [
    F.area('actualites.intro', 'Introduction de la page Actualités', { rows: 2, md: false }),
    F.list('actualites.articles', 'Articles', [F.text('titre', 'Titre', { full: true }), F.date('date', 'Date'), F.text('categorie', 'Catégorie', { ph: 'Ex. : École de rugby' }),
      F.area('resume', 'Résumé (1 à 2 phrases)', { rows: 2, md: false }), F.area('contenu', 'Contenu de l’article', { rows: 10 }), F.img('image', 'Photo de l’article', { optional: true })],
      { label: a => `${a.date ? a.date.split('-').reverse().join('/') + ' · ' : ''}${a.titre}`, thumb: 'image', addFirst: true, dup: true, add: 'Nouvelle actualité', make: () => ({ titre: 'Nouvelle actualité', date: new Date().toISOString().slice(0, 10), categorie: 'Vie du club', resume: '', contenu: '', image: '' }) }),
    F.img('actualites.image', 'Photo d’en-tête de la page Actualités', { def: DEF.match })] },
  { id: 'agenda', ico: '📅', l: 'Agenda', sub: 'Les événements passés disparaissent automatiquement du site.', fields: () => [
    F.area('agenda.intro', 'Introduction de la page Agenda', { rows: 2, md: false }),
    F.list('agenda.evenements', 'Événements', [F.text('titre', 'Titre', { full: true }), F.date('date', 'Date'), F.text('categorie', 'Catégorie'), F.time('debut', 'Heure de début'), F.time('fin', 'Heure de fin (facultative)'),
      F.text('lieu', 'Lieu', { full: true }), F.area('description', 'Description (facultative)', { rows: 3 })],
      { label: e => `${e.date ? e.date.split('-').reverse().join('/') : '??'} · ${e.titre}`, dup: true, add: 'Nouvel événement', make: () => ({ titre: 'Nouvel événement', date: new Date().toISOString().slice(0, 10), debut: '', fin: '', lieu: '', categorie: '', description: '' }) }),
    F.img('agenda.image', 'Photo d’en-tête de la page Agenda', { def: DEF.edr })] },
  { id: 'partenaires', ico: '🤝', l: 'Partenaires', fields: () => [
    F.text('partenaires.titre', 'Titre de la page'), F.area('partenaires.intro', 'Introduction', { rows: 2, md: false }),
    F.strs('partenaires.niveaux', 'Niveaux de partenariat (ordre d’affichage)', { add: 'Ajouter un niveau' }),
    F.list('partenaires.sponsors', 'Partenaires', [F.text('nom', 'Nom'), F.sel('niveau', 'Niveau', () => S.partenaires.niveaux.filter(Boolean)), F.url('url', 'Site Internet (facultatif)', { full: true, ph: 'https://' }),
      F.img('logo', 'Logo', { png: true, max: 600, optional: true, dir: 'photos/partenaires', hint: 'Logo PNG à fond transparent de préférence. Il s’affiche en gris et prend ses couleurs au survol.' })],
      { label: x => `${x.nom} · ${x.niveau}`, thumb: 'logo', add: 'Ajouter un partenaire', make: () => ({ nom: 'Nouveau partenaire', niveau: S.partenaires.niveaux[0] || '', url: '', logo: '' }) }),
    F.area('partenaires.texteCta', 'Texte « Devenir partenaire »', { rows: 3 }),
    F.img('partenaires.image', 'Photo d’en-tête', { def: DEF.match }), F.img('partenaires.imageCta', 'Photo du bloc « Devenir partenaire »', { def: DEF.seniors })] },
  { id: 'club500', ico: '🏆', l: 'Club 500', sub: 'Le cercle des membres qui soutiennent l’OMR Association : école de rugby, formation et centre de formation.', fields: () => [
    F.text('club500.titre', 'Nom du dispositif'), F.text('club500.saison', 'Saison en cours', { ph: '2026-2027', help: 'Affichée à côté du nom du Club 500 et de la cotisation. À mettre à jour à chaque nouvelle saison.' }),
    F.text('club500.accroche', 'Accroche (grand titre)', { full: true }), F.area('club500.intro', 'Introduction', { rows: 2, md: false }),
    F.url('club500.lienAdhesion', 'Lien du formulaire d’adhésion en ligne', { full: true, help: 'Tous les boutons « Je deviens membre » pointent vers ce lien (SportEasy). Laissé vide, ils renvoient vers le formulaire de contact.' }),
    F.title('Notre philosophie'),
    F.text('club500.conceptTitre', 'Titre', { full: true }), F.area('club500.concept', 'Pourquoi devenir membre ?', { rows: 7 }),
    F.title('Cotisation'),
    F.text('club500.montant', 'Versement standard', { ph: '500 € / an' }), F.text('club500.coutNet', 'Coût net après réduction d’impôt', { ph: '170 €' }),
    F.text('club500.optionsMontant', 'Autres montants possibles', { full: true }),
    F.area('club500.mentionFiscale', 'Mention fiscale', { rows: 3 }),
    F.num('club500.objectif', 'Objectif de membres'), F.num('club500.membres', 'Nombre actuel de membres', { help: 'Laissez 0 pour masquer la jauge.' }),
    F.title('Les avantages', { help: 'Le site associatif ne mentionne pas les avantages liés à l’équipe professionnelle (SA).' }),
    F.list('club500.groupes', 'Groupes d’avantages', [F.text('icone', 'Icône (emoji)'), F.text('titre', 'Titre'), F.strs('items', 'Avantages', { add: 'Ajouter un avantage' })],
      { label: x => `${x.icone || ''} ${x.titre || 'Groupe'}`, add: 'Ajouter un groupe', make: () => ({ icone: '✦', titre: 'Nouveau groupe', items: [] }) }),
    F.title('Comment devenir membre ?'),
    F.list('club500.etapes', 'Étapes', [F.text('titre', 'Titre', { full: true }), F.area('texte', 'Texte', { rows: 2, md: false })], { label: x => x.titre, add: 'Ajouter une étape', make: () => ({ titre: '', texte: '' }) }),
    F.strs('club500.listeMembres', 'Mur des membres (noms affichés, avec leur accord)', { add: 'Ajouter un membre' }),
    F.img('club500.image', 'Photo d’en-tête', { def: DEF.ball })] },
  { id: 'documents', ico: '📄', l: 'Documents PDF', sub: 'Procédures d’adhésion, chartes… Les documents sont téléchargeables par tous.', fields: () => [
    F.area('documents.intro', 'Introduction de la page Documents', { rows: 2, md: false }), F.strs('documents.categories', 'Catégories de documents', { add: 'Ajouter une catégorie' }),
    F.list('documents.fichiers', 'Documents', [F.text('titre', 'Titre'), F.sel('categorie', 'Catégorie', () => S.documents.categories.filter(Boolean)), F.text('description', 'Description courte', { full: true }), F.pdf('fichier', 'Fichier PDF')],
      { label: d => `${d.titre}${d.fichier ? '' : ' · ⚠ aucun fichier'}`, add: 'Ajouter un document', make: () => ({ titre: 'Nouveau document', categorie: S.documents.categories[0] || '', description: '', fichier: '' }) }),
    F.img('documents.image', 'Photo d’en-tête', { def: DEF.jeunes })] },
  { id: 'contact', ico: '✉️', l: 'Contact & réseaux', sub: 'Coordonnées, Facebook et formulaire de contact.', fields: () => [
    F.email('general.emailFormulaire', 'Adresse qui reçoit les messages du formulaire', { full: true, todo: v => !v, help: 'Le formulaire passe par le service gratuit FormSubmit. <b>Au premier message envoyé</b>, FormSubmit envoie un e-mail d’activation à cette adresse : cliquez sur le lien pour activer le formulaire. Tant que l’adresse est vide, le formulaire est affiché désactivé.' }),
    F.email('general.emailContact', 'E-mail affiché publiquement (facultatif)'), F.area('general.adresse', 'Adresse affichée sur la page Contact', { rows: 2, md: false }),
    F.url('general.facebook', 'Page Facebook (adresse complète)', { todo: v => !v, ph: 'https://www.facebook.com/…', help: 'Ouvrez la page Facebook OMR Association et copiez l’adresse affichée dans le navigateur.' }), F.text('general.facebookLibelle', 'Libellé du lien Facebook'),
    F.area('contact.intro', 'Introduction de la page Contact', { rows: 2, md: false }), F.strs('contact.sujets', 'Sujets proposés dans le formulaire', { add: 'Ajouter un sujet' }),
    F.area('contact.complement', 'Informations complémentaires (colonne de droite)', { rows: 3 }), F.img('contact.image', 'Photo d’en-tête', { def: DEF.training })] },
  { id: 'cgu', ico: '⚖️', l: 'Mentions légales & CGU', sub: 'Page accessible depuis le pied de page de toutes les pages. Faites relire les textes par le bureau avant publication.', fields: () => [
    F.title('Informations légales de l’association'),
    F.text('general.domaine', 'Adresse du site', { ph: 'www.omr-asso.com' }), F.text('general.rna', 'Numéro RNA', { todo: v => !v }),
    F.area('general.siege', 'Adresse du siège social', { rows: 2, md: false, todo: v => !v }), F.text('general.directeurPublication', 'Directeur(trice) de la publication', { todo: v => !v, help: 'En général le président ou la présidente de l’association.' }),
    F.title('Contenu de la page'),
    F.text('cgu.titre', 'Titre de la page'), F.date('cgu.miseAJour', 'Date de dernière mise à jour'), F.area('cgu.intro', 'Introduction', { rows: 2, md: false }),
    F.list('cgu.articles', 'Articles', [F.text('titre', 'Titre de l’article', { full: true }), F.area('texte', 'Texte', { rows: 10, help: TOKENS })],
      { label: (a, i) => `${i + 1}. ${a.titre}`, add: 'Ajouter un article', make: () => ({ titre: 'Nouvel article', texte: '' }) }),
    F.img('cgu.image', 'Photo d’en-tête', { def: DEF.training })] },
  { g: 'Médias' },
  { id: 'images', ico: '🖼️', l: 'Toutes les photos', sub: 'Toutes les grandes photos du site, réunies au même endroit. <a href="#aide-images">Lire le guide des images</a>.', fields: () => [
    F.img('accueil.heroImage', 'Accueil · grande photo', { def: DEF.hero }), F.img('accueil.association.image', 'Accueil · bloc association', { def: DEF.training }),
    F.img('accueil.association.image2', 'Accueil · petite photo superposée', { def: DEF.ball, optional: true }), F.img('accueil.rejoindre.image', 'Accueil · bloc « Nous rejoindre »', { def: DEF.seniors2 }),
    ...[0, 1, 2].flatMap(i => [F.img(`pratiques.${i}.image`, `${S.pratiques[i].titre} · en-tête et carte d’accueil`, { def: [DEF.edr, DEF.jeunes, DEF.seniors][i] }), F.img(`pratiques.${i}.image2`, `${S.pratiques[i].titre} · section catégories`, { def: [DEF.ball, DEF.jeunes2, DEF.seniors2][i] })]),
    F.img('cfl.image', 'Centre de formation · en-tête', { def: DEF.jeunes }), F.img('cfl.image2', 'Centre de formation · présentation', { def: DEF.training }),
    F.img('club.image', 'Le club · en-tête', { def: DEF.match }), F.img('club.image2', 'Le club · histoire', { def: DEF.training }),
    F.img('actualites.image', 'Actualités · en-tête', { def: DEF.match }), F.img('agenda.image', 'Agenda · en-tête', { def: DEF.edr }),
    F.img('partenaires.image', 'Partenaires · en-tête', { def: DEF.match }), F.img('partenaires.imageCta', 'Partenaires · bloc « Devenir partenaire »', { def: DEF.seniors }),
    F.img('club500.image', 'Club 500 · en-tête', { def: DEF.ball }), F.img('documents.image', 'Documents · en-tête', { def: DEF.jeunes }), F.img('contact.image', 'Contact · en-tête', { def: DEF.training }),
    F.img('cgu.image', 'Mentions légales · en-tête', { def: DEF.training })] },
  { g: 'Aide & réglages' },
  { id: 'parametres', ico: '🔑', l: 'Connexion GitHub', render: renderSettings },
  { id: 'aide-token', ico: '❓', l: 'Guide : clé d’accès', render: m => guide(GUIDE_TOKEN())(m) },
  { id: 'aide-images', ico: '📷', l: 'Guide : modifier les images', render: m => guide(GUIDE_IMAGES)(m) }
];

/* ---------- Navigation ---------- */
const lbl = s => typeof s.l === 'function' ? s.l() : s.l;
function renderSide() {
  const side = $('#side'); side.innerHTML = '';
  for (const s of SECTIONS) side.append(s.g ? h('h6', {}, s.g) : h('a', { href: '#' + s.id, class: s.id === current ? 'on' : '' }, h('span', { class: 'ico' }, s.ico), lbl(s)));
}
function go(id) {
  const s = SECTIONS.find(x => x.id === id) || SECTIONS[1];
  current = s.id; renderSide(); $('#side').classList.remove('open');
  const m = $('#main'); m.innerHTML = '';
  m.append(h('h1', {}, lbl(s)));
  if (s.sub) m.append(h('p', { class: 'sub', html: s.sub }));
  if (s.render) s.render(m);
  else { const c = h('div', { class: 'card grid' }); renderFields(c, S, s.fields(), () => { if (/^p\d/.test(s.id)) renderSide(); }); m.append(c); }
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', () => S && go(location.hash.slice(1)));

/* ---------- Tableau de bord ---------- */
function todoList() {
  const t = [];
  if (!cfg.token) t.push(['parametres', '🔑 Configurer la clé d’accès GitHub (indispensable pour publier)']);
  if (!S.general.emailFormulaire) t.push(['contact', '✉️ Renseigner l’adresse e-mail qui reçoit le formulaire de contact']);
  if (!S.general.facebook) t.push(['contact', '📘 Renseigner l’adresse de la page Facebook']);
  const legal = [['siege', 'siège social'], ['rna', 'n° RNA'], ['directeurPublication', 'directeur de la publication']].filter(([k]) => !S.general[k]).map(x => x[1]);
  if (legal.length) t.push(['cgu', `⚖️ Mentions légales : renseigner ${legal.join(', ')}`]);
  S.pratiques.forEach((p, i) => {
    const n = p.categories.filter(c => !(c.horaires || []).length).length;
    if (n) t.push(['p' + i, `🕒 ${p.titre} : horaires à compléter pour ${n} catégorie${n > 1 ? 's' : ''}`]);
    if (!p.lieu) t.push(['p' + i, `📍 ${p.titre} : lieu d’entraînement à préciser`]);
  });
  if (/compl[ée]ter/i.test(JSON.stringify([S.cfl.omrTexte, S.cfl.infos]))) t.push(['cfl', '🎓 Centre de formation : informations clés à compléter (suivi médical…)']);
  if (/compl[ée]ter/i.test(S.club.histoire || '')) t.push(['club', '🏛️ Le club : compléter l’histoire du club']);
  if (!S.club500.montant || /définir/i.test(S.club500.montant)) t.push(['club500', '🏆 Club 500 : montant de la contribution à définir']);
  if (S.documents.fichiers.some(d => /modèle/i.test(d.titre))) t.push(['documents', '📄 Remplacer les documents PDF modèles par les versions officielles']);
  const remote = (JSON.stringify(S).match(/"https?:\/\/(images\.pexels|cdn\.pixabay|images\.unsplash)[^"]+"/g) || []).length;
  if (remote) t.push(['images', `🖼️ ${remote} photo${remote > 1 ? 's' : ''} d’illustration à remplacer par des photos du club`]);
  if (S.actualites.articles.some(a => /^Exemple/i.test(a.titre)) || S.agenda.evenements.some(e => /^Exemple/i.test(e.titre))) t.push(['actus', '📰 Supprimer ou remplacer les actualités et événements d’exemple']);
  if (S.partenaires.sponsors.some(s => /ici$/i.test(s.nom || ''))) t.push(['partenaires', '🤝 Remplacer les partenaires d’exemple']);
  return t;
}
function renderDashboard(m) {
  const today = new Date().toISOString().slice(0, 10);
  const up = S.agenda.evenements.filter(e => e.date >= today).length;
  m.append(h('p', { class: 'sub' }, 'Modifiez les contenus dans les rubriques de gauche, vérifiez avec « Aperçu », puis cliquez sur « Publier le site ». Le site est mis à jour en ligne en 1 à 2 minutes.'));
  m.append(h('div', { class: 'kpis' },
    h('div', { class: 'kpi' }, h('b', {}, String(S.actualites.articles.length)), 'actualités'), h('div', { class: 'kpi' }, h('b', {}, String(up)), 'événements à venir'),
    h('div', { class: 'kpi' }, h('b', {}, String(S.partenaires.sponsors.length)), 'partenaires'), h('div', { class: 'kpi' }, h('b', {}, String(S.documents.fichiers.length)), 'documents')));
  const t = todoList();
  m.append(h('div', { class: 'card checks' }, h('h2', {}, 'À compléter'), t.length ? t.map(([id, txt]) => h('a', { href: '#' + id }, txt, h('span', { style: 'margin-left:auto' }, '→'))) : h('div', { class: 'okline' }, '✅ Tout est renseigné !')));
  m.append(h('div', { class: 'card' }, h('h2', {}, 'Accès rapides'), h('div', { class: 'row' },
    h('a', { class: 'b blue', href: '#actus' }, '📰 Ajouter une actualité'), h('a', { class: 'b blue', href: '#agenda' }, '📅 Ajouter un événement'),
    h('a', { class: 'b light', href: '#images' }, '🖼️ Changer une photo'), h('a', { class: 'b light', href: liveUrl(), target: '_blank' }, '🌐 Voir le site en ligne'))));
}

/* ---------- Paramètres ---------- */
function renderSettings(m) {
  m.append(h('p', { class: 'sub', html: 'Pour publier, l’administration a besoin de savoir <b>où se trouve le site sur GitHub</b> et d’une <b>clé d’accès personnelle</b>. Ces informations restent enregistrées uniquement dans ce navigateur. <a href="#aide-token">Voir le guide pas à pas</a>.' }));
  const c = h('div', { class: 'card grid' });
  const inp = (k, l, o = {}) => { const i = h('input', Object.assign({ value: cfg[k] || '' }, o)); i.addEventListener('input', () => { cfg[k] = i.value.trim(); saveCfg(); }); return h('div', { class: 'fld' + (o.full ? ' full' : '') }, h('label', {}, l), i, o.help ? h('small', { class: 'help', html: o.help }) : null); };
  c.append(h('h2', { style: 'grid-column:1/-1;margin:0' }, '1. Emplacement du site sur GitHub'),
    inp('owner', 'Propriétaire (compte ou organisation)', { placeholder: 'association-olympique-marquois-rugby', help: 'Dans l’adresse <code>github.com/<b>proprietaire</b>/depot</code> de votre dépôt.' }),
    inp('repo', 'Nom du dépôt', { help: 'Dans l’adresse <code>github.com/proprietaire/<b>depot</b></code>.' }),
    inp('branch', 'Branche', { help: 'Laissez <code>main</code> sauf indication contraire.' }),
    h('div', { class: 'fld' }, h('label', {}, 'Comment trouver ces informations ?'), h('small', { class: 'help', html: 'Ouvrez votre dépôt sur github.com : l’adresse du navigateur est de la forme <code>https://github.com/proprietaire/depot</code>. Avec un nom de domaine personnalisé (www.omr-asso.com), ces champs doivent être saisis une fois.' })),
    h('h2', { style: 'grid-column:1/-1;margin:14px 0 0' }, '2. Clé d’accès personnelle'),
    inp('token', 'Clé d’accès GitHub (commence par github_pat_)', { type: 'password', full: true, autocomplete: 'off', help: 'Chaque bénévole utilise sa propre clé. Ne la communiquez jamais. <a href="#aide-token">Comment créer ma clé ?</a>' }));
  const res = h('div', { style: 'grid-column:1/-1' });
  c.append(h('div', { class: 'row', style: 'grid-column:1/-1' },
    h('button', { class: 'b blue', type: 'button', onclick: async () => {
      res.innerHTML = 'Vérification…';
      try {
        const r = await gh(repoPath());
        const ok = r.permissions && r.permissions.push;
        res.innerHTML = ok ? `<div class="tip">✅ Connexion réussie au dépôt <b>${esc(r.full_name)}</b>. Vous pouvez publier.</div>` : `<div class="warn">⚠ Le dépôt est accessible mais la clé ne permet pas d’écrire. Donnez-lui la permission « Contents : Read and write ».</div>`;
        if (ok) { const ref = await gh(`${repoPath()}/git/ref/heads/${cfg.branch}`); if (!baseSha) baseSha = ref.object.sha; }
      } catch (e) { res.innerHTML = `<div class="warn">❌ ${esc(e.message)}</div>`; }
    } }, '🔌 Tester la connexion'),
    h('button', { class: 'b light', type: 'button', onclick: () => { if (confirm('Effacer la clé de ce navigateur ?')) { cfg.token = ''; saveCfg(); go('parametres'); } } }, 'Oublier la clé')), res);
  m.append(c);
  m.append(h('div', { class: 'card' }, h('h2', {}, 'Sauvegarde et brouillon'),
    h('p', { class: 'help' }, 'Vos modifications non publiées sont conservées automatiquement dans ce navigateur. Vous pouvez aussi exporter les contenus dans un fichier.'),
    h('div', { class: 'row' },
      h('button', { class: 'b light', type: 'button', onclick: () => { const a = h('a', { href: URL.createObjectURL(new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' })), download: `omr-contenus-${new Date().toISOString().slice(0, 10)}.json` }); a.click(); } }, '⬇ Exporter les contenus'),
      h('label', { class: 'b light' }, '⬆ Importer un fichier', h('input', { type: 'file', accept: '.json', hidden: true, onchange: async e => { try { const d = JSON.parse(await e.target.files[0].text()); if (!d.general || !d.pratiques) throw 0; S = d; normalize(); markDirty(); toast('Contenus importés. Vérifiez puis publiez.', 'ok'); go('dashboard'); } catch (x) { toast('Fichier invalide.', 'err'); } } })),
      h('button', { class: 'b red', type: 'button', onclick: async () => { if (!confirm('Abandonner toutes les modifications non publiées et recharger la version en ligne ?')) return; localStorage.removeItem(LS_DRAFT); await idb.clear(); pending.clear(); dirty = false; location.reload(); } }, 'Abandonner le brouillon'))));
}

/* ---------- Guides ---------- */
function guide(html) { return m => m.append(h('div', { class: 'card guide', html })); }
const GUIDE_TOKEN = () => `
<p>La clé d’accès (« personal access token ») permet à l’administration de publier le site <b>en votre nom</b>. Elle se crée une seule fois, en 5 minutes, depuis votre compte GitHub.</p>
<div class="tip">Chaque bénévole qui publie doit avoir <b>son propre compte GitHub</b>, ajouté comme collaborateur du dépôt (dépôt → <b>Settings → Collaborators</b> → <b>Add people</b>), puis <b>sa propre clé</b>.</div>
<h2>Étape 1 – Ouvrir la page de création</h2>
<ol><li>Connectez-vous sur <a href="https://github.com" target="_blank">github.com</a>.</li>
<li>Cliquez sur votre photo de profil en haut à droite → <b>Settings</b>.</li>
<li>Tout en bas du menu de gauche : <b>Developer settings</b>.</li>
<li><b>Personal access tokens</b> → <b>Fine-grained tokens</b> → bouton <b>Generate new token</b>.<br>Raccourci : <a href="https://github.com/settings/personal-access-tokens/new" target="_blank">github.com/settings/personal-access-tokens/new</a></li></ol>
<h2>Étape 2 – Remplir le formulaire</h2>
<table><tr><th>Champ</th><th>Valeur à saisir</th></tr>
<tr><td>Token name</td><td><code>Administration site OMR</code></td></tr>
<tr><td>Expiration</td><td>Choisissez une date (ex. 1 an). À l’échéance, il suffira de créer une nouvelle clé.</td></tr>
<tr><td>Resource owner</td><td>Le propriétaire du dépôt${cfg.owner ? ` : <code>${esc(cfg.owner)}</code>` : ''}</td></tr>
<tr><td>Repository access</td><td><b>Only select repositories</b> → choisissez le dépôt du site${cfg.repo ? ` : <code>${esc(cfg.repo)}</code>` : ''}</td></tr>
<tr><td>Permissions</td><td>Ouvrez <b>Repository permissions</b> et réglez <b>Contents</b> sur <b>Read and write</b>. Ne touchez à rien d’autre.</td></tr></table>
<h2>Étape 3 – Générer et copier la clé</h2>
<ol><li>Cliquez sur <b>Generate token</b> en bas de page.</li>
<li>Copiez la clé affichée (elle commence par <code>github_pat_</code>). <b>Elle ne sera plus jamais affichée</b> : si vous la perdez, créez-en une nouvelle.</li></ol>
<h2>Étape 4 – L’enregistrer dans l’administration</h2>
<ol><li>Ouvrez la rubrique <a href="#parametres">Connexion GitHub</a>.</li>
<li>Vérifiez le propriétaire et le nom du dépôt, collez la clé, puis cliquez sur <b>Tester la connexion</b>.</li>
<li>Un message vert confirme que tout fonctionne : vous pouvez publier.</li></ol>
<div class="warn"><b>Si le dépôt appartient à une organisation</b> : un propriétaire de l’organisation doit parfois approuver la clé (organisation → <b>Settings → Personal access tokens → Pending requests</b>). Tant que ce n’est pas fait, le test affiche « Dépôt introuvable ».</div>
<h2>Sécurité</h2>
<ul><li>La clé est enregistrée uniquement dans le navigateur où vous l’avez saisie. Utilisez « Oublier la clé » sur un ordinateur partagé.</li>
<li>Ne communiquez jamais votre clé, même à un autre bénévole.</li>
<li>En cas de doute (ordinateur perdu…), supprimez la clé sur GitHub (même page que l’étape 1) : elle devient immédiatement inutilisable.</li></ul>`;

const GUIDE_IMAGES = `
<p>Toutes les photos se changent depuis l’administration, sans manipulation de fichiers : <b>l’image est automatiquement redimensionnée et compressée</b> avant d’être envoyée sur le site.</p>
<h2>Changer une photo en 4 étapes</h2>
<ol><li>Ouvrez la rubrique <a href="#images">Toutes les photos</a> (ou la rubrique de la page concernée).</li>
<li>Repérez l’emplacement voulu : la vignette montre la photo actuelle. Une étiquette jaune signale une <b>photo d’illustration libre de droits à remplacer</b>.</li>
<li>Cliquez sur <b>Remplacer la photo</b> et choisissez le fichier sur votre ordinateur ou votre téléphone. L’étiquette verte « Nouvelle image » apparaît.</li>
<li>Cliquez sur <b>Aperçu</b> pour vérifier le rendu, puis sur <b>Publier le site</b>. La photo est en ligne 1 à 2 minutes plus tard.</li></ol>
<div class="tip">Le bouton <b>↺ Image par défaut</b> remet la photo d’illustration d’origine. Le bouton <b>Retirer</b> (photos facultatives) supprime l’image de l’emplacement.</div>
<h2>Les emplacements et formats conseillés</h2>
<table><tr><th>Emplacement</th><th>Format conseillé</th><th>Conseil de cadrage</th></tr>
<tr><td>Grandes photos d’en-tête (accueil et pages)</td><td>Paysage, 1920 px de large minimum</td><td>Le texte s’affiche à gauche sur un voile bleu : placez le sujet à droite, évitez les visages coupés en bas.</td></tr>
<tr><td>Cartes des parcours (accueil)</td><td>Paysage ou carré, 1200 px minimum</td><td>Même photo que l’en-tête de la page du parcours. Le bas de l’image est recouvert par le titre.</td></tr>
<tr><td>Photos de section (association, catégories, histoire, CFL)</td><td>Portrait ou carré, 1200 px minimum</td><td>Le cadrage est automatique au centre de l’image.</td></tr>
<tr><td>Photos des actualités</td><td>Paysage, 1600 px minimum</td><td>Une photo par article, idéalement prise lors de l’événement.</td></tr>
<tr><td>Photo du président / des membres</td><td>Portrait, 400 px minimum</td><td>Visage centré : la photo est affichée dans un cercle.</td></tr>
<tr><td>Logos des partenaires</td><td>PNG à fond transparent, 600 px</td><td>Le logo s’affiche en gris puis en couleur au survol.</td></tr></table>
<h2>Bonnes pratiques</h2>
<ul><li><b>Qualité</b> : utilisez les photos d’origine (appareil photo ou téléphone), pas des captures d’écran ou des images récupérées sur Facebook, trop compressées. Un avertissement s’affiche si la photo est trop petite.</li>
<li><b>Poids</b> : inutile de réduire les photos vous-même, l’administration s’en charge (1920 px maximum, compression JPEG).</li>
<li><b>Lumière et action</b> : privilégiez les photos lumineuses, de jeu ou de groupe, qui reflètent l’esprit « Plus qu’un club, une famille ».</li>
<li><b>Cohérence</b> : évitez d’utiliser la même photo à plusieurs endroits d’une même page.</li></ul>
<div class="warn"><b>Droit à l’image</b> : publiez uniquement des photos pour lesquelles l’association dispose d’une autorisation, en particulier pour les <b>mineurs</b> (autorisation signée des représentants légaux). En cas de demande de retrait, remplacez ou retirez la photo puis publiez.</div>
<h2>Questions fréquentes</h2>
<ul><li><b>La photo n’apparaît pas sur le site</b> : vérifiez que vous avez bien cliqué sur « Publier le site », attendez 2 minutes puis actualisez la page avec <code>Ctrl + F5</code>.</li>
<li><b>J’ai fermé le navigateur avant de publier</b> : les photos choisies sont conservées dans ce navigateur ; rouvrez l’administration sur le même ordinateur et publiez.</li>
<li><b>Changer le logo du club</b> : le logo (<code>assets/logo-omr.png</code>) se remplace directement sur GitHub, avec un fichier PNG détouré du même nom.</li></ul>`;

/* ---------- Aperçu ---------- */
function buildFiles() { return GEN.build(JSON.parse(JSON.stringify(S)), { resolve: p => pending.has(p) ? pending.get(p).dataUrl : p }); }
function openPreview(page) {
  const files = buildFiles();
  const names = Object.keys(files).filter(f => f.endsWith('.html'));
  page = names.includes(page) ? page : 'index.html';
  const sel = h('select', { class: 'b light' }, names.map(n => h('option', { value: n, selected: n === page }, n)));
  const frame = h('iframe', { title: 'Aperçu' });
  const show = p => {
    const dir = p.includes('/') ? p.slice(0, p.lastIndexOf('/') + 1) : '';
    const guard = `<script>document.addEventListener('click',function(e){var a=e.target.closest('a');if(!a)return;var u=a.getAttribute('href')||'';if(/^(https?:|mailto:)/.test(u))return;if(u.charAt(0)==='#'){e.preventDefault();var t=document.getElementById(u.slice(1));if(t)t.scrollIntoView({behavior:'smooth'});return;}e.preventDefault();parent.postMessage({omrNav:new URL(u,document.baseURI).href},'*')});document.addEventListener('submit',function(e){e.preventDefault();alert('Le formulaire est désactivé dans l’aperçu.')})<\/script>`;
    frame.srcdoc = files[p].replace('<head>', `<head><base href="${siteBase()}${dir}">`).replace('</body>', guard + '</body>');
    sel.value = p;
  };
  sel.onchange = () => show(sel.value);
  window.onmessage = e => {
    if (!e.data || !e.data.omrNav) return;
    let rel = e.data.omrNav.replace(siteBase(), '').split('#')[0].split('?')[0];
    if (rel === '' || rel.endsWith('/')) rel += 'index.html';
    if (files[rel]) show(rel); else window.open(e.data.omrNav, '_blank');
  };
  modal(h('div', { class: 'mhead' }, h('h3', {}, '👁 Aperçu avant publication'), sel, h('button', { class: 'b blue', type: 'button', onclick: closeModal }, 'Fermer')), frame, true);
  show(page);
}
const PREVIEW_PAGE = { actus: 'actualites.html', agenda: 'agenda.html', club: 'club.html', cfl: 'cfl.html', cgu: 'cgu.html', partenaires: 'partenaires.html', club500: 'club-500.html', documents: 'documents.html', contact: 'contact.html' };

/* ---------- Publication ---------- */
async function publish() {
  if (!cfg.token || !cfg.owner || !cfg.repo) { toast('Configurez d’abord la connexion GitHub.', 'err'); location.hash = 'parametres'; return; }
  const steps = ['Préparation des pages', 'Lecture de la version en ligne', 'Envoi des fichiers', 'Enregistrement de la publication'];
  const ul = h('ol', { class: 'steps' }, steps.map(s => h('li', {}, s)));
  const info = h('div');
  const close = h('button', { class: 'b blue', type: 'button', onclick: closeModal, hidden: true }, 'Fermer');
  modal(h('h3', {}, '🚀 Publication du site'), ul, info, close);
  const step = (i, state) => { ul.children[i].className = state; };
  let i = 0;
  try {
    step(0, 'run');
    GEN.applyDefaults(S); GEN.ensureSlugs(S);
    const files = GEN.build(JSON.parse(JSON.stringify(S)));
    files['content/site.json'] = JSON.stringify(S, null, 2) + '\n';
    const json = files['content/site.json'];
    const bin = [...pending.entries()].filter(([p]) => json.includes(`"${p}"`));
    step(0, 'done'); i = 1; step(1, 'run');
    const R = repoPath(), B = encodeURIComponent(cfg.branch);
    const ref = await gh(`${R}/git/ref/heads/${B}`);
    const head = ref.object.sha;
    if (baseSha && head !== baseSha && !confirm('Le site a été publié par quelqu’un d’autre depuis l’ouverture de l’administration.\n\nSi vous continuez, vos contenus remplaceront les siens. Continuer ?')) { closeModal(); return; }
    const commit = await gh(`${R}/git/commits/${head}`);
    const tree = await gh(`${R}/git/trees/${commit.tree.sha}?recursive=1`);
    const existing = new Map(tree.tree.filter(t => t.type === 'blob').map(t => [t.path, t.sha]));
    step(1, 'done'); i = 2; step(2, 'run');
    const todo = [];
    const enc = new TextEncoder();
    for (const [p, c] of Object.entries(files)) { const bytes = enc.encode(c); if (existing.get(p) !== await gitSha(bytes)) todo.push({ p, content: c, encoding: 'utf-8' }); }
    for (const [p, r] of bin) { if (existing.get(p) !== await gitSha(b64bytes(r.b64))) todo.push({ p, content: r.b64, encoding: 'base64' }); }
    const entries = [];
    for (const p of existing.keys()) if (/^actualites\/[^/]+\.html$/.test(p) && !files[p]) entries.push({ path: p, mode: '100644', type: 'blob', sha: null });
    let n = 0;
    for (const t of todo) {
      info.textContent = `Envoi ${++n}/${todo.length} : ${t.p}`;
      const b = await gh(`${R}/git/blobs`, { method: 'POST', body: { content: t.content, encoding: t.encoding } });
      entries.push({ path: t.p, mode: '100644', type: 'blob', sha: b.sha });
    }
    step(2, 'done'); i = 3; step(3, 'run');
    if (!entries.length) {
      step(3, 'done'); info.innerHTML = '<div class="tip">Aucun changement à publier : le site en ligne est déjà à jour.</div>';
    } else {
      const nt = await gh(`${R}/git/trees`, { method: 'POST', body: { base_tree: commit.tree.sha, tree: entries } });
      const nc = await gh(`${R}/git/commits`, { method: 'POST', body: { message: `Mise à jour du site depuis l’administration (${new Date().toLocaleString('fr-FR')})`, tree: nt.sha, parents: [head] } });
      await gh(`${R}/git/refs/heads/${B}`, { method: 'PATCH', body: { sha: nc.sha } });
      baseSha = nc.sha; step(3, 'done');
      info.innerHTML = `<div class="tip">✅ <b>Publication réussie</b> (${entries.length} fichier${entries.length > 1 ? 's' : ''} mis à jour).<br>Le site sera à jour d’ici 1 à 2 minutes : <a href="${esc(liveUrl())}" target="_blank">${esc(liveUrl())}</a><br><small>Pensez à actualiser la page avec Ctrl + F5.</small></div>`;
    }
    pending.clear(); await idb.clear(); localStorage.removeItem(LS_DRAFT); dirty = false; updateStatus();
    if (current === 'dashboard') go('dashboard');
  } catch (e) {
    step(i, 'err'); info.innerHTML = `<div class="warn">❌ ${esc(e.message)}<br><small>Vos modifications sont conservées : corrigez le problème puis cliquez à nouveau sur « Publier ».</small></div>`;
  }
  close.hidden = false;
}

/* ---------- Fenêtre modale ---------- */
function modal(...kids) {
  const wide = kids[kids.length - 1] === true; if (wide) kids.pop();
  const b = $('#mbox'); b.className = 'mbox' + (wide ? ' wide' : ''); b.innerHTML = ''; b.append(...kids); $('#modal').hidden = false;
}
function closeModal() { $('#modal').hidden = true; $('#mbox').innerHTML = ''; }

/* ---------- Démarrage ---------- */
function normalize() {
  const d = (o, k, v) => { if (o[k] == null) o[k] = v; };
  ['general', 'accueil', 'club', 'actualites', 'agenda', 'partenaires', 'club500', 'documents', 'contact'].forEach(k => d(S, k, {}));
  d(S.club, 'comite', {}); d(S.club.comite, 'membres', []); d(S.club.comite, 'niveaux', ['Présidence']);
  d(S.actualites, 'articles', []); d(S.agenda, 'evenements', []); d(S.partenaires, 'sponsors', []); d(S.partenaires, 'niveaux', ['Partenaires']);
  d(S.documents, 'fichiers', []); d(S.documents, 'categories', ['Adhésion', 'Chartes']); d(S.contact, 'sujets', ['Autre']);
  (S.pratiques || []).forEach(p => { d(p, 'categories', []); d(p, 'sections', []); });
  const before = JSON.stringify(S);
  GEN.applyDefaults(S);
  (S.pratiques || []).forEach(p => { d(p, 'label', { etoiles: 0, titre: '', texte: '' }); });
  d(S.cfl, 'partenaires', []); d(S.club500, 'groupes', []);
  return before !== JSON.stringify(S);
}
async function init() {
  loadCfg();
  $('#burger').onclick = () => $('#side').classList.toggle('open');
  $('#btnPreview').onclick = () => S && openPreview(PREVIEW_PAGE[current] || (/^p\d$/.test(current) ? S.pratiques[+current[1]].file : 'index.html'));
  $('#btnPublish').onclick = () => S && publish();
  $('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });
  for (const [k, v] of await idb.all()) pending.set(k, v);
  let remote = null, sha = null;
  if (cfg.token && cfg.owner && cfg.repo) {
    try {
      const ref = await gh(`${repoPath()}/git/ref/heads/${encodeURIComponent(cfg.branch)}`); sha = ref.object.sha;
      remote = JSON.parse(await gh(`${repoPath()}/contents/content/site.json?ref=${sha}`, { raw: true, headers: { Accept: 'application/vnd.github.raw+json' } }));
    } catch (e) { toast('Lecture depuis GitHub impossible : ' + e.message, 'err'); }
  }
  if (!remote) { try { remote = await (await fetch('../content/site.json', { cache: 'no-store' })).json(); } catch (e) { remote = null; } }
  let draft = null; try { draft = JSON.parse(localStorage.getItem(LS_DRAFT)); } catch (e) {}
  if (draft && draft.S && (!remote || confirm(`Des modifications non publiées du ${new Date(draft.at).toLocaleString('fr-FR')} ont été retrouvées.\n\nOK : les reprendre\nAnnuler : repartir de la version en ligne`))) {
    S = draft.S; baseSha = draft.baseSha || sha; dirty = true;
  } else {
    if (draft) { localStorage.removeItem(LS_DRAFT); pending.clear(); idb.clear(); }
    S = remote; baseSha = sha;
  }
  if (!S) { $('#main').innerHTML = '<div class="card"><h2>Contenus introuvables</h2><p>Le fichier <code>content/site.json</code> n’a pas pu être chargé. Configurez la connexion GitHub.</p></div>'; renderSettings($('#main')); return; }
  if (normalize()) { dirty = true; toast('Les contenus ont été mis à jour automatiquement. Vérifiez-les puis publiez.', 'ok'); }
  updateStatus();
  go(location.hash.slice(1) || 'dashboard');
}
init();
