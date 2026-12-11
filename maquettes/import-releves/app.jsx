const { useState, useMemo, useEffect, useRef } = React;

/* ---------- Référentiels ---------- */
const GENRES = ["Ciné-concert","Comédie musicale","Conférence","Danse, Ballet","Electro, Techno","Famille, Jeune public","Festival","Gaming","Hard Rock, Metal","Humour","Jazz, Musiques du monde","K-pop","Magie, Illusion","Musique classique","Musique de films","Opéra et oratorio","Pop, Rock","Rap, Hip-Hop, RnB","Reggae","Soul, Funk","Spectacle, Evènement","Variété française","Variété internationale"];
const norm = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[’']/g, "'").trim();
const SALLES = {
  LSM: { nom: "La Seine Musicale", domaines: ["laseinemusicale.com"], regle: "Billetterie propre : plan siège par siège. Lecture visuelle ; la légende des couleurs doit être validée avant tout comptage de sièges." },
  DOME: { nom: "Dôme de Paris", domaines: ["ledomedeparis.com", "ticketmaster.fr"], regle: "Ticketmaster dessine le plan en image (canvas) : la capture est la seule trace du plan. On relève prix et catégories « Épuisé », jamais les API internes." },
  ACCOR: { nom: "Accor Arena", domaines: ["accorarena.com", "ticketmaster.fr"], regle: "Billetterie Ticketnet (Ticketmaster). Relevé manuel assisté uniquement : les mentions légales interdisent la reproduction sans accord écrit." },
  PHILHA: { nom: "Philharmonie de Paris", domaines: ["philharmoniedeparis.fr"], interdits: ["billetterie.philharmoniedeparis.fr"], regle: "Agenda et fiches publics seulement : statuts et catégories épuisées y sont affichés. La billetterie SecuTix n'est jamais capturée." },
  TCE: { nom: "Théâtre des Champs-Élysées", domaines: ["theatrechampselysees.fr"], sensibles: ["billetterie.theatrechampselysees.fr"], regle: "Plan SecuTix observé seulement en session connectée : sa capture est refusée tant qu'il n'est pas vérifié accessible sans compte. Grilles et statuts du site public acceptés." },
};
const LIBELLES = [
  [/^concert symphonique$|^recital piano$|^musique de chambre$|^orchestre$/, "Musique classique", "Élevé"],
  [/^opera( en concert| mis en scene)?$/, "Opéra et oratorio", "Élevé"],
  [/^cine-?concert$/, "Ciné-concert", "Élevé"],
  [/famille/, "Famille, Jeune public", "Élevé"],
  [/^danse$/, "Danse, Ballet", "Élevé"],
  [/^humour$|one man show|one woman show/, "Humour", "Élevé"],
  [/^comedie musicale$/, "Comédie musicale", "Élevé"],
  [/^concert vocal$|^recital vocal$/, "Musique classique", "Moyen"],
  [/^spectacle$/, "Spectacle, Evènement", "Faible"],
];
const MOTS = [[/k-?pop/, "K-pop"], [/symphon|orchestr|philharmoni|quatuor|concerto/, "Musique classique"], [/magie|illusion/, "Magie, Illusion"], [/jazz/, "Jazz, Musiques du monde"], [/cine|film/, "Musique de films"], [/ballet/, "Danse, Ballet"]];

const BASE_ID = new Map(BASE.map((b) => [b.id, b]));
const cleTitre = (salle, titre, date) => `${salle}|${norm(titre)}|${String(date || "").slice(0, 10)}`;
const BASE_TITRE = new Map(BASE.map((b) => [cleTitre(b.salle, b.titre, b.date), b]));

function proposerGenre(lib, titre, ref) {
  if (ref?.g) return { g: ref.g, conf: "Élevé", meth: "Repris du référentiel (représentation connue)" };
  const n = norm(lib);
  const ident = GENRES.find((g) => norm(g) === n);
  if (ident) return { g: ident, conf: "Élevé", meth: "Libellé identique" };
  for (const [re, g, c] of LIBELLES) if (n && re.test(n)) return { g, conf: c, meth: "Genre choisi par l'IA (table de correspondance)" };
  const t = norm(titre);
  for (const [re, g] of MOTS) if (re.test(t)) return { g, conf: "Faible", meth: "Genre choisi par l'IA (mot du titre), à vérifier" };
  return { g: "", conf: "Faible", meth: "À arbitrer par un humain" };
}

/* ---------- Lecture de fichiers ---------- */
const MOIS = { janvier: 1, fevrier: 2, mars: 3, avril: 4, mai: 5, juin: 6, juillet: 7, aout: 8, septembre: 9, octobre: 10, novembre: 11, decembre: 12 };
const isoSeance = (s) => {
  const v = String(s ?? "");
  if (/^\d{4}-\d\d-\d\d/.test(v)) return v.slice(0, 16).replace("T", " ");
  const m = norm(v).match(/(\d{1,2}) ([a-z]+) (\d{4}) a (\d\d):(\d\d)/);
  return m && MOIS[m[2]] ? `${m[3]}-${String(MOIS[m[2]]).padStart(2, "0")}-${m[1].padStart(2, "0")} ${m[4]}:${m[5]}` : v;
};
const splitLigne = (l, sep) => { const o = []; let c = "", q = false; for (const ch of l) { if (ch === '"') q = !q; else if (ch === sep && !q) { o.push(c); c = ""; } else c += ch; } o.push(c); return o.map((x) => x.trim()); };
function lireCSV(t) {
  const lignes = t.split(/\r?\n/).filter((l) => l.trim() && !l.startsWith("#"));
  const sep = (lignes[0].match(/;/g) || []).length >= (lignes[0].match(/,/g) || []).length ? ";" : ",";
  const h = splitLigne(lignes[0], sep);
  return lignes.slice(1).map((l) => { const v = splitLigne(l, sep); return Object.fromEntries(h.map((k, i) => [k, v[i] ?? ""])); });
}
const COLS = {
  id: ["id", "performance_eid", "idseance", "id_seance", "representation_id"],
  titre: ["titre", "spectacle", "title", "nom", "nom_du_spectacle"],
  date: ["date_heure", "seance", "date", "date_seance", "date_du_spectacle"],
  salle: ["salle", "lieu", "venue", "nom_de_la_salle"],
  libelle: ["categorie_site", "genre", "genre_site", "libelle", "genre_affiche"],
  categorie: ["categorie", "categorie_tarif"],
  prix: ["tarif_normal", "prix", "prix_min"],
  epuise: ["epuise", "nb_categories_epuisees"],
  statut: ["statut"],
  horodatage: ["horodatage_utc", "horodatage", "releve_le"],
  url: ["url", "url_source", "source"],
};
const detecter = (cles) => { const n = cles.map((k) => [norm(k).replace(/[^a-z0-9_]/g, "_"), k]); return Object.fromEntries(Object.entries(COLS).map(([c, cands]) => [c, (cands.map((x) => n.find(([a]) => a === x)).find(Boolean) || [])[1] || null])); };
const salleDe = (v, url) => { const n = norm(v); const u = norm(url); if (/seine musicale/.test(n) || u.includes("laseinemusicale")) return "LSM"; if (/dome/.test(n) || u.includes("ledomedeparis")) return "DOME"; if (/accor/.test(n) || u.includes("accorarena")) return "ACCOR"; if (/philharmonie/.test(n) || u.includes("philharmonie")) return "PHILHA"; if (/champs/.test(n) || u.includes("theatrechampselysees")) return "TCE"; return null; };

/* ---------- Petits éléments ---------- */
const lab = "text-[13px] text-[var(--mute)]";
const inp = "h-11 w-full rounded border border-[var(--line)] bg-[var(--bg)] px-2 text-[16px] text-[var(--ink)]";
const B = ({ c, children }) => <span className={`inline-flex items-center whitespace-nowrap rounded px-1.5 py-0.5 text-[12px] font-semibold leading-tight ${c}`}>{children}</span>;
const confB = (c) => c === "Élevé" ? <B c="bg-[var(--ok)] text-white">Élevé</B> : c === "Moyen" ? <B c="bg-[var(--lim)] text-white">Moyen</B> : <B c="bg-[var(--unk)] text-white">Faible</B>;
const ETAT = { doublonFichier: ["Doublon dans le fichier", "bg-[var(--ko)] text-white"], dejaBase: ["Déjà en base (même relevé)", "bg-[var(--ko)] text-white"], nouveauReleve: ["Nouveau relevé d'une représentation connue", "bg-[var(--gs)] text-white"], nouvelle: ["Nouvelle représentation", "border border-[var(--ink)]"] };
const maintenant = () => { const d = new Date(); const p = (x) => String(x).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; };

/* ---------- Zone 1 : captures ---------- */
function ZoneCaptures({ journaliser }) {
  const [img, setImg] = useState(null);
  const [survol, setSurvol] = useState(false);
  const [m, setM] = useState({ salle: "", spectacle: "", seance: "", releve: maintenant(), url: "", type: "Plan de salle interactif" });
  const [conf, setConf] = useState({ publique: false, horsPanier: false, perso: false, sansCompte: false });
  const [etat, setEtat] = useState("attente");
  const [lignes, setLignes] = useState([]);
  const input = useRef(null);
  useEffect(() => () => img && URL.revokeObjectURL(img.url), [img]);
  const prendre = (f) => { if (!f) return; if (!/^image\/(png|jpe?g|webp)$/.test(f.type)) { setImg({ err: "Format refusé : PNG, JPEG ou WebP uniquement." }); return; } setImg({ url: URL.createObjectURL(f), nom: f.name, taille: f.size }); setEtat("attente"); setLignes([]); };
  const reps = BASE.filter((b) => b.salle === m.salle);
  const ref = reps.find((b) => norm(b.titre) === norm(m.spectacle) && (!m.seance || b.date?.slice(0, 10) === m.seance.slice(0, 10))) || reps.find((b) => norm(b.titre) === norm(m.spectacle));
  const S = SALLES[m.salle];
  let host = ""; try { host = m.url ? new URL(m.url).hostname.replace(/^www\./, "") : ""; } catch (e) { host = "invalide"; }
  const urlOk = S && host && host !== "invalide" && S.domaines.some((d) => host === d || host.endsWith("." + d)) && !(S.interdits || []).some((d) => host === d);
  const urlInterdit = S && (S.interdits || []).some((d) => host === d);
  const sensible = S && (S.sensibles || []).some((d) => host === d) && /plan/i.test(m.type);
  const erreurs = [
    !img?.url && "ajouter une capture",
    !m.salle && "choisir la salle", !m.spectacle.trim() && "indiquer le spectacle", !m.seance && "indiquer la séance", !m.releve && "indiquer la date et l'heure du relevé",
    !m.url ? "coller l'URL source" : urlInterdit ? "cette URL est hors du périmètre autorisé (parcours d'achat)" : !urlOk ? `l'URL doit venir de ${S ? S.domaines.join(" ou ") : "la salle choisie"}` : null,
    !conf.publique && "confirmer que la page est publique", !conf.horsPanier && "confirmer que la capture est hors panier", !conf.perso && "confirmer l'absence de données personnelles",
    sensible && !conf.sansCompte && "confirmer que ce plan SecuTix s'ouvre sans compte",
  ].filter(Boolean);
  const extraire = () => {
    setEtat("lecture");
    setTimeout(() => {
      setLignes(ref?.cats?.length ? ref.cats.map((c) => ({ c: c.c, p: c.p ?? "", ep: c.ep == null ? "" : c.ep ? "oui" : "non", conf: c.ep == null ? "Faible" : "Moyen", ok: false })) : [{ c: "", p: "", ep: "", conf: "Faible", ok: false }]);
      setEtat("proposee");
    }, 900);
  };
  const maj = (i, k, v) => setLignes(lignes.map((l, j) => (j === i ? { ...l, [k]: v, ...(k !== "ok" ? { ok: false } : {}) } : l)));
  const toutVerifie = lignes.length > 0 && lignes.every((l) => l.ok && l.c.trim() && l.p !== "");
  const enregistrer = () => {
    journaliser({ type: "Capture", salle: SALLES[m.salle].nom, objet: `${m.spectacle} — séance ${m.seance.replace("T", " ")}`, lignes: lignes.length, releve: m.releve.replace("T", " "), source: m.url, statut: "Validé par un humain", detail: `${m.type} · ${img.nom}` });
    setImg(null); setLignes([]); setEtat("attente"); setConf({ publique: false, horsPanier: false, perso: false, sansCompte: false }); setM({ ...m, spectacle: "", seance: "", url: "", releve: maintenant() });
  };
  return (
    <section aria-label="Import de captures d'écran" className="rounded border border-[var(--line)] p-4">
      <h2 className="text-[22px] font-bold">1. Captures d'écran</h2>
      <p className="text-[14px] text-[var(--mute)]">Plans de salle interactifs, grilles tarifaires, statuts d'agenda. Rien n'est enregistré sans validation humaine ligne par ligne.</p>
      <div className="mt-3 grid gap-4 lg:grid-cols-2">
        <div>
          <div role="button" tabIndex="0" aria-label="Déposer une capture d'écran" onClick={() => input.current.click()} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && input.current.click()}
            onDragOver={(e) => { e.preventDefault(); setSurvol(true); }} onDragLeave={() => setSurvol(false)} onDrop={(e) => { e.preventDefault(); setSurvol(false); prendre(e.dataTransfer.files[0]); }}
            className={`flex min-h-[220px] cursor-pointer flex-col items-center justify-center rounded border-2 border-dashed p-3 text-center ${survol ? "border-[var(--gs)] bg-[var(--panel)]" : "border-[var(--line)]"}`}>
            {img?.url ? <img src={img.url} alt="Aperçu de la capture déposée" className="max-h-[320px] max-w-full rounded" /> : <><p className="text-[16px] font-semibold">Glisser-déposer une capture ici</p><p className="text-[13px] text-[var(--mute)]">ou cliquer pour choisir · PNG, JPEG, WebP</p></>}
            <input ref={input} id="cap-file" type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => prendre(e.target.files[0])} />
          </div>
          {img?.err && <p role="alert" className="mt-2 text-[14px] font-semibold text-[var(--ko)]">{img.err}</p>}
          {img?.nom && <p className="mt-2 text-[13px] text-[var(--mute)]">{img.nom} · {(img.taille / 1024).toFixed(0)} Ko</p>}
          {S && <p className="mt-3 rounded bg-[var(--panel)] p-3 text-[14px]"><b>Règle de collecte — {S.nom}.</b> {S.regle}</p>}
        </div>
        <div className="grid content-start gap-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className={lab}>Salle *<br /><select id="cap-salle" value={m.salle} onChange={(e) => setM({ ...m, salle: e.target.value })} className={inp}><option value="">Choisir…</option>{Object.entries(SALLES).map(([k, s]) => <option key={k} value={k}>{s.nom}</option>)}</select></label>
            <label className={lab}>Type de capture *<br /><select id="cap-type" value={m.type} onChange={(e) => setM({ ...m, type: e.target.value })} className={inp}><option>Plan de salle interactif</option><option>Grille tarifaire</option><option>Statut sur l'agenda</option></select></label>
          </div>
          <label className={lab}>Spectacle *<br /><input id="cap-spectacle" list="cap-liste" value={m.spectacle} onChange={(e) => setM({ ...m, spectacle: e.target.value })} className={inp} placeholder={m.salle ? "Choisir ou saisir" : "Choisir d'abord la salle"} /><datalist id="cap-liste">{[...new Set(reps.map((r) => r.titre))].map((t) => <option key={t} value={t} />)}</datalist></label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className={lab}>Séance (date et heure) *<br /><input id="cap-seance" type="datetime-local" value={m.seance} onChange={(e) => setM({ ...m, seance: e.target.value })} className={inp} /></label>
            <label className={lab}>Relevé fait le *<br /><input id="cap-releve" type="datetime-local" value={m.releve} onChange={(e) => setM({ ...m, releve: e.target.value })} className={inp} /></label>
          </div>
          <label className={lab}>URL source *<br /><input id="cap-url" type="url" value={m.url} onChange={(e) => setM({ ...m, url: e.target.value })} placeholder="https://…" className={inp} /></label>
          {ref && <p className="text-[13px] text-[var(--mute)]">Représentation reconnue dans la base : {ref.titre}, {ref.date}, genre {ref.g}.</p>}
          <fieldset className="grid gap-1 text-[14px]"><legend className={lab}>Conformité *</legend>
            {[["publique", "Page publique, consultée sans être connecté"], ["horsPanier", "Capture prise hors panier et hors paiement, sans réserver de billets"], ["perso", "Aucune donnée personnelle visible (ou masquée avant dépôt)"], ...(sensible ? [["sansCompte", "Ce plan SecuTix s'ouvre sans compte (vérifié dans une fenêtre privée)"]] : [])].map(([k, t]) => <label key={k} className="flex min-h-[32px] items-center gap-2"><input type="checkbox" checked={conf[k]} onChange={(e) => setConf({ ...conf, [k]: e.target.checked })} className="h-5 w-5" />{t}</label>)}
          </fieldset>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button onClick={extraire} disabled={erreurs.length > 0 || etat === "lecture"} className="h-11 rounded bg-[var(--ink)] px-4 font-semibold text-[var(--bg)] disabled:opacity-40">{etat === "lecture" ? "Lecture en cours…" : "Lancer l'extraction assistée"}</button>
        {erreurs.length > 0 && <span className="text-[13px] text-[var(--mute)]">Reste à faire : {erreurs.join(" · ")}.</span>}
      </div>
      {etat === "proposee" && <div className="mt-4">
        <p className="rounded border border-dashed border-[var(--unk)] p-2 text-[13px]"><b>Simulation.</b> {ref?.cats?.length ? `Les valeurs proposées reprennent la grille du relevé de référence de ${ref.titre} pour montrer le flux ; en production, un modèle de vision lit la capture.` : "Aucune grille de référence pour ce spectacle : saisir les catégories lues sur la capture."} Chaque ligne doit être vérifiée contre l'image.</p>
        <div className="scroll mt-2"><table className="w-full min-w-[620px] border-collapse text-[14px]">
          <thead><tr className="text-left text-[13px] text-[var(--mute)]">{["Catégorie", "Prix facial (€)", "Épuisé", "Confiance IA", "Vérifié", ""].map((h) => <th key={h} className="border-b border-[var(--line)] py-1.5 pr-2">{h}</th>)}</tr></thead>
          <tbody>{lignes.map((l, i) => <tr key={i}>
            <td className="border-b border-[var(--line)] py-1 pr-2"><input aria-label={`Catégorie ligne ${i + 1}`} value={l.c} onChange={(e) => maj(i, "c", e.target.value)} className={inp} /></td>
            <td className="border-b border-[var(--line)] py-1 pr-2"><input aria-label={`Prix ligne ${i + 1}`} inputMode="decimal" value={l.p} onChange={(e) => maj(i, "p", e.target.value.replace(/[^\d.,]/g, ""))} className={`${inp} w-[110px]`} /></td>
            <td className="border-b border-[var(--line)] py-1 pr-2"><select aria-label={`Épuisé ligne ${i + 1}`} value={l.ep} onChange={(e) => maj(i, "ep", e.target.value)} className={`${inp} w-[130px]`}><option value="">Non lisible</option><option value="non">Non</option><option value="oui">Oui</option></select></td>
            <td className="border-b border-[var(--line)] py-1 pr-2">{confB(l.conf)}</td>
            <td className="border-b border-[var(--line)] py-1 pr-2"><input type="checkbox" aria-label={`Ligne ${i + 1} vérifiée`} checked={l.ok} onChange={(e) => maj(i, "ok", e.target.checked)} className="h-6 w-6" /></td>
            <td className="border-b border-[var(--line)] py-1"><button onClick={() => setLignes(lignes.filter((_, j) => j !== i))} aria-label={`Supprimer la ligne ${i + 1}`} className="h-11 w-11 rounded border border-[var(--line)]">×</button></td>
          </tr>)}</tbody>
        </table></div>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button onClick={() => setLignes([...lignes, { c: "", p: "", ep: "", conf: "Faible", ok: false }])} className="h-11 rounded border border-[var(--line)] px-3 font-semibold">+ Ligne</button>
          <button onClick={() => setLignes(lignes.map((l) => ({ ...l, ok: true })))} className="h-11 rounded border border-[var(--line)] px-3 font-semibold">Tout cocher après vérification</button>
          <button onClick={enregistrer} disabled={!toutVerifie} className="h-11 rounded bg-[var(--ok)] px-4 font-semibold text-white disabled:opacity-40">Enregistrer le relevé validé</button>
          {!toutVerifie && <span className="text-[13px] text-[var(--mute)]">Chaque ligne doit avoir une catégorie, un prix et être cochée « Vérifié ».</span>}
        </div>
      </div>}
    </section>
  );
}

