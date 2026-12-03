/* OMR Association – extension de l'administration (v7/v8)
   Champs : informations légales du pied de page, établissements partenaires du CFL,
   Club 500 (saison, lien d'adhésion, avantages par groupe, coût net). Chargé après admin.js. */
(function () {
  if (typeof SECTIONS === 'undefined' || typeof F === 'undefined') return;
  const find = id => SECTIONS.find(s => s.id === id);
  const firstImg = list => { const i = list.findIndex(f => f.t === 'image'); return i < 0 ? list.length : i; };

  const gen = find('general');
  if (gen) {
    const o = gen.fields;
    gen.sub = 'Nom, devise et informations légales affichées en bas de chaque page.';
    gen.fields = () => {
      const f = o().filter(x => x.k !== 'general.presentationCourte');
      f.push(F.title('Pied de page (toutes les pages)'),
        F.text('general.rna', 'Numéro RNA', { help: 'Affiché : « Association loi 1901 enregistrée sous le numéro … ».' }),
        F.area('general.presentationCourte', 'Objet de l’association', { rows: 2, md: false }),
        F.area('general.siege', 'Adresse du siège', { rows: 2, md: false }));
      return f;
    };
  }

  const cfl = find('cfl');
  if (cfl) {
    const o = cfl.fields;
    cfl.fields = () => {
      const f = o(); const i = firstImg(f);
      f.splice(i, 0, F.title('Établissements partenaires'),
        F.text('cfl.partenairesTitre', 'Titre'), F.text('cfl.partenairesTexte', 'Texte d’introduction'),
        F.list('cfl.partenaires', 'Établissements', [
          F.text('nom', 'Nom de l’établissement'), F.text('ville', 'Ville (facultatif)'),
          F.sel('type', 'Type', ['Collège', 'Lycée général', 'Lycée professionnel', 'Université', 'École d’ingénieurs', 'École de management', 'Autre']),
          F.text('niveaux', 'Niveaux / filières', { ph: 'Ex. : de la 2nde à la Terminale' }),
          F.strs('atouts', 'Atouts (pastilles jaunes)', { add: 'Ajouter un atout', help: 'Ex. : Internat, Salle de musculation.' })
        ], { label: x => `${x.nom || 'Établissement'}${x.ville ? ' · ' + x.ville : ''}`, add: 'Ajouter un établissement', make: () => ({ nom: '', ville: '', type: 'Lycée général', niveaux: '', atouts: [] }) }));
      return f;
    };
  }

  const c5 = find('club500');
  if (c5) {
    c5.sub = 'Le cercle des membres qui soutiennent l’OMR Association : école de rugby, formation et centre de formation.';
    c5.fields = () => [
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
      F.img('club500.image', 'Photo d’en-tête', { def: DEF.ball })
    ];
  }

  const club = find('club');
  if (club) club.sub = 'Page « Le club » : histoire, valeurs et présidence. Pour réafficher un organigramme complet, ajoutez des membres et des niveaux.';
})();
