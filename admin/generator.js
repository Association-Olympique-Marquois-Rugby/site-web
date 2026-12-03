/* =====================================================================
   OMR Association – Générateur du site statique (v8)
   Transforme content/site.json en pages HTML.
   Utilisé par l'administration (navigateur) et par tools/build.js (Node).
   ===================================================================== */
(function (g) {
  'use strict';

  const CONTENT_VERSION = 8;
  const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  const MONTHS_S = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  const DAYS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function inline(s) {
    let h = esc(s);
    h = h.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    h = h.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, t, u) => /^(javascript|data):/i.test(u) ? t : `<a href="${u}"${/^https?:/.test(u) ? ' target="_blank" rel="noopener"' : ''}>${t}</a>`);
    return h;
  }
  /* Texte riche simple : paragraphes, listes à puces (« - »), gras, liens */
  const paras = (s, cls) => !s ? '' : String(s).trim().split(/\n\s*\n/).map(p => {
    p = p.trim();
    const ls = p.split('\n');
    if (ls.every(l => /^\s*[-•]\s+/.test(l))) return `<ul${cls ? ` class="${cls}"` : ''}>${ls.map(l => `<li>${inline(l.replace(/^\s*[-•]\s+/, ''))}</li>`).join('')}</ul>`;
    return `<p${cls ? ` class="${cls}"` : ''}>${inline(p).replace(/\n/g, '<br>')}</p>`;
  }).join('');
  const slugify = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'page';
  const dparts = d => { const [y, m, dd] = String(d || '').split('-').map(Number); return { y, m, d: dd }; };
  const fmtDate = d => { if (!d) return ''; const p = dparts(d); return p.m ? `${p.d} ${MONTHS[p.m - 1]} ${p.y}` : d; };
  const fmtTime = t => t ? String(t).replace(':', 'h') : '';
  const timeRange = (a, b) => a ? (b ? `${fmtTime(a)} – ${fmtTime(b)}` : fmtTime(a)) : '';
  const initials = m => ((m.prenom || '').charAt(0) + (m.nom || '').charAt(0)).toUpperCase() || '?';
  const arr = x => Array.isArray(x) ? x : [];
  const clone = o => JSON.parse(JSON.stringify(o));
  const todayISO = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const stars = n => '★'.repeat(Math.max(0, Math.min(5, Number(n) || 0)));

  /* ---------- Contenus par défaut ---------- */
  const PX = i => `https://images.pexels.com/photos/${i}/pexels-photo-${i}.jpeg?auto=compress&cs=tinysrgb&w=1800`;
  const DEFAULTS = {
    labelEdr: {
      etoiles: 3, titre: 'Label École de rugby FFR',
      texte: 'Notre école de rugby est labellisée **3 étoiles** par la Fédération Française de Rugby.\n\nCe label distingue les écoles de rugby qui offrent aux enfants un accueil, un encadrement et un projet éducatif de qualité. Il récompense l’engagement de nos éducateurs et de nos bénévoles.'
    },
    cfl: {
      menu: 'Centre de formation (CFL)', titre: 'Former les joueurs de demain', intro: '', badge: 'Structure labellisée par la FFR', bandeau: 'Viser le plus haut niveau, sans sacrifier ses études',
      image: PX(34085839), image2: PX(19082794), definitionTitre: 'Qu’est-ce qu’un CFL ?', definition: '',
      sourceUrl: 'https://www.ffr.fr/actualites/au-coeur-du-jeu/centres-dentrainement-et-centres-de-formation-labellises-la-jeunesse-a-droit-aux-meilleures-formations',
      sourceLibelle: 'Fédération Française de Rugby – Centres d’entraînement et centres de formation labellisés',
      piliersTitre: 'Deux projets menés de front', piliersTexte: '', piliers: [], filiereTitre: 'Une étape de la filière fédérale', filiereTexte: '',
      filiere: ['Écoles de rugby', 'Centres de suivi moins de 15 ans', 'Centres d’entraînement labellisés (CEL)', 'Centres de formation labellisés (CFL)', 'Centres de formation agréés', 'Académies – Pôles Espoirs', 'Pôles France'],
      omrTitre: 'Le CFL de l’OMR', omrTexte: '', infos: [], partenairesTitre: '', partenairesTexte: '', partenaires: [],
      candidatureTitre: 'Rejoindre le CFL', candidatureTexte: 'Les candidatures sont étudiées chaque saison par l’encadrement du centre de formation.',
      etapes: [
        { titre: 'Prendre contact', texte: 'Écrivez-nous via le formulaire de contact en choisissant le sujet « Centre de formation (CFL) ».' },
        { titre: 'Détection', texte: 'Le joueur est invité à participer à des séances d’entraînement ou à une journée de détection.' },
        { titre: 'Entretien et admission', texte: 'Un entretien avec le joueur et sa famille permet de valider le projet sportif et scolaire.' }
      ]
    },
    cgu: {
      titre: 'Mentions légales & CGU',
      intro: 'Conditions générales d’utilisation, mentions légales et informations sur la protection de vos données personnelles.',
      image: PX(19082794), miseAJour: '',
      articles: [
        { titre: 'Objet', texte: 'Les présentes conditions générales d’utilisation (CGU) encadrent l’accès et l’utilisation du site {{domaine}}, édité par {{nom}}.\n\nToute consultation du site implique l’acceptation sans réserve des présentes CGU.' },
        { titre: 'Éditeur du site', texte: '- **Éditeur** : {{nom}} (Olympique Marcquois Rugby), association régie par la loi du 1er juillet 1901\n- **Siège social** : {{siege}}\n- **Numéro RNA** : {{rna}}\n- **Directeur de la publication** : {{directeur}}\n- **Contact** : [formulaire de contact](contact.html)' },
        { titre: 'Hébergement', texte: 'Le site est hébergé par GitHub Pages, service de GitHub, Inc., 88 Colin P. Kelly Jr. Street, San Francisco, CA 94107, États-Unis.\n\nLe nom de domaine est enregistré auprès de Squarespace Domains.' },
        { titre: 'Accès au site', texte: 'Le site est accessible gratuitement, en principe 24 heures sur 24 et 7 jours sur 7, sauf interruption pour maintenance ou en cas de force majeure.\n\nL’association s’efforce de maintenir le site accessible mais ne peut garantir une disponibilité permanente.' },
        { titre: 'Propriété intellectuelle', texte: 'Le logo, la marque, les textes, les photographies et l’ensemble des contenus du site sont la propriété de l’association ou sont utilisés avec l’autorisation de leurs auteurs.\n\nToute reproduction, représentation ou diffusion, totale ou partielle, sans autorisation écrite préalable de l’association est interdite.\n\nCertaines photographies d’illustration sont issues de banques d’images libres de droits (Pexels, Pixabay, Unsplash).' },
        { titre: 'Droit à l’image', texte: 'Les photographies de licenciés sont publiées avec leur autorisation et, pour les mineurs, avec l’autorisation de leurs représentants légaux.\n\nToute personne peut demander le retrait d’une photographie la représentant en écrivant à l’association via le [formulaire de contact](contact.html). La demande est traitée dans les meilleurs délais.' },
        { titre: 'Données personnelles', texte: '**Responsable du traitement** : {{nom}}, représentée par son président.\n\n**Données collectées** : le site ne collecte des données personnelles que par le formulaire de contact (nom, adresse e-mail, téléphone facultatif, contenu du message).\n\n**Finalité et base légale** : ces données servent uniquement à répondre à votre demande. Leur traitement repose sur votre consentement, exprimé en cochant la case prévue dans le formulaire.\n\n**Destinataires** : les messages sont acheminés par le service tiers FormSubmit, susceptible de traiter les données hors de l’Union européenne, puis reçus par la messagerie de l’association. Les données ne sont ni vendues ni cédées.\n\n**Durée de conservation** : le temps nécessaire au traitement de votre demande, et au maximum trois ans après le dernier échange.\n\n**Vos droits** : conformément au Règlement général sur la protection des données (RGPD) et à la loi « Informatique et Libertés », vous disposez des droits suivants :\n- droit d’accès, de rectification et d’effacement de vos données\n- droit d’opposition et de limitation du traitement\n- droit à la portabilité de vos données\n- droit de retirer votre consentement à tout moment\n\nPour exercer ces droits, contactez l’association via le [formulaire de contact](contact.html). Vous pouvez également introduire une réclamation auprès de la CNIL ([www.cnil.fr](https://www.cnil.fr)).' },
        { titre: 'Cookies et services tiers', texte: 'Le site ne dépose aucun cookie publicitaire ni de mesure d’audience.\n\nPour son affichage, le site fait appel à des services tiers (Google Fonts pour les polices de caractères, banques d’images pour certaines photographies). Ces services peuvent recevoir l’adresse IP du visiteur afin de délivrer les contenus demandés.' },
        { titre: 'Liens externes', texte: 'Le site peut contenir des liens vers des sites tiers (Fédération Française de Rugby, réseaux sociaux, partenaires, plateforme d’adhésion…). L’association n’exerce aucun contrôle sur ces sites et décline toute responsabilité quant à leur contenu.' },
        { titre: 'Responsabilité', texte: 'Les informations publiées (horaires, lieux, événements…) sont fournies à titre indicatif et peuvent évoluer. L’association s’efforce de les tenir à jour mais ne saurait être tenue responsable d’une erreur, d’une omission ou d’une indisponibilité du site.' },
        { titre: 'Modification des CGU', texte: 'L’association peut modifier les présentes CGU à tout moment. La version applicable est celle publiée en ligne à la date de consultation du site.' },
        { titre: 'Droit applicable', texte: 'Les présentes CGU sont régies par le droit français. En cas de litige, une solution amiable sera recherchée avant toute action devant les tribunaux compétents.' }
      ]
    }
  };

  /* ---------- Contenus validés par l'association (v7 + corrections v8) ---------- */
  const C500_GROUPES = [
    { titre: 'Vos avantages de membre', icone: '🏉', items: ['Votre casquette collector CLUB 500', 'Une invitation au barbecue de fin d’année du club, en présence de joueurs', 'Votre carte de membre pour la saison'] }
  ];
  const ECOLE_SUP = 'École partenaire – enseignement supérieur';
  const V7 = {
    general: {
      rna: 'W595010781',
      presentationCourte: 'Promouvoir le rugby amateur, formateur et performance à Marcq-en-Barœul depuis 1971.',
      siege: '137 boulevard Clemenceau\n59700 Marcq-en-Barœul',
      adresse: '137 boulevard Clemenceau\n59700 Marcq-en-Barœul',
      directeurPublication: 'Grégory Delpierre, président'
    },
    comite: {
      titre: 'La présidence', intro: 'L’association est présidée par Grégory Delpierre.', niveaux: ['Présidence'],
      membres: [{ prenom: 'Grégory', nom: 'Delpierre', role: 'Président', niveau: 'Présidence', photo: '' }]
    },
    cfl: {
      intro: 'Le Centre de Formation Labellisé de l’OMR permet à de jeunes joueurs de viser le plus haut niveau de pratique, en menant de front un parcours scolaire, universitaire ou professionnel, avec des établissements partenaires du collège à l’enseignement supérieur.',
      definition: 'Le Centre de Formation Labellisé (CFL) est une structure reconnue par la Fédération Française de Rugby. Il est mis en place par un club évoluant en Nationale et offre à de jeunes joueurs une double formation : une **formation sportive** pour accéder au niveau de pratique le plus compétitif possible, et un **enseignement scolaire, universitaire ou professionnel**.\n\nLa labellisation est délivrée par la Fédération, sur proposition de la Direction Technique Nationale. Elle n’est accordée que si le fonctionnement du centre respecte un cahier des charges de référence, qui impose la recherche de l’excellence dans la formation et le respect des valeurs propres au rugby.\n\nL’ambition : permettre à chaque jeune de **rêver du plus haut niveau**, tout en restant pleinement ancré dans la réalité de ses études et de son avenir professionnel.',
      piliersTexte: 'Au CFL, la formation sportive et la formation scolaire ou professionnelle ne sont jamais opposées : elles sont conçues ensemble, dans un même projet.',
      piliers: [
        { titre: 'La formation sportive', texte: 'Un entraînement structuré et exigeant pour progresser techniquement, physiquement et tactiquement, au contact d’un club évoluant en Nationale.' },
        { titre: 'La réussite scolaire et professionnelle', texte: 'Des établissements partenaires, des emplois du temps compatibles et, selon les cas, un internat pour réussir ses études du collège jusqu’au diplôme.' },
        { titre: 'Les valeurs du rugby', texte: 'Respect, engagement, solidarité : former des joueurs performants, mais aussi des jeunes adultes épanouis et responsables.' }
      ],
      filiereTexte: 'Écoles de rugby, centres de suivi des moins de 15 ans, centres d’entraînement et de formation labellisés, centres agréés, Académies et Pôles : le rugby français s’est structuré pour offrir à chaque jeune une solution à la hauteur de son âge et de son niveau. Le CFL en est une étape clé.',
      omrTexte: 'Le Centre de Formation de l’OMR a pour vocation de permettre à nos jeunes joueurs d’évoluer, à terme, en **équipe première**.\n\nIl s’appuie sur un réseau d’établissements partenaires, du collège à l’enseignement supérieur, pour que chaque joueur puisse concilier entraînement de haut niveau et réussite de son projet scolaire, universitaire ou professionnel.',
      infos: [
        { label: 'Responsable sportif', valeur: 'Geoffrey Cazanave' },
        { label: 'Établissements partenaires', valeur: '6, du collège à l’enseignement supérieur' },
        { label: 'Internat', valeur: 'Collège, lycée général et lycée professionnel' },
        { label: 'Suivi médical', valeur: 'À compléter' }
      ],
      partenairesTitre: 'Nos établissements partenaires',
      partenairesTexte: 'Du collège à l’enseignement supérieur, un parcours complet pour concilier rugby et études.',
      partenaires: [
        { nom: 'Collège Saint-Exupéry', ville: 'Hellemmes', type: 'Collège', niveaux: '3e', atouts: ['Internat'] },
        { nom: 'Lycée Gambetta', ville: 'Tourcoing', type: 'Lycée général', niveaux: 'De la 2nde à la Terminale (voie générale)', atouts: ['Internat'] },
        { nom: 'Lycée professionnel Jacques-Yves Cousteau', ville: 'Wasquehal', type: 'Lycée professionnel', niveaux: 'De la 2nde au BTS', atouts: ['Internat', 'Salle de musculation'] },
        { nom: 'Université de Lille', ville: 'Lille', type: 'Université', niveaux: 'Toutes filières', atouts: [] },
        { nom: 'JUNIA – HEI', ville: '', type: 'École d’ingénieurs', niveaux: ECOLE_SUP, atouts: [] },
        { nom: 'SKEMA Business School', ville: '', type: 'École de management', niveaux: ECOLE_SUP, atouts: [] }
      ]
    },
    club500: {
      titre: 'Club 500', accroche: 'Devenez membre du Club 500', saison: '2026-2027',
      intro: 'Le Club 500 réunit les supporters qui soutiennent concrètement le développement de l’OMR Association : l’école de rugby, la formation et le centre de formation.',
      conceptTitre: 'Pourquoi devenir membre ?',
      concept: '- Vous contribuez au **développement de votre club** et de son association\n- Vous renforcez l’**école de rugby** et la qualité de sa formation\n- Vous permettez à nos enfants de vivre de **belles rencontres et de beaux déplacements** avec de grands clubs français et étrangers\n- Vous soutenez la montée en puissance de notre **Centre de Formation**, qui a vocation à permettre à nos jeunes de jouer à terme en équipe première',
      montant: '500 € / an', optionsMontant: 'Vous pouvez aussi verser 1 000 € ou 1 500 € à la place des 500 € standards.',
      coutNet: '170 €',
      mentionFiscale: 'Vous recevez un reçu fiscal vous permettant de bénéficier d’une **réduction d’impôt de 330 €**, soit un coût annuel net de **170 €** sur la base du versement standard de 500 €.',
      lienAdhesion: 'https://olympique-marcquois-rugby1.sporteasy.net/collections/41594/',
      groupes: C500_GROUPES,
      avantages: [],
      etapes: [
        { titre: 'Versez votre cotisation', texte: '500 € par an (ou 1 000 € / 1 500 €), en ligne via le formulaire d’adhésion.' },
        { titre: 'Recevez votre reçu fiscal', texte: 'Il vous permet de bénéficier d’une réduction d’impôt de 330 € (coût net de 170 € pour 500 €).' },
        { titre: 'Recevez votre carte de membre', texte: 'Et profitez de tous les avantages du Club 500 pendant la saison.' }
      ]
    }
  };

  /* Corrections v8 appliquées aux sites déjà passés en v7 (sans écraser le reste) */
  function patchV8(S) {
    const c5 = S.club500 = S.club500 || {};
    c5.saison = '2026-2027';
    c5.groupes = clone(C500_GROUPES);
    c5.mentionFiscale = V7.club500.mentionFiscale;
    c5.etapes = clone(V7.club500.etapes);
    const cfl = S.cfl = S.cfl || {};
    let infos = arr(cfl.infos).filter(x => !/encadrement sportif|responsable sportif/i.test(x.label || ''));
    infos.unshift({ label: 'Responsable sportif', valeur: 'Geoffrey Cazanave' });
    cfl.infos = infos;
    arr(cfl.partenaires).forEach(p => { if (/junia|hei|skema/i.test(p.nom || '')) { p.ville = ''; p.niveaux = ECOLE_SUP; } });
  }

  /* Complète un site.json existant, sans toucher aux contenus déjà saisis (sauf mises à jour validées) */
  function applyDefaults(S) {
    S.general = S.general || {};
    const G = S.general;
    if (G.domaine == null) G.domaine = 'www.omr-asso.com';
    ['siege', 'rna', 'directeurPublication'].forEach(k => { if (G[k] == null) G[k] = ''; });
    if (!S.cfl) S.cfl = clone(DEFAULTS.cfl);
    if (!S.cgu) { S.cgu = clone(DEFAULTS.cgu); S.cgu.miseAJour = todayISO(); }
    const edr = arr(S.pratiques).find(p => p.id === 'edr');
    if (edr && edr.label === undefined) edr.label = clone(DEFAULTS.labelEdr);
    if (S.contact && Array.isArray(S.contact.sujets) && !S.contact.sujets.some(s => /CFL|formation labellis/i.test(s)))
      S.contact.sujets.splice(Math.max(0, S.contact.sujets.length - 1), 0, 'Centre de formation (CFL)');
    const v = Number(S.contentVersion) || 0;
    if (v < 7) {
      Object.assign(G, V7.general);
      S.club = S.club || {};
      S.club.comite = Object.assign(S.club.comite || {}, clone(V7.comite));
      Object.assign(S.cfl, clone(V7.cfl));
      S.club500 = Object.assign(S.club500 || {}, clone(V7.club500));
      if (S.cgu) S.cgu.miseAJour = todayISO();
    }
    if (v < 8) patchV8(S);
    if (v < CONTENT_VERSION) S.contentVersion = CONTENT_VERSION;
    return S;
  }

  function ensureSlugs(S) {
    const used = new Set();
    arr(S.actualites && S.actualites.articles).forEach(a => {
      let s = a.slug || slugify(a.titre);
      let base = s, i = 2;
      while (used.has(s)) s = `${base}-${i++}`;
      a.slug = s; used.add(s);
    });
  }

  function build(S, opts) {
    opts = opts || {};
    applyDefaults(S);
    const resolve = opts.resolve || (x => x);
    const today = opts.today || todayISO();
    const G = S.general || {};
    const CFL = S.cfl || {};
    const files = {};
    const pr = arr(S.pratiques);
    ensureSlugs(S);
    const articles = arr(S.actualites && S.actualites.articles).slice().sort((a, b) => String(b.date).localeCompare(String(a.date)));
    const events = arr(S.agenda && S.agenda.evenements).slice().sort((a, b) => (String(a.date) + (a.debut || '')).localeCompare(String(b.date) + (b.debut || '')));
    const upcoming = events.filter(e => !e.date || e.date >= today);

    const url = (p, root) => { if (!p) return ''; const r = resolve(p); return /^(https?:|data:|blob:)/.test(r) ? r : root + r; };
    const bg = (p, root) => p ? ` style="background-image:url('${esc(url(p, root))}')"` : '';
    const labelOf = p => p.label && Number(p.label.etoiles) > 0 ? p.label : null;
    const multiline = s => esc(s).replace(/\n/g, '<br>');

    /* ---------- gabarit commun ---------- */
    function layout({ title, active, root, body, desc }) {
      const prActive = pr.some(p => p.id === active) || active === 'cfl';
      const link = (href, label, id) => `<a href="${root}${href}"${id === active ? ' class="active"' : ''}>${esc(label)}</a>`;
      const cflLink = link('cfl.html', CFL.menu || 'Centre de formation', 'cfl');
      const navMain = [
        link('club.html', 'Le club', 'club'),
        `<div class="dd${prActive ? ' active' : ''}"><button class="dd-btn" type="button">Pratiquer <span aria-hidden="true">▾</span></button><div class="dd-menu">${pr.map(p => link(p.file, p.titre, p.id)).join('')}${cflLink}</div></div>`,
        link('actualites.html', 'Actualités', 'actus'),
        link('agenda.html', 'Agenda', 'agenda'),
        link('partenaires.html', 'Partenaires', 'partenaires'),
        link('club-500.html', 'Club 500', 'club500')
      ].join('');
      const navMobile = [link('index.html', 'Accueil', 'home'), link('club.html', 'Le club', 'club'), ...pr.map(p => link(p.file, p.titre, p.id)), cflLink,
        link('actualites.html', 'Actualités', 'actus'), link('agenda.html', 'Agenda', 'agenda'), link('partenaires.html', 'Partenaires', 'partenaires'),
        link('club-500.html', 'Club 500', 'club500'), link('documents.html', 'Documents', 'docs'), link('contact.html', 'Contact', 'contact')].join('');
      const fb = G.facebook ? `<a class="social" href="${esc(G.facebook)}" target="_blank" rel="noopener" aria-label="Facebook">${FB_ICON} Facebook</a>` : '';
      const legal = [G.rna ? `Association loi 1901 enregistrée sous le numéro <b>${esc(G.rna)}</b>` : 'Association loi 1901', G.presentationCourte ? esc(G.presentationCourte) : '', G.siege ? `📍 ${esc(G.siege).replace(/\n/g, ', ')}` : ''].filter(Boolean);
      return `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)} · ${esc(G.nom)}</title>
<meta name="description" content="${esc(desc || `${G.nom} – ${G.devise}`)}">
<meta property="og:title" content="${esc(title)} · ${esc(G.nom)}"><meta property="og:description" content="${esc(desc || G.devise)}">
<link rel="icon" href="${root}assets/logo-omr.png">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Archivo+Black&family=Inter:wght@400;500;700;800;900&display=swap" rel="stylesheet">
<link rel="stylesheet" href="${root}assets/styles.css">
<link rel="stylesheet" href="${root}assets/styles-v7.css">
<script>document.documentElement.classList.add('js')</script>
</head><body>
<header><div class="wrap">
<a class="brand" href="${root}index.html"><img src="${root}assets/logo-omr.png" alt="Logo OMR 1971"><span><b>${esc(G.nom || '').toUpperCase()}</b><small>${esc(G.sousTitre)}</small></span></a>
<nav class="main">${navMain}</nav>
<a class="btn btn-y hcta" href="${root}contact.html">Nous contacter →</a>
<button class="burger" type="button" aria-label="Ouvrir le menu">☰</button>
</div></header>
<div class="mobile">${navMobile}</div>
${body}
<footer><div class="wrap"><div class="fgrid">
<div><img src="${root}assets/logo-omr.png" alt="Logo OMR" class="flogo"><p class="devise">${esc(G.devise)}</p>${fb}</div>
<div><h5>Pratiquer</h5>${pr.map(p => `<a href="${root}${p.file}">${esc(p.titre)}</a>`).join('')}<a href="${root}cfl.html">${esc(CFL.menu || 'Centre de formation')}</a></div>
<div><h5>Le club</h5><a href="${root}club.html">Présentation</a><a href="${root}actualites.html">Actualités</a><a href="${root}agenda.html">Agenda</a><a href="${root}club-500.html">Club 500</a></div>
<div><h5>Infos</h5><a href="${root}documents.html">Documents</a><a href="${root}partenaires.html">Partenaires</a><a href="${root}contact.html">Contact</a></div>
</div>
<div class="flegal">${legal.map(x => `<span>${x}</span>`).join('')}</div>
<div class="fbot"><span>© ${esc(G.nom)} · ${esc(G.sousTitre)}</span><span class="flinks"><a href="${root}cgu.html">Mentions légales & CGU</a><a href="${root}admin/" rel="nofollow">Espace administration</a></span></div>
</div></footer>
<script src="${root}assets/main.js"></script>
</body></html>`;
    }

    const marquee = () => {
      const w = arr(S.accueil && S.accueil.bandeau);
      if (!w.length) return '';
      const items = w.map(x => `<span>${esc(x)}</span><i>✦</i>`).join('');
      return `<div class="marquee" aria-hidden="true"><div>${items.repeat(Math.max(2, Math.ceil(12 / w.length)) * 2)}</div></div>`;
    };
    const hero = ({ img, root, eyebrow, title, lead, extra, small, crumb }) => `
<section class="hero${small ? ' phero' : ''}"><div class="bg"${bg(img, root)}></div><div class="wrap">
${crumb ? `<a class="crumb" href="${root}${crumb[0]}">← ${esc(crumb[1])}</a><br>` : ''}<span class="eyebrow">${esc(eyebrow)}</span>
<h1 class="display">${title}</h1>${lead ? `<p class="lead">${inline(lead)}</p>` : ''}${extra || ''}
</div>${small ? '' : '<div class="scroll">DÉFILER ↓</div>'}</section>${marquee()}`;
    const headBlock = (eyebrow, title, text, dark, right) => `<div class="head"><div><span class="eyebrow${dark ? '' : ' ink'}">${esc(eyebrow)}</span><h2 class="title display">${title}</h2></div>${right || (text ? `<p class="lead2">${inline(text)}</p>` : '')}</div>`;

    /* ---------- cartes réutilisables ---------- */
    const parcoursCard = (p, root, i, cls) => {
      const lb = labelOf(p);
      return `<a class="pcard rv${cls ? ' ' + cls : ''}" href="${root}${p.file}" style="transition-delay:${(i || 0) * 0.12}s"><div class="bg"${bg(p.image, root)}></div><span class="chip">${esc(p.chip)}</span>${lb ? `<span class="lbl" title="${esc(lb.titre)}">${stars(lb.etoiles)} Label FFR</span>` : ''}<div class="in"><div class="num">${String(i + 1).padStart(2, '0')}</div><h3>${esc(p.titre)}</h3><p>${esc(p.resume)}</p><span class="go">Découvrir →</span></div></a>`;
    };
    const eventCard = e => {
      const p = dparts(e.date);
      return `<article class="ev rv" data-date="${esc(e.date)}"><div class="ev-date"><b>${p.d || '?'}</b><span>${p.m ? MONTHS_S[p.m - 1] : ''}</span><small>${p.y || ''}</small></div><div class="ev-body">${e.categorie ? `<span class="ev-cat">${esc(e.categorie)}</span>` : ''}<h3>${esc(e.titre)}</h3><p class="ev-meta">${e.debut ? `<span>🕒 ${timeRange(e.debut, e.fin)}</span>` : ''}${e.lieu ? `<span>📍 ${esc(e.lieu)}</span>` : ''}</p>${e.description ? paras(e.description, 'ev-desc') : ''}</div></article>`;
    };
    const newsCard = (a, root, cls) => `<a class="ncard rv${cls ? ' ' + cls : ''}" href="${root}actualites/${a.slug}.html"><div class="im"${bg(a.image, root)}></div><div class="tx"><span class="cat">${esc(a.categorie)}${a.date ? ` · ${fmtDate(a.date)}` : ''}</span><h3>${esc(a.titre)}</h3>${cls === 'big' && a.resume ? `<p>${esc(a.resume)}</p>` : ''}</div></a>`;
    const noEvents = `<p class="empty">Aucun événement à venir pour le moment. Revenez bientôt !</p>`;
    const c500Link = (C, cls, label) => C.lienAdhesion ? `<a class="btn ${cls}" href="${esc(C.lienAdhesion)}" target="_blank" rel="noopener">${label} →</a>` : `<a class="btn ${cls}" href="contact.html?sujet=club-500">${label} →</a>`;

    function progress(c5) {
      const obj = Number(c5.objectif) || 500, n = Math.max(0, Number(c5.membres) || 0);
      if (!n) return '';
      const pct = Math.min(100, Math.round(n / obj * 100));
      return `<div class="prog"><div class="prog-top"><b>${n}</b><span>membres sur ${obj}</span></div><div class="bar"><i style="width:${Math.max(pct, 2)}%"></i></div></div>`;
    }
    function sponsorCard(x, root) {
      const inner = x.logo ? `<img src="${esc(url(x.logo, root))}" alt="${esc(x.nom)}" loading="lazy">` : `<span>${esc(x.nom)}</span>`;
      return x.url ? `<a class="logo-card" href="${esc(x.url)}" target="_blank" rel="noopener" title="${esc(x.nom)}">${inner}</a>` : `<div class="logo-card" title="${esc(x.nom)}">${inner}</div>`;
    }

    /* ================= ACCUEIL ================= */
    {
      const root = '', A = S.accueil || {}, as = A.association || {};
      const dev = String(G.devise || '');
      const ci = dev.indexOf(',');
      const titleHtml = ci > 0 ? `${esc(dev.slice(0, ci + 1))}<em>${esc(dev.slice(ci + 1).trim())}</em>` : `<em>${esc(dev)}</em>`;
      const stats = arr(A.stats).map(s => `<div class="stat"><strong>${esc(s.valeur)}</strong><span>${esc(s.label)}</span></div>`).join('');
      const vals = arr(as.valeurs).map((v, i) => `<div><b>${i + 1}</b>${esc(v)}</div>`).join('');
      const infos = arr(A.infos).map(x => `<a class="info rv" href="${esc(x.lien)}"><div class="ic">${esc(x.icone)}</div><div class="row"><div><h4>${esc(x.titre)}</h4><small>${esc(x.sousTitre)}</small></div><span>→</span></div></a>`).join('');
      const latest = articles.slice(0, 3);
      const news = latest.length ? `<div class="news">${newsCard(latest[0], root, 'big')}<div class="col">${latest.slice(1).map(a => newsCard(a, root, 'h')).join('')}</div></div>` : '<p class="empty">Les premières actualités arrivent bientôt.</p>';
      const sp = arr(S.partenaires && S.partenaires.sponsors);
      const c5 = S.club500 || {};
      const rj = A.rejoindre || {};
      const body = hero({
        img: A.heroImage, root, eyebrow: G.surTitre, title: titleHtml, lead: A.intro,
        extra: `<div class="ctas"><a class="btn btn-y" href="contact.html">${esc(A.boutonPrincipal || 'Nous rejoindre')} →</a><a class="btn btn-o" href="#parcours">Découvrir nos équipes</a></div><div class="stats">${stats}</div>`
      }) + `
<section class="s" id="association"><div class="wrap split"><div class="rv"><span class="eyebrow ink">Notre association</span><h2 class="title display">${esc(as.titre)}</h2>
${paras(as.texte, 'lead2')}<div class="values">${vals}</div><p style="margin-top:34px"><a class="btn btn-b" href="club.html">Découvrir le club →</a></p></div>
<div class="photo-stack rv"><div class="photo"${bg(as.image, root)}>${as.badge ? `<span class="tag">${esc(as.badge)}</span>` : ''}</div>${as.image2 ? `<div class="photo small"${bg(as.image2, root)}></div>` : ''}</div></div></section>
<section class="s dark" id="parcours"><div class="wrap">${headBlock('Pratiquer à l’OMR', esc(A.parcoursTitre), A.parcoursTexte, true)}
<div class="parcours">${pr.map((p, i) => parcoursCard(p, root, i)).join('')}</div></div></section>
<section class="s" id="agenda"><div class="wrap">${headBlock('Agenda', 'Les prochains<br>rendez-vous', '', false, '<a class="btn btn-b" href="agenda.html">Tout l’agenda →</a>')}
<div class="evlist" data-limit="4">${upcoming.length ? upcoming.slice(0, 6).map(eventCard).join('') : ''}</div>${upcoming.length ? `<div class="evempty" hidden>${noEvents}</div>` : noEvents}</div></section>
<section class="s" id="infos" style="padding-top:0"><div class="wrap">${headBlock('Infos licenciés', 'L’essentiel,<br>sans chercher partout', 'Le point d’entrée pratique pour les familles et les joueurs.')}<div class="infos">${infos}</div></div></section>
<section class="s" id="actualites" style="padding-top:0"><div class="wrap">${headBlock('Vie associative', 'La vie de l’OMR', '', false, '<a class="btn btn-b" href="actualites.html">Toutes les actualités →</a>')}${news}</div></section>
<section class="c500band"><div class="wrap"><div class="c500in rv"><div><span class="eyebrow">${esc(c5.titre || 'Club 500')}${c5.saison ? ' · Saison ' + esc(c5.saison) : ''}</span><h2 class="display">${esc(c5.accroche)}</h2>${c5.coutNet ? `<p class="c500net">${esc(c5.montant)} · <b>coût net ${esc(c5.coutNet)}</b> après réduction d’impôt</p>` : ''}</div><div class="c500side">${progress(c5)}<a class="btn btn-y" href="club-500.html">Découvrir le Club 500 →</a></div></div></div></section>
${sp.length ? `<section class="s" style="padding-bottom:0"><div class="wrap">${headBlock('Ils nous soutiennent', 'Nos partenaires', '', false, '<a class="btn btn-b" href="partenaires.html">Tous nos partenaires →</a>')}<div class="logos">${sp.slice(0, 8).map(x => sponsorCard(x, root)).join('')}</div></div></section>` : ''}
<section class="s" id="rejoindre"><div class="wrap"><div class="join rv"><div class="bg"${bg(rj.image, root)}></div><span class="eyebrow">${esc(G.devise)}</span><h2 class="title display">${multiline(rj.titre)}</h2>
<div class="steps">${arr(rj.etapes).map((e, i) => `<div class="step"><b>${String(i + 1).padStart(2, '0')}</b><h4>${esc(e.titre)}</h4><p>${esc(e.texte)}</p></div>`).join('')}</div>
<a class="btn btn-y" href="contact.html">Contacter l’association →</a></div></div></section>`;
      files['index.html'] = layout({ title: 'Accueil', active: 'home', root, body, desc: `${G.nom} – ${G.devise}. ${G.presentationCourte || ''}` });
    }

    /* ================= LE CLUB ================= */
    {
      const root = '', C = S.club || {}, co = C.comite || {};
      const levels = arr(co.niveaux);
      const members = arr(co.membres).filter(m => m.prenom || m.nom);
      const tiers = levels.map(l => ({ l, m: members.filter(x => x.niveau === l) })).filter(t => t.m.length);
      const other = members.filter(x => !levels.includes(x.niveau));
      if (other.length) tiers.push({ l: 'Membres', m: other });
      const single = members.length === 1;
      const card = (m, lead) => `<div class="org-card${lead ? ' lead' : ''}"><div class="av">${m.photo ? `<img src="${esc(url(m.photo, root))}" alt="">` : esc(initials(m))}</div><b>${esc(m.prenom)} ${esc(m.nom)}</b><span>${esc(m.role)}</span></div>`;
      const org = single ? `<div class="org-tier rv">${card(members[0], true)}</div>` : tiers.map((t, i) => `<div class="org-tier rv"><div class="org-label">${esc(t.l)}</div><div class="org-row">${t.m.map(m => card(m, i === 0)).join('')}</div></div>`).join('<div class="org-link" aria-hidden="true"></div>');
      const vals = arr(S.accueil && S.accueil.association && S.accueil.association.valeurs);
      const body = hero({ img: C.image, root, eyebrow: 'Le club', title: esc(C.titre), lead: C.intro, small: true, crumb: ['index.html', 'Accueil'] }) + `
<section class="s"><div class="wrap split"><div class="rv"><span class="eyebrow ink">Notre histoire</span><h2 class="title display">${esc(C.histoireTitre)}</h2>${paras(C.histoire, 'lead2')}</div>
<div class="photo rv"${bg(C.image2, root)}><span class="tag">Depuis ${esc(G.annee)}</span></div></div></section>
${vals.length ? `<section class="s dark"><div class="wrap">${headBlock('Nos valeurs', 'Ce qui nous rassemble', C.valeursTexte, true)}<div class="vgrid">${vals.map((v, i) => `<div class="vcard rv" style="transition-delay:${i * 0.08}s"><b>${String(i + 1).padStart(2, '0')}</b><h3>${esc(v)}</h3></div>`).join('')}</div></div></section>` : ''}
${members.length ? `<section class="s" id="comite"><div class="wrap">${headBlock('Gouvernance', esc(co.titre || 'Le comité directeur'), co.intro)}<div class="org">${org}</div></div></section>` : ''}`;
      files['club.html'] = layout({ title: 'Le club', active: 'club', root, body, desc: C.intro });
    }

    /* ================= PAGES PRATIQUES ================= */
    pr.forEach(p => {
      const root = '';
      const cats = arr(p.categories);
      const lb = labelOf(p);
      const used = DAYS.filter(d => cats.some(c => arr(c.horaires).some(h => h.jour === d)));
      const anyH = cats.some(c => arr(c.horaires).length);
      const lieuCol = cats.some(c => c.lieu && c.lieu !== p.lieu);
      const cellLieu = c => lieuCol ? `<td class="lieu">${esc(c.lieu || p.lieu || 'À préciser')}</td>` : '';
      let table;
      if (anyH && used.length <= 3) {
        table = `<tr><th>Catégorie</th>${used.map(d => `<th>${d}</th>`).join('')}${lieuCol ? '<th>Lieu</th>' : ''}</tr>` + cats.map(c => `<tr><td>${esc(c.nom)}</td>${used.map(d => { const hs = arr(c.horaires).filter(h => h.jour === d); return hs.length ? `<td>${hs.map(h => timeRange(h.debut, h.fin)).join('<br>')}</td>` : '<td class="none">—</td>'; }).join('')}${cellLieu(c)}</tr>`).join('');
      } else {
        table = `<tr><th>Catégorie</th><th>Créneaux</th>${lieuCol ? '<th>Lieu</th>' : ''}</tr>` + cats.map(c => { const hs = arr(c.horaires); return `<tr><td>${esc(c.nom)}</td>${hs.length ? `<td>${hs.map(h => `${esc(h.jour)} ${timeRange(h.debut, h.fin)}`).join('<br>')}</td>` : '<td class="none">Horaires à venir</td>'}${cellLieu(c)}</tr>`; }).join('');
      }
      const feats = arr(p.sections).map((s, i) => `<div class="fcard rv" style="transition-delay:${(i % 2) * 0.1}s"><span class="n">${String(i + 1).padStart(2, '0')}</span><h3>${esc(s.titre)}</h3>${paras(s.texte)}</div>`).join('');
      const others = pr.filter(o => o.id !== p.id);
      const n = lb ? Number(lb.etoiles) : 0;
      const lbBadge = lb ? `<span class="lbl-badge"><span class="stars">${stars(n)}</span> ${esc(lb.titre)} · ${n} étoile${n > 1 ? 's' : ''}</span>` : '';
      const labelSection = lb ? `<section class="s" style="padding-top:0"><div class="wrap"><div class="labelband rv"><div class="lb-stars" aria-hidden="true">${stars(n)}</div><div><span class="eyebrow">${esc(lb.titre)}</span><h2 class="display">${esc(p.titre)}<br>labellisée ${n} étoile${n > 1 ? 's' : ''}</h2>${paras(lb.texte)}</div></div></div></section>` : '';
      const cflBand = p.id === 'jeunes' ? `<section class="s" style="padding-top:0"><div class="wrap"><a class="cflband rv" href="cfl.html"><div><span class="eyebrow">${esc(CFL.menu || 'Centre de formation')}</span><h2 class="display">${esc(CFL.bandeau)}</h2></div><span class="btn btn-y">Découvrir le CFL →</span></a></div></section>` : '';
      const body = hero({ img: p.image, root, eyebrow: p.surTitre, title: esc(p.heroTitre), lead: p.intro, small: true, crumb: ['index.html', 'Accueil'], extra: `${lbBadge}${p.public ? `<span class="aud">👥 ${esc(p.public)}</span>` : ''}` }) + `
<section class="s"><div class="wrap split"><div class="rv"><span class="eyebrow ink">Les catégories</span><h2 class="title display">À chaque âge<br>son rugby</h2><p class="lead2">Un encadrement, un programme et des objectifs adaptés à chaque groupe.</p><div class="cats">${cats.map(c => `<span>${esc(c.nom)}</span>`).join('')}</div></div>
<div class="photo rv"${bg(p.image2, root)}><span class="tag">${esc(p.surTitre)}</span></div></div></section>
${labelSection}
${feats ? `<section class="s" style="padding-top:0"><div class="wrap"><div class="feat">${feats}</div></div></section>` : ''}
${cflBand}
<section class="s dark" id="planning"><div class="wrap split top"><div class="rv"><span class="eyebrow">Planning</span><h2 class="title display">Les entraînements</h2>
<p class="lead2">${anyH ? 'Les créneaux d’entraînement de la saison, catégorie par catégorie.' : 'Les horaires de la saison seront publiés très prochainement.'}</p>
<p class="lieu-main">📍 Lieu : ${esc(p.lieu || 'à préciser')}</p>
<a class="btn btn-y" href="contact.html?sujet=${slugify(p.titre)}" style="margin-top:20px">Une question ? Nous contacter →</a></div>
<div class="tablewrap rv"><table class="planning">${table}</table></div></div></section>
<section class="s"><div class="wrap">${headBlock('Autres parcours', 'Continuer la visite', '')}<div class="others">${others.map((o) => parcoursCard(o, root, pr.indexOf(o))).join('')}</div></div></section>`;
      files[p.file] = layout({ title: p.titre, active: p.id, root, body, desc: p.intro });
    });

    /* ================= CENTRE DE FORMATION LABELLISÉ ================= */
    {
      const root = '', C = CFL;
      const fil = arr(C.filiere).map((x, i) => `<li class="${/CFL|formation labellis/i.test(x) ? 'on' : ''}"><b>${String(i + 1).padStart(2, '0')}</b><span>${esc(x)}</span></li>`).join('');
      const piliers = arr(C.piliers).map((x, i) => `<div class="vcard rv" style="transition-delay:${i * 0.08}s"><b>${String(i + 1).padStart(2, '0')}</b><h3>${esc(x.titre)}</h3>${paras(x.texte, 'vtext')}</div>`).join('');
      const infos = arr(C.infos).map(x => `<div class="kv"><span>${esc(x.label)}</span><b>${esc(x.valeur)}</b></div>`).join('');
      const etapes = arr(C.etapes).map((e, i) => `<div class="step rv"><b>${String(i + 1).padStart(2, '0')}</b><h4>${esc(e.titre)}</h4><p>${esc(e.texte)}</p></div>`).join('');
      const ICO = { 'Collège': '🏫', 'Lycée général': '🎓', 'Lycée professionnel': '🛠️', 'Université': '🏛️', 'École d’ingénieurs': '⚙️', 'École de management': '💼' };
      const parts = arr(C.partenaires).filter(x => x.nom);
      const partHtml = parts.map((x, i) => `<article class="school rv" style="transition-delay:${(i % 3) * 0.08}s"><div class="school-top"><span class="school-ic">${ICO[x.type] || '🎓'}</span><span class="school-type">${esc(x.type)}</span></div><h3>${esc(x.nom)}</h3>${x.ville ? `<p class="school-city">📍 ${esc(x.ville)}</p>` : ''}${x.niveaux ? `<p class="school-lvl">${esc(x.niveaux)}</p>` : ''}${arr(x.atouts).filter(Boolean).length ? `<div class="school-tags">${arr(x.atouts).filter(Boolean).map(t => `<span>${esc(t)}</span>`).join('')}</div>` : ''}</article>`).join('');
      const body = hero({ img: C.image, root, eyebrow: 'Centre de Formation Labellisé', title: esc(C.titre), lead: C.intro, small: true, crumb: ['index.html', 'Accueil'], extra: C.badge ? `<span class="aud">🏅 ${esc(C.badge)}</span>` : '' }) + `
<section class="s"><div class="wrap split top"><div class="rv"><span class="eyebrow ink">Le CFL</span><h2 class="title display">${esc(C.definitionTitre)}</h2>${paras(C.definition, 'lead2')}
${C.sourceUrl ? `<p class="source">Source : <a href="${esc(C.sourceUrl)}" target="_blank" rel="noopener">${esc(C.sourceLibelle || 'Fédération Française de Rugby')}</a></p>` : ''}</div>
<div class="photo rv"${bg(C.image2, root)}><span class="tag">Sport & études</span></div></div></section>
${piliers ? `<section class="s dark"><div class="wrap">${headBlock('Le double projet', esc(C.piliersTitre), C.piliersTexte, true)}<div class="vgrid v3">${piliers}</div></div></section>` : ''}
${partHtml ? `<section class="s" id="etablissements"><div class="wrap">${headBlock('Sport & études', esc(C.partenairesTitre || 'Nos établissements partenaires'), C.partenairesTexte)}<div class="schools">${partHtml}</div></div></section>` : ''}
<section class="s" style="padding-top:0"><div class="wrap"><div class="cflomr rv"><div><span class="eyebrow">${esc(G.nom)}</span><h2 class="title display">${esc(C.omrTitre)}</h2>${paras(C.omrTexte, 'lead2')}</div>${infos ? `<div class="kvs">${infos}</div>` : ''}</div></div></section>
${fil ? `<section class="s"><div class="wrap split top"><div class="rv"><span class="eyebrow ink">La filière fédérale</span><h2 class="title display">${esc(C.filiereTitre)}</h2>${paras(C.filiereTexte, 'lead2')}</div><ol class="filiere rv">${fil}</ol></div></section>` : ''}
<section class="s" style="padding-top:0"><div class="wrap">${headBlock('Candidater', esc(C.candidatureTitre), C.candidatureTexte, false, '<a class="btn btn-b" href="contact.html?sujet=centre-de-formation-cfl">Nous contacter →</a>')}<div class="steps light">${etapes}</div></div></section>`;
      files['cfl.html'] = layout({ title: C.menu || 'Centre de formation', active: 'cfl', root, body, desc: C.intro });
    }

    /* ================= MENTIONS LÉGALES & CGU ================= */
    {
      const root = '', U = S.cgu || {};
      const vals = { nom: G.nom, siege: (G.siege || '').replace(/\n/g, ', '), rna: G.rna, directeur: G.directeurPublication, email: G.emailContact, domaine: G.domaine, annee: G.annee };
      const tok = s => String(s || '').replace(/\{\{(\w+)\}\}/g, (m, k) => vals[k] ? vals[k] : '[à compléter]');
      const arts = arr(U.articles);
      const toc = arts.map((a, i) => `<a href="#${slugify(a.titre)}">${i + 1}. ${esc(a.titre)}</a>`).join('');
      const body = hero({ img: U.image, root, eyebrow: 'Informations légales', title: esc(U.titre || 'Mentions légales & CGU'), lead: U.intro, small: true, crumb: ['index.html', 'Accueil'] }) + `
<section class="s"><div class="wrap legal"><nav class="toc"><b>Sommaire</b>${toc}</nav>
<article class="prose">${U.miseAJour ? `<p class="maj">Dernière mise à jour : ${fmtDate(U.miseAJour)}</p>` : ''}${arts.map((a, i) => `<h2 id="${slugify(a.titre)}">${i + 1}. ${esc(a.titre)}</h2>${paras(tok(a.texte))}`).join('')}</article></div></section>`;
      files['cgu.html'] = layout({ title: U.titre || 'Mentions légales & CGU', active: 'cgu', root, body, desc: U.intro });
    }

    /* ================= ACTUALITÉS ================= */
    {
      const root = '', AC = S.actualites || {};
      const grid = articles.length ? `<div class="ngrid">${articles.map((a, i) => newsCard(a, root, i === 0 ? 'big wide' : '')).join('')}</div>` : '<p class="empty">Aucune actualité pour le moment.</p>';
      const body = hero({ img: AC.image, root, eyebrow: 'Vie associative', title: 'Actualités', lead: AC.intro, small: true, crumb: ['index.html', 'Accueil'] }) +
        `<section class="s"><div class="wrap">${grid}</div></section>`;
      files['actualites.html'] = layout({ title: 'Actualités', active: 'actus', root, body, desc: AC.intro });
      articles.forEach(a => {
        const r = '../';
        const more = articles.filter(x => x !== a).slice(0, 3);
        const b = `
<section class="hero phero art"><div class="bg"${bg(a.image, r)}></div><div class="wrap"><a class="crumb" href="${r}actualites.html">← Toutes les actualités</a><br>
<span class="eyebrow">${esc(a.categorie)}${a.date ? ' · ' + fmtDate(a.date) : ''}</span><h1 class="display">${esc(a.titre)}</h1>${a.resume ? `<p class="lead">${esc(a.resume)}</p>` : ''}</div></section>
<section class="s"><div class="wrap"><article class="prose">${paras(a.contenu)}</article></div></section>
${more.length ? `<section class="s" style="padding-top:0"><div class="wrap">${headBlock('À lire aussi', 'Autres actualités', '')}<div class="ngrid">${more.map(x => newsCard(x, r)).join('')}</div></div></section>` : ''}`;
        files[`actualites/${a.slug}.html`] = layout({ title: a.titre, active: 'actus', root: r, body: b, desc: a.resume });
      });
    }

    /* ================= AGENDA ================= */
    {
      const root = '', AG = S.agenda || {};
      let html = '', cur = '';
      upcoming.forEach(e => {
        const p = dparts(e.date), key = p.m ? `${MONTHS[p.m - 1]} ${p.y}` : 'Date à préciser';
        if (key !== cur) { html += `${cur ? '</div>' : ''}<h3 class="month" data-month>${esc(key)}</h3><div class="evlist">`; cur = key; }
        html += eventCard(e);
      });
      if (cur) html += '</div>';
      const body = hero({ img: AG.image, root, eyebrow: 'Agenda', title: 'Les rendez-vous<br>à venir', lead: AG.intro, small: true, crumb: ['index.html', 'Accueil'] }) +
        `<section class="s"><div class="wrap agenda">${html}${upcoming.length ? `<div class="evempty" hidden>${noEvents}</div>` : noEvents}</div></section>`;
      files['agenda.html'] = layout({ title: 'Agenda', active: 'agenda', root, body, desc: AG.intro });
    }

    /* ================= PARTENAIRES ================= */
    {
      const root = '', P = S.partenaires || {};
      const sp = arr(P.sponsors), lv = arr(P.niveaux);
      const groups = lv.map(l => ({ l, x: sp.filter(s => s.niveau === l) })).filter(g => g.x.length);
      const rest = sp.filter(s => !lv.includes(s.niveau));
      if (rest.length) groups.push({ l: 'Partenaires', x: rest });
      const body = hero({ img: P.image, root, eyebrow: 'Partenaires', title: esc(P.titre || 'Ils nous soutiennent'), lead: P.intro, small: true, crumb: ['index.html', 'Accueil'] }) + `
<section class="s"><div class="wrap">${groups.map(g => `<div class="pgroup"><h3 class="month">${esc(g.l)}</h3><div class="logos">${g.x.map(s => sponsorCard(s, root)).join('')}</div></div>`).join('') || '<p class="empty">Nos partenaires seront bientôt présentés ici.</p>'}</div></section>
<section class="s" style="padding-top:0"><div class="wrap"><div class="join rv"><div class="bg"${bg(P.imageCta, root)}></div><span class="eyebrow">Devenir partenaire</span><h2 class="title display">Associez votre image<br>à celle de l’OMR</h2>${paras(P.texteCta, 'lead2')}<p style="margin-top:28px"><a class="btn btn-y" href="contact.html?sujet=partenariat">Devenir partenaire →</a></p></div></div></section>`;
      files['partenaires.html'] = layout({ title: 'Partenaires', active: 'partenaires', root, body, desc: P.intro });
    }

    /* ================= CLUB 500 ================= */
    {
      const root = '', C = S.club500 || {};
      const memb = arr(C.listeMembres).filter(Boolean);
      const saison = C.saison ? `Saison ${esc(C.saison)}` : '';
      const groupes = arr(C.groupes).filter(gp => arr(gp.items).filter(Boolean).length);
      const grpHtml = groupes.length ? `<div class="c500grp${groupes.length === 1 ? ' one' : ''}">${groupes.map((gp, i) => `<div class="c500g rv" style="transition-delay:${i * 0.1}s"><div class="c500g-head"><span>${esc(gp.icone || '✦')}</span><h3>${esc(gp.titre)}</h3></div><ul>${arr(gp.items).filter(Boolean).map(it => `<li>${inline(it)}</li>`).join('')}</ul></div>`).join('')}</div>` : '';
      const avHtml = arr(C.avantages).filter(Boolean).length ? `<div class="vgrid">${arr(C.avantages).filter(Boolean).map((v, i) => `<div class="vcard rv" style="transition-delay:${i * 0.08}s"><b>✦</b><h3>${esc(v)}</h3></div>`).join('')}</div>` : '';
      const body = hero({ img: C.image, root, eyebrow: `${C.titre || 'Club 500'}${saison ? ' · ' + saison : ''}`, title: esc(C.accroche), lead: C.intro, small: true, crumb: ['index.html', 'Accueil'], extra: `<div class="ctas">${c500Link(C, 'btn-y', 'Je deviens membre')}</div>` }) + `
<section class="s"><div class="wrap split top"><div class="rv"><span class="eyebrow ink">Notre philosophie</span><h2 class="title display">${esc(C.conceptTitre)}</h2>${paras(C.concept, 'lead2 c500why')}</div>
<div class="c500card rv"><span class="eyebrow">Cotisation annuelle${saison ? ' · ' + saison : ''}</span>${progress(C)}<div class="fee"><small>Versement standard</small><b>${esc(C.montant || 'À définir')}</b>${C.optionsMontant ? `<p class="fee-opt">${esc(C.optionsMontant)}</p>` : ''}</div>${C.coutNet ? `<div class="net"><small>Coût réel après réduction d’impôt</small><b>${esc(C.coutNet)}</b></div>` : ''}${C.mentionFiscale ? `<p class="fisc">${inline(C.mentionFiscale)}</p>` : ''}${c500Link(C, 'btn-y', 'Je deviens membre')}</div></div></section>
${grpHtml || avHtml ? `<section class="s dark"><div class="wrap">${headBlock('Les avantages', 'Être membre,<br>c’est…', '', true)}${grpHtml}${avHtml}</div></section>` : ''}
<section class="s"><div class="wrap">${headBlock('Comment devenir membre ?', 'Rejoindre<br>le Club 500', '', false, c500Link(C, 'btn-b', 'Adhérer en ligne'))}<div class="steps light">${arr(C.etapes).map((e, i) => `<div class="step rv"><b>${String(i + 1).padStart(2, '0')}</b><h4>${esc(e.titre)}</h4><p>${esc(e.texte)}</p></div>`).join('')}</div></div></section>
${memb.length ? `<section class="s" style="padding-top:0"><div class="wrap">${headBlock('Le mur des membres', 'Ils font grandir l’OMR', '')}<div class="wall">${memb.map(m => `<span>${esc(m)}</span>`).join('')}</div></div></section>` : ''}`;
      files['club-500.html'] = layout({ title: C.titre || 'Club 500', active: 'club500', root, body, desc: C.intro });
    }

    /* ================= DOCUMENTS ================= */
    {
      const root = '', D = S.documents || {};
      const docs = arr(D.fichiers).filter(d => d.fichier);
      const cats = arr(D.categories);
      const groups = cats.map(c => ({ c, x: docs.filter(d => d.categorie === c) })).filter(g => g.x.length);
      const rest = docs.filter(d => !cats.includes(d.categorie));
      if (rest.length) groups.push({ c: 'Autres documents', x: rest });
      const body = hero({ img: D.image, root, eyebrow: 'Infos licenciés', title: 'Documents<br>utiles', lead: D.intro, small: true, crumb: ['index.html', 'Accueil'] }) + `
<section class="s"><div class="wrap">${groups.map(g => `<div class="pgroup"><h3 class="month">${esc(g.c)}</h3><div class="docs">${g.x.map(d => `<a class="doc rv" href="${esc(url(d.fichier, root))}" target="_blank" rel="noopener"><div class="pdf">PDF</div><div><h4>${esc(d.titre)}</h4>${d.description ? `<p>${esc(d.description)}</p>` : ''}<span class="go">Télécharger →</span></div></a>`).join('')}</div></div>`).join('') || '<p class="empty">Aucun document disponible pour le moment.</p>'}</div></section>`;
      files['documents.html'] = layout({ title: 'Documents', active: 'docs', root, body, desc: D.intro });
    }

    /* ================= CONTACT ================= */
    {
      const root = '', CT = S.contact || {};
      const on = !!(G.emailFormulaire && /@/.test(G.emailFormulaire));
      const opts2 = arr(CT.sujets).map(s => `<option value="${esc(s)}" data-key="${slugify(s)}">${esc(s)}</option>`).join('');
      const form = `<form class="cform rv" action="${on ? 'https://formsubmit.co/' + esc(G.emailFormulaire) : '#'}" method="POST">
${on ? '' : '<div class="notice">Le formulaire de contact sera activé très prochainement.</div>'}
<fieldset${on ? '' : ' disabled'}>
<input type="hidden" name="_subject" value="Nouveau message depuis le site ${esc(G.nom)}">
<input type="hidden" name="_template" value="table">
<input type="hidden" name="_next" value="" data-next="merci.html">
<input type="text" name="_honey" class="hp" tabindex="-1" autocomplete="off">
<div class="frow"><label>Nom et prénom *<input name="Nom" required></label><label>E-mail *<input type="email" name="email" required></label></div>
<div class="frow"><label>Téléphone<input name="Téléphone" type="tel"></label><label>Sujet<select name="Sujet">${opts2}</select></label></div>
<label>Message *<textarea name="Message" rows="6" required></textarea></label>
<label class="chk"><input type="checkbox" required> <span>J’accepte que mes données soient utilisées par l’association pour répondre à ma demande (<a href="cgu.html#donnees-personnelles">en savoir plus</a>).</span></label>
<button class="btn btn-y" type="submit">Envoyer le message →</button>
</fieldset></form>`;
      const side = `<div class="cside rv"><h3>Nos coordonnées</h3>${G.adresse ? `<p>📍 ${multiline(G.adresse)}</p>` : ''}${G.emailContact ? `<p>✉️ <a href="mailto:${esc(G.emailContact)}">${esc(G.emailContact)}</a></p>` : ''}${G.facebook ? `<p><a class="social" href="${esc(G.facebook)}" target="_blank" rel="noopener">${FB_ICON} ${esc(G.facebookLibelle || 'Facebook')}</a></p>` : ''}${paras(CT.complement)}</div>`;
      const body = hero({ img: CT.image, root, eyebrow: 'Contact', title: 'Écrivez-nous', lead: CT.intro, small: true, crumb: ['index.html', 'Accueil'] }) +
        `<section class="s"><div class="wrap csplit">${form}${side}</div></section>`;
      files['contact.html'] = layout({ title: 'Contact', active: 'contact', root, body, desc: CT.intro });
      files['merci.html'] = layout({
        title: 'Message envoyé', active: '', root, desc: 'Merci pour votre message',
        body: hero({ img: CT.image, root, eyebrow: 'Message envoyé', title: 'Merci !', lead: 'Votre message a bien été transmis à l’association. Nous vous répondrons dans les meilleurs délais.', small: true, extra: '<div class="ctas"><a class="btn btn-y" href="index.html">Retour à l’accueil →</a></div>' })
      });
    }
    return files;
  }

  const FB_ICON = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M22 12a10 10 0 1 0-11.6 9.9v-7H7.9V12h2.5V9.8c0-2.5 1.5-3.9 3.8-3.9 1.1 0 2.2.2 2.2.2v2.5h-1.3c-1.2 0-1.6.8-1.6 1.6V12h2.8l-.4 2.9h-2.4v7A10 10 0 0 0 22 12"/></svg>';

  const api = { build, slugify, ensureSlugs, applyDefaults, DEFAULTS, DAYS, fmtDate, CONTENT_VERSION };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  g.OMRGenerator = api;
})(typeof window !== 'undefined' ? window : globalThis);