/* ---------- Zone 2 : données structurées ---------- */
function ZoneDonnees({ journaliser }) {
  const [fichier, setFichier] = useState(null);
  const [brut, setBrut] = useState([]);
  const [err, setErr] = useState(null);
  const [prov, setProv] = useState("");
  const [salleDef, setSalleDef] = useState("");
  const [horo, setHoro] = useState("");
  const [sansDoublons, setSansDoublons] = useState(true);
  const [corr, setCorr] = useState({});
  const [voir, setVoir] = useState(30);

  const charger = (nom, rows, p, s, h) => { setErr(null); setFichier(nom); setBrut(rows); setCorr({}); setVoir(30); if (p) setProv(p); if (s !== undefined) setSalleDef(s); if (h !== undefined) setHoro(h); };
  const lireFichier = (f) => {
    if (!f) return; const ext = f.name.split(".").pop().toLowerCase(); const r = new FileReader();
    r.onerror = () => setErr("Lecture du fichier impossible.");
    if (ext === "xlsx" || ext === "xls") { r.onload = () => { try { const wb = XLSX.read(new Uint8Array(r.result), { type: "array" }); const ws = wb.Sheets[wb.SheetNames[0]]; charger(f.name, XLSX.utils.sheet_to_json(ws, { defval: "" })); } catch (e) { setErr("Classeur illisible : " + e.message); } }; r.readAsArrayBuffer(f); }
    else r.onload = () => { try { const t = String(r.result); if (ext === "json") { const j = JSON.parse(t); const a = Array.isArray(j) ? j : Array.isArray(j.rows) ? j.rows : null; if (!a) throw new Error("le JSON doit être un tableau d'objets"); charger(f.name, a); } else charger(f.name, lireCSV(t)); } catch (e) { setErr("Fichier illisible : " + e.message); } }, r.readAsText(f, "utf-8");
  };
  const map = useMemo(() => (brut.length ? detecter(Object.keys(brut[0])) : null), [brut]);
  const lignes = useMemo(() => {
    if (!map) return [];
    const vus = new Set();
    return brut.map((r, i) => {
      const url = map.url ? r[map.url] : ""; const salle = salleDe(map.salle ? r[map.salle] : "", url) || salleDef || null;
      const titre = map.titre ? String(r[map.titre]) : ""; const date = map.date ? isoSeance(r[map.date]) : "";
      let id = map.id ? String(r[map.id]) : ""; const seance = String(url).match(/idseance\/(\d+)/);
      const rid = seance ? "tm-" + seance[1] : id && salle === "PHILHA" ? "ph-" + id : id;
      const ref = BASE_ID.get(rid) || BASE_TITRE.get(cleTitre(salle, titre, date));
      const h = String(map.horodatage ? r[map.horodatage] : horo).replace("T", " ");
      const cat = map.categorie ? String(r[map.categorie]) : "";
      const cle = `${ref?.id || rid || cleTitre(salle, titre, date)}|${norm(cat)}|${h.slice(0, 10)}`;
      const etat = vus.has(cle) ? "doublonFichier" : ref && h && ref.h === h.slice(0, 10) ? "dejaBase" : ref ? "nouveauReleve" : "nouvelle";
      vus.add(cle);
      const p = proposerGenre(map.libelle ? r[map.libelle] : "", titre, ref);
      const g = corr[i] ?? p.g;
      return { i, salle, titre, date, lib: map.libelle ? r[map.libelle] : "", cat, prix: map.prix ? r[map.prix] : "", ep: map.epuise ? r[map.epuise] : "", statut: map.statut ? r[map.statut] : "", h, etat, ...p, g, corrige: corr[i] != null };
    });
  }, [brut, map, salleDef, horo, corr]);
  const n = (e) => lignes.filter((l) => l.etat === e).length;
  const aImporter = lignes.filter((l) => !sansDoublons || (l.etat !== "doublonFichier" && l.etat !== "dejaBase"));
  const manque = [
    !brut.length && "charger un fichier", !prov && "indiquer la provenance",
    lignes.some((l) => !l.salle) && "choisir la salle par défaut (colonne absente)",
    lignes.some((l) => !l.h || l.h === "undefined") && "indiquer l'horodatage du relevé (colonne absente)",
    aImporter.some((l) => !l.g) && `attribuer un genre aux ${aImporter.filter((l) => !l.g).length} ligne(s) « À arbitrer »`,
    brut.length && !aImporter.length && "aucune ligne à importer hors doublons",
  ].filter(Boolean);
  const importer = () => {
    journaliser({ type: "Données", salle: [...new Set(aImporter.map((l) => SALLES[l.salle]?.nom))].join(", "), objet: fichier, lignes: aImporter.length, releve: aImporter[0]?.h, source: prov, statut: "Validé par un humain", detail: `${lignes.length - aImporter.length} ligne(s) écartée(s) comme doublons ; ${aImporter.filter((l) => /IA/.test(l.meth) && !l.corrige).length} genre(s) choisis par l'IA` });
    setBrut([]); setFichier(null);
  };
  return (
    <section aria-label="Import de données structurées" className="rounded border border-[var(--line)] p-4">
      <h2 className="text-[22px] font-bold">2. Données structurées</h2>
      <p className="text-[14px] text-[var(--mute)]">CSV, Excel ou JSON issus d'un script autorisé ou de l'agent IA. Colonnes reconnues automatiquement, genres rapprochés des 23 genres communs, doublons signalés.</p>
      <div className="mt-3 grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <label onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); lireFichier(e.dataTransfer.files[0]); }} className="flex min-h-[120px] cursor-pointer flex-col items-center justify-center rounded border-2 border-dashed border-[var(--line)] p-3 text-center">
          <span className="text-[16px] font-semibold">{fichier || "Glisser-déposer ou choisir un fichier"}</span><span className="text-[13px] text-[var(--mute)]">.csv · .xlsx · .json</span>
          <input id="data-file" type="file" accept=".csv,.json,.xlsx,.xls,text/csv,application/json" className="sr-only" onChange={(e) => lireFichier(e.target.files[0])} />
        </label>
        <div className="grid content-start gap-2">
          <p className="text-[13px] font-semibold">Fichiers réels pour essayer :</p>
          <button onClick={() => charger("releve-1_grande-salle_2026-12-09.csv", lireCSV(SAMPLE_PH), "Relevé manuel assisté — agenda public de la Philharmonie", "PHILHA", "2026-12-09 12:00")} className="h-11 rounded border border-[var(--ink)] px-3 text-left text-[14px] font-semibold">Relevé Philharmonie, 60 dates (CSV)</button>
          <button onClick={() => charger("memoire-agent-dome_releve-1.json", SAMPLE_DOME, "Agent IA — relevé assisté sur Ticketmaster (Dôme de Paris)", "DOME", "")} className="h-11 rounded border border-[var(--ink)] px-3 text-left text-[14px] font-semibold">Mémoire de l'agent IA du Dôme, 130 catégories (JSON)</button>
        </div>
      </div>
      {err && <p role="alert" className="mt-2 text-[14px] font-semibold text-[var(--ko)]">{err}</p>}
      {brut.length > 0 && <>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <label className={lab}>Provenance *<br /><input id="data-prov" value={prov} onChange={(e) => setProv(e.target.value)} placeholder="Script autorisé, agent IA, relevé manuel…" className={inp} /></label>
          <label className={lab}>Salle par défaut{map.salle ? "" : " *"}<br /><select id="data-salle" value={salleDef} onChange={(e) => setSalleDef(e.target.value)} className={inp}><option value="">Détectée par ligne</option>{Object.entries(SALLES).map(([k, s]) => <option key={k} value={k}>{s.nom}</option>)}</select></label>
          <label className={lab}>Horodatage du relevé{map.horodatage ? " (lu dans le fichier)" : " *"}<br /><input id="data-horo" disabled={!!map.horodatage} value={map.horodatage ? "colonne « " + map.horodatage + " »" : horo} onChange={(e) => setHoro(e.target.value)} placeholder="2026-12-14 11:00" className={inp} /></label>
        </div>
        <div className="mt-3 flex flex-wrap gap-2 text-[13px]">
          <span className="font-semibold">Colonnes reconnues :</span>
          {Object.entries(map).map(([k, v]) => <B key={k} c={v ? "border border-[var(--ok)] text-[var(--ok)]" : "border border-dashed border-[var(--unk)] text-[var(--mute)]"}>{k} {v ? `← ${v}` : "absente"}</B>)}
        </div>
        <div className="mt-3 grid grid-cols-2 gap-px overflow-hidden rounded border border-[var(--line)] bg-[var(--line)] sm:grid-cols-5">
          {[["Lignes lues", lignes.length], ["Doublons dans le fichier", n("doublonFichier")], ["Déjà en base", n("dejaBase")], ["Nouveaux relevés", n("nouveauReleve")], ["Nouvelles représentations", n("nouvelle")]].map(([k, v]) => <div key={k} className="bg-[var(--bg)] p-3"><div className="num text-[26px] font-bold leading-none">{v}</div><div className="mt-1 text-[13px] text-[var(--mute)]">{k}</div></div>)}
        </div>
        <div className="scroll mt-3">
          <table className="w-full min-w-[980px] border-collapse text-[13px]">
            <thead><tr className="text-left text-[12px] text-[var(--mute)]">{["#", "Salle", "Spectacle", "Séance", "Libellé d'origine", "Catégorie / prix", "Genre commun proposé", "Confiance", "Méthode", "Contrôle"].map((h) => <th key={h} className="border-b border-[var(--line)] py-1.5 pr-2">{h}</th>)}</tr></thead>
            <tbody>{lignes.slice(0, voir).map((l) => <tr key={l.i} className={l.etat === "dejaBase" || l.etat === "doublonFichier" ? "opacity-60" : ""}>
              <td className="num border-b border-[var(--line)] py-1 pr-2">{l.i + 1}</td>
              <td className="border-b border-[var(--line)] py-1 pr-2">{SALLES[l.salle]?.nom || <span className="text-[var(--ko)]">?</span>}</td>
              <td className="border-b border-[var(--line)] py-1 pr-2 font-semibold">{l.titre}</td>
              <td className="num border-b border-[var(--line)] py-1 pr-2">{l.date}</td>
              <td className="border-b border-[var(--line)] py-1 pr-2">{l.lib || "—"}</td>
              <td className="border-b border-[var(--line)] py-1 pr-2">{l.cat ? `${l.cat} · ` : ""}{l.prix !== "" ? `${l.prix} €` : ""}{/oui/i.test(l.ep) ? " · épuisé" : ""}</td>
              <td className="border-b border-[var(--line)] py-1 pr-2"><select aria-label={`Genre ligne ${l.i + 1}`} value={l.g} onChange={(e) => setCorr({ ...corr, [l.i]: e.target.value })} className="h-9 w-[190px] rounded border border-[var(--line)] bg-[var(--bg)] px-1 text-[13px] text-[var(--ink)]"><option value="">À arbitrer</option>{GENRES.map((g) => <option key={g}>{g}</option>)}</select></td>
              <td className="border-b border-[var(--line)] py-1 pr-2">{l.corrige ? <B c="bg-[var(--ink)] text-[var(--bg)]">Corrigé</B> : confB(l.conf)}</td>
              <td className="border-b border-[var(--line)] py-1 pr-2 text-[12px]">{l.corrige ? "Choix humain" : l.meth}</td>
              <td className="border-b border-[var(--line)] py-1"><B c={ETAT[l.etat][1]}>{ETAT[l.etat][0]}</B></td>
            </tr>)}</tbody>
          </table>
        </div>
        {lignes.length > voir && <button onClick={() => setVoir(voir + 50)} className="mt-2 h-11 rounded border border-[var(--line)] px-3 text-[14px] font-semibold">Afficher 50 lignes de plus ({lignes.length - voir} restantes)</button>}
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <label className="flex min-h-[44px] items-center gap-2 text-[14px]"><input type="checkbox" checked={sansDoublons} onChange={(e) => setSansDoublons(e.target.checked)} className="h-5 w-5" />Écarter les doublons et les relevés déjà en base</label>
          <button onClick={importer} disabled={manque.length > 0} className="h-11 rounded bg-[var(--ok)] px-4 font-semibold text-white disabled:opacity-40">Importer {aImporter.length} ligne(s) validée(s)</button>
          {manque.length > 0 && <span className="text-[13px] text-[var(--mute)]">Reste à faire : {manque.join(" · ")}.</span>}
        </div>
      </>}
    </section>
  );
}

/* ---------- Spécification ---------- */
function Spec() {
  const S = ({ t, children }) => <section className="mt-6"><h2 className="text-[22px] font-bold">{t}</h2><div className="mt-2 max-w-[860px] space-y-2">{children}</div></section>;
  return (<div>
    <S t="Objet"><p>L'espace « Import » fait entrer dans la base les relevés que le chargé de veille ne peut pas collecter automatiquement : captures de plans de salle (Ticketmaster en canvas, SecuTix) et fichiers produits par un script autorisé ou par l'agent IA. Chaque ligne entre datée, sourcée et validée par un humain ; aucun relevé n'en écrase un autre.</p></S>
    <S t="Zone 1 — Captures d'écran">
      <ul className="list-disc pl-5">
        <li>Glisser-déposer ou sélection d'une image PNG, JPEG ou WebP, avec aperçu.</li>
        <li>Métadonnées obligatoires : salle, type de capture, spectacle (liste des représentations connues ou saisie libre), séance, date et heure du relevé, URL source.</li>
        <li>Contrôle de l'URL : domaine de la salle choisie. Refus de la billetterie SecuTix de la Philharmonie. Pour un plan SecuTix du TCE, case supplémentaire « s'ouvre sans compte », car l'audit ne l'a vu qu'en session connectée.</li>
        <li>Trois confirmations de conformité : page publique, hors panier et paiement, sans donnée personnelle.</li>
        <li>Extraction assistée : propose catégories, prix et mentions « Épuisé » avec un niveau de confiance. Dans cette maquette, elle est simulée à partir de la grille du relevé de référence ; en production, un modèle de vision lit l'image.</li>
        <li>Validation humaine obligatoire : chaque ligne est modifiable et doit être cochée « Vérifié » avant que « Enregistrer » ne s'active.</li>
      </ul>
    </S>
    <S t="Zone 2 — Données structurées">
      <ul className="list-disc pl-5">
        <li>Formats : CSV (séparateur ; ou ,), Excel (.xlsx, première feuille), JSON (tableau d'objets).</li>
        <li>Reconnaissance automatique des colonnes : identifiant, titre, séance, salle, libellé de genre, catégorie, prix, épuisé, statut, horodatage, URL. Les colonnes absentes sont signalées et compensées par des champs du formulaire (salle par défaut, horodatage).</li>
        <li>Rapprochement des genres : genre repris du référentiel si la représentation est connue ; sinon libellé identique à l'un des 23 genres (confiance élevée) ; sinon table de correspondance (« Concert symphonique » → Musique classique, « Opéra en concert » → Opéra et oratorio…) ou mot du titre, marqués « Genre choisi par l'IA » ; sinon « À arbitrer ». Chaque genre se corrige ligne par ligne.</li>
        <li>Doublons : même représentation, même catégorie et même jour de relevé dans le fichier ; ou relevé du même jour déjà en base. Une représentation connue relevée un autre jour devient un nouveau relevé (t2, tn) : c'est l'historique recherché, pas un doublon.</li>
        <li>Import bloqué tant que provenance, salle, horodatage et genres ne sont pas renseignés.</li>
      </ul>
    </S>
    <S t="Essai avec les vrais fichiers">
      <p>Les deux fichiers fournis sont ceux du relevé n°1 du 9 décembre 2026, déjà présents dans la base : leur import est donc presque entièrement signalé « Déjà en base ». C'est le comportement attendu ; un relevé t2 du même format apparaîtrait en « Nouveau relevé ».</p>
    </S>
    <S t="Journal"><p>Chaque import validé s'inscrit dans le journal : type, salle, objet, nombre de lignes, horodatage du relevé, source, statut et détail. Dans cette maquette, le journal vit dans la page et disparaît au rechargement.</p></S>
    <S t="Sources"><ul className="list-disc pl-5"><li>Audit Dôme de Paris : mémoire de l'agent IA (130 catégories), fiche salle, contraintes de collecte.</li><li>Relevé n°1 de la Grande salle Pierre Boulez (CSV) et audit Philharmonie de Paris (Jessica) : billetterie SecuTix hors périmètre.</li><li>Audit Théâtre des Champs-Élysées (Myriam Trojette) : plan SecuTix observé en session connectée, captures à masquer.</li><li>Synthèse finale – Audit Accor Arena (Chris) : billetterie Ticketnet, mentions légales.</li><li>Fiche d'audit La Seine Musicale : plan siège par siège, 23 genres.</li></ul><p className="text-[14px] text-[var(--mute)]">Maquette et spécification réalisées avec Claude (Anthropic, Claude Opus 5.5) à partir de ces seules sources.</p></S>
  </div>);
}

/* ---------- Application ---------- */
function App() {
  const [vue, setVue] = useState(location.hash === "#specification" ? "spec" : "maquette");
  useEffect(() => { const f = () => setVue(location.hash === "#specification" ? "spec" : "maquette"); window.addEventListener("hashchange", f); return () => window.removeEventListener("hashchange", f); }, []);
  const [journal, setJournal] = useState([]);
  const journaliser = (e) => setJournal((j) => [{ ...e, quand: new Date().toLocaleString("fr-FR") }, ...j]);
  return (
    <div className="mx-auto max-w-[1240px] px-4 pb-16 pt-5 sm:px-6">
      <nav className="flex flex-wrap items-center gap-2 border-b border-[var(--line)] pb-3" aria-label="Vues">
        <a href="#maquette" className={`rounded px-3 py-2 text-[14px] font-semibold ${vue === "maquette" ? "bg-[var(--ink)] text-[var(--bg)]" : ""}`}>Maquette</a>
        <a href="#specification" className={`rounded px-3 py-2 text-[14px] font-semibold ${vue === "spec" ? "bg-[var(--ink)] text-[var(--bg)]" : ""}`}>Spécification</a>
        <span className="ml-auto text-[13px] text-[var(--mute)]">Base de référence : {BASE.length} représentations du relevé du 09/12/2026</span>
      </nav>
      <header className="mt-5">
        <p className="text-[14px] font-semibold text-[var(--mute)]">Import de captures d'écran et de données</p>
        <h1>Tout relevé entre daté, sourcé et validé par un humain</h1>
      </header>
      {vue === "spec" ? <Spec /> : (<div className="mt-5 grid gap-5">
        <ZoneCaptures journaliser={journaliser} />
        <ZoneDonnees journaliser={journaliser} />
        <section aria-label="Journal des imports" className="rounded border border-[var(--line)] p-4">
          <h2 className="text-[22px] font-bold">Journal des imports de la session</h2>
          {journal.length === 0 ? <p className="mt-1 text-[14px] text-[var(--mute)]">Aucun import validé pour l'instant.</p> : <div className="scroll mt-2"><table className="w-full min-w-[760px] border-collapse text-[13px]">
            <thead><tr className="text-left text-[12px] text-[var(--mute)]">{["Enregistré le", "Type", "Salle", "Objet", "Lignes", "Relevé du", "Source", "Statut", "Détail"].map((h) => <th key={h} className="border-b border-[var(--line)] py-1.5 pr-2">{h}</th>)}</tr></thead>
            <tbody>{journal.map((e, i) => <tr key={i}>{[e.quand, e.type, e.salle, e.objet, e.lignes, e.releve, e.source, e.statut, e.detail].map((v, j) => <td key={j} className="border-b border-[var(--line)] py-1.5 pr-2 align-top break-words">{v}</td>)}</tr>)}</tbody>
          </table></div>}
        </section>
      </div>)}
    </div>
  );
}

ReactDOM.createRoot(document.getElementById("root")).render(<App />);
