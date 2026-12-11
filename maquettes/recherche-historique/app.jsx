const { useState, useMemo, useEffect, useRef } = React;

/* ---------- Référentiels ---------- */
const SALLES = {
  LSM: "La Seine Musicale",
  DOME: "Dôme de Paris",
  PHILHA: "Philharmonie · Grande salle",
  TCE: "Théâtre des Champs-Élysées",
  ACCOR: "Accor Arena",
};
const METHODE = {
  DOME: "Agent IA en relevé assisté sur Ticketmaster : prix affiché, tarif normal et mention « Épuisé » par catégorie (Audit Dôme de Paris).",
  PHILHA: "Relevé manuel assisté de l'agenda public : catégories « Tarif non disponible » comptées comme épuisées, statut affiché par date (Audit Philharmonie).",
  TCE: "Grille officielle publiée sur la fiche du spectacle ; statut par date non encore relevé (Audit TCE).",
  LSM: "Grille et plan de salle de la billetterie La Seine Musicale ; lecture visuelle, sans comptage de sièges (Fiche d'audit LSM).",
};
const norm = (s) => (s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const parse = (s) => { if (!s) return null; const [d, t = "00:00"] = s.split(" "); const [y, m, j] = d.split("-").map(Number); const [h, mi] = t.split(":").map(Number); return new Date(y, m - 1, j, h || 0, mi || 0); };
const fmtD = (s) => { const d = parse(s); if (!d) return "N/D"; return d.toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" }) + (s.length > 10 ? " · " + d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) : ""); };
const num = (k) => Number(String(k).replace(/\D/g, "")) || 0;

/* ---------- Mesures ---------- */
const mesure = (snap) => {
  const cats = snap.cats || [];
  const dispo = cats.filter((c) => c.ep === false);
  const ep = cats.filter((c) => c.ep === true).length;
  const prix = cats.map((c) => c.p).filter((p) => p != null);
  const complet = /attente|^complet|épuisé/i.test(snap.statut || "");
  return {
    nc: cats.length, ep, connu: cats.some((c) => c.ep != null),
    min: prix.length ? Math.min(...prix) : null, max: prix.length ? Math.max(...prix) : null,
    resa: dispo.length ? Math.min(...dispo.map((c) => c.p)) : null, complet,
  };
};
const evolution = (rep, cle) => {
  const ks = Object.keys(rep.releves).sort((a, b) => num(a) - num(b));
  const i = ks.indexOf(cle);
  if (i < 1) return { k: "nm", lib: "Non mesurable (1er relevé)" };
  const a = mesure(rep.releves[ks[i - 1]]), b = mesure(rep.releves[cle]);
  const dEp = b.ep - a.ep;
  if (a.resa == null || b.resa == null) return { k: "nm", lib: "Non mesurable (aucune catégorie en vente)", dEp };
  const d = b.resa - a.resa;
  return { k: d > 0 ? "hausse" : d < 0 ? "baisse" : "stable", lib: `${d > 0 ? "+" : ""}${d} € sur le prix réservable`, d, dEp };
};
const marge = (rep, snap) => {
  const m = mesure(snap);
  if (rep.salle === "PHILHA") {
    if (/attente/i.test(snap.statut || "")) return ["100 % du vendable en ligne", "−5 points (invitations, places bloquées)"];
    if (/derni/i.test(snap.statut || "")) return ["85 à 95 %", "±10 points"];
    if (m.ep > 0) return ["50 à 85 % selon la part de catégories épuisées", "±20 points"];
    return ["moins de 50 %", "non mesurable"];
  }
  if (rep.salle === "LSM") return ["Estimation sur plan de salle", "±10 à 15 points de taux (hypothèse à calibrer) : billets aussi vendus par Fnac Spectacles, contingents Crédit Mutuel et CSE, places PMR vendues hors ligne"];
  if (rep.salle === "DOME") return [`Indice de tension ${m.nc ? (m.ep / m.nc).toFixed(2).replace(".", ",") : "N/D"} (catégories épuisées ÷ catégories)`, "Non chiffrée : le plan Ticketmaster est dessiné en image, seules les catégories épuisées sont lisibles"];
  return ["Non estimé", "Non quantifiable sans stock réel (audit TCE)"];
};

/* ---------- Import d'un relevé ---------- */
const ENTETE_LONG = "releve;horodatage;salle;id;titre;date_heure;categorie;prix;epuise;statut";
const versLong = (reps) => [ENTETE_LONG, ...reps.flatMap((r) => Object.entries(r.releves).flatMap(([k, s]) => s.cats.map((c) => [k, s.h, r.salle, r.id, `"${r.titre.replace(/"/g, "'")}"`, r.date, c.c, c.p ?? "", c.ep == null ? "" : c.ep ? "oui" : "non", s.statut || ""].join(";"))))].join("\n");
const splitCsv = (l) => { const out = []; let cur = "", q = false; for (const ch of l) { if (ch === '"') q = !q; else if (ch === ";" && !q) { out.push(cur); cur = ""; } else cur += ch; } out.push(cur); return out.map((x) => x.trim()); };
function lireCsv(texte, cle, horo) {
  const lignes = texte.split(/\r?\n/).filter((l) => l.trim() && !l.startsWith("#"));
  if (!lignes.length) throw new Error("Fichier vide.");
  const h = splitCsv(lignes[0]).map(norm);
  const out = {};
  if (h.includes("performance_eid")) {
    const ix = (n) => h.indexOf(n);
    lignes.slice(1).forEach((l) => {
      const v = splitCsv(l); const gr = v[ix("grille(*=epuise)")] || ""; const n = Number(v[ix("nb_categories")]);
      let cats;
      if (n > 0) { const vals = gr.split("|"); cats = vals.map((x, i) => ({ c: vals.length === 1 ? "Tarif unique" : `Cat. ${vals.length - i}`, p: Number(x.replace("*", "")), ep: x.endsWith("*") })).reverse(); }
      else cats = [{ c: "Tarif unique", p: /réservé/i.test(gr) ? 11 : Number(gr.replace(/\D/g, "")) || null, ep: false, note: gr }];
      const st = v[ix("statut")] || "";
      out["ph-" + v[ix("performance_eid")]] = { salle: "PHILHA", titre: v[ix("titre")], date: (v[ix("date_heure")] || "").slice(0, 16), snap: { h: horo, src: "Fichier importé (format relevé Philharmonie)", statut: /liste/i.test(st) ? "Liste d'attente" : /derni/i.test(st) ? "Dernières places" : /réservé/i.test(st) ? "Réservé aux moins de 28 ans" : st || null, cats } };
    });
    return out;
  }
  const attendu = ENTETE_LONG.split(";");
  if (!attendu.every((c) => h.includes(c))) throw new Error("En-tête non reconnu. Colonnes attendues : " + ENTETE_LONG + " — ou le format du relevé Philharmonie.");
  const ix = Object.fromEntries(attendu.map((c) => [c, h.indexOf(c)]));
  lignes.slice(1).forEach((l) => {
    const v = splitCsv(l); const id = v[ix.id]; if (!id) return;
    const rel = v[ix.releve] || cle;
    const o = out[id + "|" + rel] || (out[id + "|" + rel] = { id, rel, salle: v[ix.salle], titre: v[ix.titre], date: v[ix.date_heure], snap: { h: v[ix.horodatage] || horo, src: "Fichier importé (format long)", statut: v[ix.statut] || null, cats: [] } });
    const e = norm(v[ix.epuise]);
    o.snap.cats.push({ c: v[ix.categorie], p: v[ix.prix] === "" ? null : Number(v[ix.prix]), ep: e === "" ? null : e === "oui" || e === "true" || e === "1" });
  });
  return out;
}

/* ---------- Badges ---------- */
const B = ({ cls, children, title }) => <span title={title} className={`inline-flex items-center whitespace-nowrap rounded px-1.5 py-0.5 text-[12px] font-semibold leading-tight ${cls}`}>{children}</span>;
const statutB = (s) => !s ? null : /attente|^complet|épuisé/i.test(s) ? <B cls="bg-[var(--ko)] text-white">{s}</B> : /derni/i.test(s) ? <B cls="bg-[var(--lim)] text-white">{s}</B> : <B cls="bg-[var(--unk)] text-white">{s}</B>;
const evoB = (e) => e.k === "hausse" ? <B cls="bg-[var(--ko)] text-white">Hausse {e.d} €</B> : e.k === "baisse" ? <B cls="bg-[var(--ok)] text-white">Baisse {e.d} €</B> : e.k === "stable" ? <B cls="border border-[var(--line)]">Stable</B> : <B cls="border border-dashed border-[var(--unk)] text-[var(--mute)]" title={e.lib}>Non mesurable</B>;

/* ---------- Graphique ---------- */
function Courbe({ rep }) {
  const ks = Object.keys(rep.releves).sort((a, b) => num(a) - num(b));
  const pts = ks.map((k) => ({ k, h: rep.releves[k].h, ...mesure(rep.releves[k]) }));
  const fant = pts.length < 2;
  const X = fant ? [...pts, { k: "t" + (num(ks[ks.length - 1]) + 1), vide: true }] : pts;
  const W = 400, H = 210, L = 44, R = 16, T = 18, Bm = 42;
  const vals = pts.flatMap((p) => [p.resa, p.max]).filter((v) => v != null);
  const top = Math.max(10, Math.ceil((Math.max(...vals, 0) * 1.15) / 10) * 10);
  const x = (i) => L + (X.length === 1 ? 0 : (i * (W - L - R)) / (X.length - 1));
  const y = (v) => T + (1 - v / top) * (H - T - Bm);
  const ligne = (f) => pts.map((p, i) => (p[f] == null ? null : `${x(i)},${y(p[f])}`)).filter(Boolean).join(" ");
  const ticks = [0, top / 2, top];
  return (
    <figure className="m-0">
      <svg viewBox={`0 0 ${W} ${H}`} className="block w-full" role="img" aria-label={`Évolution des prix de ${rep.titre} entre relevés`}>
        {ticks.map((t) => <g key={t}><line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="var(--line)" /><text x={L - 6} y={y(t) + 4} textAnchor="end" fontSize="12" fill="var(--mute)">{Math.round(t)} €</text></g>)}
        {X.map((p, i) => <text key={p.k} x={x(i)} y={H - 22} textAnchor="middle" fontSize="12" fill={p.vide ? "var(--mute)" : "var(--ink)"} fontWeight="600">{p.k}{p.vide ? " · à relever" : ""}</text>)}
        {X.map((p, i) => !p.vide && <text key={"h" + p.k} x={x(i)} y={H - 7} textAnchor="middle" fontSize="11" fill="var(--mute)">{String(p.h).slice(0, 10).split("-").reverse().join("/")}</text>)}
        {fant && <line x1={x(0)} x2={x(1)} y1={y(pts[0].max ?? 0)} y2={y(pts[0].max ?? 0)} stroke="var(--mute)" strokeDasharray="4 5" />}
        <polyline points={ligne("max")} fill="none" stroke="var(--gs)" strokeWidth="2.5" />
        <polyline points={ligne("resa")} fill="none" stroke="var(--lim)" strokeWidth="2.5" />
        {pts.map((p, i) => <g key={"p" + i}>
          {p.max != null && <><circle cx={x(i)} cy={y(p.max)} r="5" fill="var(--gs)" /><text x={x(i) + 9} y={y(p.max) + 4} fontSize="12" fill="var(--ink)" style={{ paintOrder: "stroke", stroke: "var(--bg)", strokeWidth: 4 }}>{p.max} € max</text></>}
          {p.resa != null && <><circle cx={x(i)} cy={y(p.resa)} r="5" fill="var(--lim)" /><text x={x(i) + 9} y={y(p.resa) + 4} fontSize="12" fill="var(--ink)" style={{ paintOrder: "stroke", stroke: "var(--bg)", strokeWidth: 4 }}>{p.resa} € réservable</text></>}
        </g>)}
      </svg>
      <figcaption className="mt-1 text-[13px] text-[var(--mute)]">Bleu : prix facial maximum. Ambre : prix réservable minimum (catégorie la moins chère encore en vente). {fant ? "Un seul relevé : l'évolution apparaîtra dès l'import du relevé suivant." : ""}</figcaption>
      <div className="mt-3 flex flex-wrap gap-4 text-[14px]">
        {pts.map((p) => <div key={p.k}><span className="font-semibold">{p.k}</span> : <span className="num">{p.nc - p.ep}</span> catégorie(s) en vente sur <span className="num">{p.nc}</span>{p.connu ? "" : " (épuisement non relevé)"}</div>)}
      </div>
    </figure>
  );
}

/* ---------- Panneau de détail ---------- */
function Detail({ rep, cle, fermer }) {
  useEffect(() => { const f = (e) => e.key === "Escape" && fermer(); window.addEventListener("keydown", f); return () => window.removeEventListener("keydown", f); }, []);
  const ks = Object.keys(rep.releves).sort((a, b) => num(a) - num(b));
  const noms = [...new Set(ks.flatMap((k) => rep.releves[k].cats.map((c) => c.c)))];
  const snap = rep.releves[cle];
  const [est, mg] = marge(rep, snap);
  return (
    <div className="fixed inset-0 z-30 flex justify-end bg-black/30" onClick={fermer} role="dialog" aria-modal="true" aria-label={`Historique de ${rep.titre}`}>
      <aside className="h-full w-full max-w-[520px] overflow-y-auto bg-[var(--bg)] p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3">
          <div><p className="text-[13px] font-semibold text-[var(--mute)]">{SALLES[rep.salle]} · {fmtD(rep.date)}</p><h2 className="text-[24px] font-bold leading-tight">{rep.titre}</h2></div>
          <button onClick={fermer} autoFocus className="h-11 rounded border border-[var(--line)] px-3 font-semibold">Fermer</button>
        </div>
        <h3 className="mt-4 text-[16px] font-bold">Évolution des prix et disponibilités</h3>
        <Courbe rep={rep} />
        <h3 className="mt-5 text-[16px] font-bold">Détail par catégorie</h3>
        <div className="scroll mt-2">
          <table className="w-full border-collapse text-[14px]">
            <thead><tr className="text-left text-[13px] text-[var(--mute)]"><th className="border-b border-[var(--line)] py-1.5 pr-2">Catégorie</th>{ks.map((k) => <th key={k} className="border-b border-[var(--line)] py-1.5 pr-2 text-right">{k} (€)</th>)}{ks.length > 1 && <th className="border-b border-[var(--line)] py-1.5 text-right">Écart</th>}</tr></thead>
            <tbody>{noms.map((n) => {
              const cs = ks.map((k) => rep.releves[k].cats.find((c) => c.c === n));
              const a = cs[cs.length - 2], b = cs[cs.length - 1];
              return <tr key={n}><td className="border-b border-[var(--line)] py-1.5 pr-2 font-semibold">{n}</td>
                {cs.map((c, i) => <td key={i} className="border-b border-[var(--line)] py-1.5 pr-2 text-right"><span className="num">{c ? (c.p ?? "N/D") : "—"}</span>{c && c.ep && <span className="ml-1 text-[12px] font-semibold text-[var(--ko)]">épuisé</span>}{c && c.aff && <span className="block text-[12px] text-[var(--mute)]">affiché « {c.aff} »</span>}{c && c.note && <span className="block text-[12px] text-[var(--mute)]">{c.note}</span>}</td>)}
                {ks.length > 1 && <td className="border-b border-[var(--line)] py-1.5 text-right num">{a && b && a.p != null && b.p != null ? `${b.p - a.p > 0 ? "+" : ""}${b.p - a.p} €` : "—"}{a && b && a.ep !== b.ep && b.ep != null ? <span className="block text-[12px]">{b.ep ? "s'est épuisée" : "remise en vente"}</span> : null}</td>}
              </tr>;
            })}</tbody>
          </table>
        </div>
        {snap.cats.some((c) => c.det) && <p className="mt-2 text-[13px] text-[var(--mute)]">Tarifs détaillés ({cle}) : {snap.cats.filter((c) => c.det).map((c) => `${c.c} — ${c.det}`).join(" ; ")}.</p>}
        <h3 className="mt-5 text-[16px] font-bold">Remplissage et marge d'erreur</h3>
        <dl className="mt-1 text-[15px]">
          <div className="border-b border-[var(--line)] py-2"><dt className="text-[13px] text-[var(--mute)]">Estimation ({cle})</dt><dd className="m-0">{est}{snap.statut ? ` — statut « ${snap.statut} »` : ""}</dd></div>
          <div className="border-b border-[var(--line)] py-2"><dt className="text-[13px] text-[var(--mute)]">Marge documentée</dt><dd className="m-0">{mg}</dd></div>
        </dl>
        <h3 className="mt-5 text-[16px] font-bold">Source exacte</h3>
        <dl className="mt-1 text-[15px]">
          {ks.map((k) => <div key={k} className="border-b border-[var(--line)] py-2"><dt className="text-[13px] text-[var(--mute)]">{k} · horodatage {rep.releves[k].h}</dt><dd className="m-0 break-words">{/^https?:/.test(rep.releves[k].src) ? <a href={rep.releves[k].src} target="_blank" rel="noopener" className="font-semibold underline">{rep.releves[k].src}</a> : rep.releves[k].src}</dd></div>)}
          <div className="py-2"><dt className="text-[13px] text-[var(--mute)]">Méthode</dt><dd className="m-0">{METHODE[rep.salle] || "Fichier importé"}</dd></div>
        </dl>
      </aside>
    </div>
  );
}

/* ---------- Import ---------- */
function Import({ reps, ajouter }) {
  const [ouvert, setOuvert] = useState(false);
  const [texte, setTexte] = useState("");
  const [cle, setCle] = useState("t2");
  const [horo, setHoro] = useState("");
  const [msg, setMsg] = useState(null);
  const modele = useMemo(() => versLong(reps.slice(0, 3)), [reps]);
  const charger = (e) => { const f = e.target.files?.[0]; if (!f) return; const r = new FileReader(); r.onload = () => setTexte(String(r.result)); r.readAsText(f, "utf-8"); };
  const valider = () => {
    try {
      const now = new Date(); const h = horo || `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")} ${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")} (Paris)`;
      const res = lireCsv(texte, cle, h); const n = ajouter(res, cle);
      setMsg({ ok: true, t: `${n} représentation(s) ajoutée(s) au relevé ${cle}. Rien n'a été écrasé.` }); setTexte("");
    } catch (err) { setMsg({ ok: false, t: err.message }); }
  };
  return (
    <section className="mt-4 rounded border border-[var(--line)] bg-[var(--panel)] p-3">
      <button onClick={() => setOuvert(!ouvert)} aria-expanded={ouvert} className="flex h-11 w-full items-center justify-between text-left text-[16px] font-bold">Ajouter un relevé (t2, t3…) pour mesurer l'évolution <span aria-hidden="true">{ouvert ? "−" : "+"}</span></button>
      {ouvert && <div className="mt-2 grid gap-3">
        <p className="text-[14px]">Formats acceptés : le CSV du relevé Philharmonie (même colonnes que le relevé n°1) ou le format long ci-dessous, une ligne par catégorie. L'import s'ajoute aux relevés existants, dans cette page seulement.</p>
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-[13px] text-[var(--mute)]">Relevé<br /><select id="imp-cle" value={cle} onChange={(e) => setCle(e.target.value)} className="h-11 rounded border border-[var(--line)] bg-[var(--bg)] px-2 text-[16px] text-[var(--ink)]">{["t2", "t3", "t4", "t5"].map((k) => <option key={k}>{k}</option>)}</select></label>
          <label className="text-[13px] text-[var(--mute)]">Horodatage (si absent du fichier)<br /><input id="imp-horo" value={horo} onChange={(e) => setHoro(e.target.value)} placeholder="2026-12-14 11:00 (Paris)" className="h-11 w-[230px] rounded border border-[var(--line)] bg-[var(--bg)] px-2 text-[16px] text-[var(--ink)]" /></label>
          <label className="text-[13px] text-[var(--mute)]">Fichier CSV<br /><input id="imp-file" type="file" accept=".csv,text/csv,text/plain" onChange={charger} className="h-11 text-[14px] text-[var(--ink)]" /></label>
        </div>
        <textarea id="imp-texte" value={texte} onChange={(e) => setTexte(e.target.value)} rows="5" placeholder={ENTETE_LONG} className="w-full rounded border border-[var(--line)] bg-[var(--bg)] p-2 font-mono text-[13px] text-[var(--ink)]"></textarea>
        <div className="flex flex-wrap items-center gap-3">
          <button onClick={valider} disabled={!texte.trim()} className="h-11 rounded bg-[var(--ink)] px-4 font-semibold text-[var(--bg)] disabled:opacity-40">Importer</button>
          {msg && <span role="status" className={`text-[14px] font-semibold ${msg.ok ? "text-[var(--ok)]" : "text-[var(--ko)]"}`}>{msg.t}</span>}
        </div>
        <details><summary className="cursor-pointer text-[14px] font-semibold">Modèle au format long (extrait du relevé t1)</summary><pre className="scroll mt-2 rounded bg-[var(--bg)] p-2 text-[12px]">{modele}</pre></details>
      </div>}
    </section>
  );
}

/* ---------- Spécification ---------- */
function Spec() {
  const S = ({ t, children }) => <section className="mt-6"><h2 className="text-[22px] font-bold">{t}</h2><div className="mt-2 max-w-[860px] space-y-2">{children}</div></section>;
  return (<div>
    <S t="Objet"><p>L'espace « Recherche historique » retrouve tout relevé daté (t1, t2, tn) d'une représentation concurrente et montre comment ses prix et ses disponibilités ont changé d'un relevé à l'autre. Chaque relevé s'ajoute aux précédents ; aucun n'est écrasé.</p></S>
    <S t="Recherche et filtres">
      <ul className="list-disc pl-5">
        <li><b>Recherche</b> : artiste ou spectacle, sans tenir compte des accents ni des majuscules.</li>
        <li><b>Salle</b> : choix multiple. <b>Période</b> : dates de représentation de début et de fin. <b>Relevé</b> : t1, t2… ou tous.</li>
        <li><b>Évolution de prix</b> : hausse, baisse, stable ou non mesurable, calculée sur le prix réservable minimum (catégorie la moins chère encore en vente) entre un relevé et le précédent.</li>
        <li><b>Statut d'épuisement</b> : au moins une catégorie épuisée, complet ou liste d'attente, ou aucune catégorie épuisée.</li>
      </ul>
    </S>
    <S t="Tableau de résultats"><p>Une ligne par représentation et par relevé : relevé, horodatage, salle, spectacle, date de représentation, prix facial minimum et maximum, prix réservable minimum, catégories épuisées, statut affiché, évolution depuis le relevé précédent. Tri par horodatage le plus récent ; 25 lignes par page.</p></S>
    <S t="Panneau de détail">
      <ul className="list-disc pl-5">
        <li>Courbe du prix facial maximum et du prix réservable minimum, relevé par relevé, avec le nombre de catégories encore en vente. Avec un seul relevé, la position du suivant est marquée « à relever ».</li>
        <li>Tableau catégorie par catégorie (Carré Or, Cat. 1 à 4, Diamant…) : prix de chaque relevé, mention « épuisé », prix affiché quand il diffère du tarif normal, écart entre les deux derniers relevés.</li>
        <li>Source exacte de chaque relevé (adresse de la page, horodatage) et méthode de collecte.</li>
        <li>Marge d'erreur documentée par l'audit de la salle : ±10 à 15 points de taux pour La Seine Musicale (contingents Fnac Spectacles, Crédit Mutuel, CSE, PMR hors ligne) ; paliers de la Philharmonie (−5, ±10 ou ±20 points) ; non chiffrée au Dôme (seules les catégories épuisées sont lisibles) ; non quantifiable au TCE.</li>
      </ul>
    </S>
    <S t="Données chargées">
      <ul className="list-disc pl-5">
        <li>Relevé t1 du 9 décembre 2026 : 97 représentations — Dôme de Paris 30 séances et 130 catégories (mémoire de l'agent IA, horodatage UTC), Philharmonie 60 dates de la Grande salle, TCE 5 grilles, La Seine Musicale 2 spectacles.</li>
        <li>Accor Arena : aucun relevé par catégorie dans l'audit. Aucun relevé t2 n'existe encore : le prochain est prévu la semaine du 14 décembre 2026 au Dôme. Les évolutions s'afficheront après son import.</li>
      </ul>
    </S>
    <S t="Sources"><ul className="list-disc pl-5"><li>Audit Dôme de Paris, onglet « Mémoire agent », relevé n°1 du 09/12/2026.</li><li>Relevé n°1 de la Grande salle Pierre Boulez (releve-1_grande-salle_2026-12-09.csv) et audit Philharmonie de Paris (Jessica).</li><li>Audit Théâtre des Champs-Élysées (Myriam Trojette).</li><li>Fiche d'audit La Seine Musicale.</li></ul><p className="text-[14px] text-[var(--mute)]">Maquette et spécification réalisées avec Claude (Anthropic, Claude Opus 5.5) à partir de ces seules sources.</p></S>
  </div>);
}

/* ---------- Application ---------- */
function App() {
  const [vue, setVue] = useState(location.hash === "#specification" ? "spec" : "maquette");
  useEffect(() => { const f = () => setVue(location.hash === "#specification" ? "spec" : "maquette"); window.addEventListener("hashchange", f); return () => window.removeEventListener("hashchange", f); }, []);
  const [reps, setReps] = useState(T1);
  const [q, setQ] = useState("");
  const [salles, setSalles] = useState(new Set(["LSM", "DOME", "PHILHA", "TCE"]));
  const [du, setDu] = useState(""); const [au, setAu] = useState("");
  const [rel, setRel] = useState("Tous");
  const [evo, setEvo] = useState("Toutes");
  const [epu, setEpu] = useState("Tous");
  const [page, setPage] = useState(0);
  const [sel, setSel] = useState(null);

  const cles = useMemo(() => [...new Set(reps.flatMap((r) => Object.keys(r.releves)))].sort((a, b) => num(a) - num(b)), [reps]);
  const lignes = useMemo(() => reps.flatMap((r) => Object.entries(r.releves).map(([k, s]) => ({ r, k, s, m: mesure(s), e: evolution(r, k) }))), [reps]);
  const res = useMemo(() => {
    const nq = norm(q);
    return lignes.filter(({ r, k, s, m, e }) => salles.has(r.salle) && (!nq || norm(r.titre).includes(nq))
      && (!du || r.date.slice(0, 10) >= du) && (!au || r.date.slice(0, 10) <= au) && (rel === "Tous" || k === rel)
      && (evo === "Toutes" || e.k === evo)
      && (epu === "Tous" || (epu === "ep" && (m.ep > 0 || m.complet)) || (epu === "complet" && m.complet) || (epu === "aucune" && m.ep === 0 && !m.complet && m.connu)))
      .sort((a, b) => num(b.k) - num(a.k) || (parse(a.r.date) - parse(b.r.date)));
  }, [lignes, q, salles, du, au, rel, evo, epu]);
  useEffect(() => setPage(0), [q, salles, du, au, rel, evo, epu]);
  const NB = 25, pages = Math.max(1, Math.ceil(res.length / NB)), vis = res.slice(page * NB, page * NB + NB);

  const ajouter = (data, cle) => {
    let n = 0;
    setReps((prev) => {
      const map = new Map(prev.map((r) => [r.id, { ...r, releves: { ...r.releves } }]));
      Object.entries(data).forEach(([key, o]) => {
        const id = o.id || key; const k = o.rel || cle;
        const cur = map.get(id) || { id, salle: o.salle in SALLES ? o.salle : "ACCOR", titre: o.titre, date: o.date, releves: {} };
        if (!cur.releves[k]) { cur.releves[k] = o.snap; n++; }
        map.set(id, cur);
      });
      return [...map.values()];
    });
    return Object.keys(data).length;
  };
  const toggle = (id) => { const s = new Set(salles); s.has(id) ? s.delete(id) : s.add(id); setSalles(s); };
  const reset = () => { setQ(""); setSalles(new Set(["LSM", "DOME", "PHILHA", "TCE"])); setDu(""); setAu(""); setRel("Tous"); setEvo("Toutes"); setEpu("Tous"); };
  const nbEp = res.filter((x) => x.m.ep > 0 || x.m.complet).length;
  const inp = "h-11 rounded border border-[var(--line)] bg-[var(--bg)] px-2 text-[16px] text-[var(--ink)]";

  return (
    <div className="mx-auto max-w-[1240px] px-4 pb-16 pt-5 sm:px-6">
      <nav className="flex flex-wrap items-center gap-2 border-b border-[var(--line)] pb-3" aria-label="Vues">
        <a href="#maquette" className={`rounded px-3 py-2 text-[14px] font-semibold ${vue === "maquette" ? "bg-[var(--ink)] text-[var(--bg)]" : ""}`}>Maquette</a>
        <a href="#specification" className={`rounded px-3 py-2 text-[14px] font-semibold ${vue === "spec" ? "bg-[var(--ink)] text-[var(--bg)]" : ""}`}>Spécification</a>
        <span className="ml-auto text-[13px] text-[var(--mute)]">Relevés chargés : {cles.join(", ")}</span>
      </nav>
      <header className="mt-5">
        <p className="text-[14px] font-semibold text-[var(--mute)]">Recherche historique</p>
        <h1>{lignes.length} relevés horodatés, {lignes.filter((x) => x.m.ep > 0 || x.m.complet).length} avec au moins une catégorie épuisée</h1>
        <p className="mt-2 max-w-[760px] text-[16px] text-[var(--mute)]">{cles.length < 2 ? "Seul le relevé t1 du 9 décembre 2026 existe : les évolutions restent « non mesurables » jusqu'à l'import du relevé suivant, prévu la semaine du 14 décembre." : `Évolutions calculées entre ${cles.join(", ")}.`}</p>
      </header>

      {vue === "spec" ? <Spec /> : (<>
        <section aria-label="Recherche et filtres" className="mt-5 grid gap-3 rounded border border-[var(--line)] p-3">
          <label className="text-[13px] text-[var(--mute)]" htmlFor="q">Artiste ou spectacle</label>
          <input id="q" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="ex. Mäkelä, Roi Soleil, Bach…" className={`${inp} -mt-2 w-full text-[18px]`} />
          <div role="group" aria-label="Salles" className="flex flex-wrap gap-2">
            {Object.entries(SALLES).map(([id, nom]) => <button key={id} onClick={() => toggle(id)} aria-pressed={salles.has(id)} className={`h-9 rounded-full border px-3 text-[13px] font-semibold ${salles.has(id) ? "border-[var(--ink)] bg-[var(--panel)]" : "border-[var(--line)] text-[var(--mute)] line-through"}`}>{nom}</button>)}
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <label className="text-[13px] text-[var(--mute)]">Représentation du<br /><input id="du" type="date" value={du} onChange={(e) => setDu(e.target.value)} className={inp} /></label>
            <label className="text-[13px] text-[var(--mute)]">au<br /><input id="au" type="date" value={au} onChange={(e) => setAu(e.target.value)} className={inp} /></label>
            <label className="text-[13px] text-[var(--mute)]">Relevé<br /><select id="rel" value={rel} onChange={(e) => setRel(e.target.value)} className={inp}><option>Tous</option>{cles.map((k) => <option key={k}>{k}</option>)}</select></label>
            <label className="text-[13px] text-[var(--mute)]">Évolution de prix<br /><select id="evo" value={evo} onChange={(e) => setEvo(e.target.value)} className={inp}><option>Toutes</option><option value="hausse">Hausse</option><option value="baisse">Baisse</option><option value="stable">Stable</option><option value="nm">Non mesurable</option></select></label>
            <label className="text-[13px] text-[var(--mute)]">Statut d'épuisement<br /><select id="epu" value={epu} onChange={(e) => setEpu(e.target.value)} className={inp}><option value="Tous">Tous</option><option value="ep">Au moins une catégorie épuisée</option><option value="complet">Complet ou liste d'attente</option><option value="aucune">Aucune catégorie épuisée</option></select></label>
            <button onClick={reset} className="h-11 rounded border border-[var(--line)] px-3 text-[14px] font-semibold">Réinitialiser</button>
          </div>
        </section>

        <Import reps={reps} ajouter={ajouter} />

        <section aria-label="Résultats" className="mt-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-[22px] font-bold">{res.length} relevé(s) trouvé(s)</h2>
            <p className="text-[14px] text-[var(--mute)]">dont {nbEp} avec catégorie épuisée · prix en € TTC hors frais</p>
          </div>
          <div className="mt-2">
            <table className="stack w-full border-collapse text-[14px]">
              <thead><tr className="text-left text-[13px] text-[var(--mute)]">
                {["Relevé", "Horodatage", "Spectacle", "Représentation", "Prix facial", "Prix réservable", "Épuisées", "Statut", "Évolution", ""].map((h, i) => <th key={i} className={`border-b border-[var(--line)] py-2 pr-2 ${[4, 5, 6].includes(i) ? "text-right" : ""}`}>{h}</th>)}
              </tr></thead>
              <tbody>
                {vis.map(({ r, k, s, m, e }) => (
                  <tr key={r.id + k} className="align-top hover:bg-[var(--panel)]">
                    <td data-l="Relevé" className="border-b border-[var(--line)] py-2 pr-2 font-semibold">{k}</td>
                    <td data-l="Horodatage" className="border-b border-[var(--line)] py-2 pr-2 text-[13px]">{s.h}</td>
                    <td data-l="Spectacle" className="border-b border-[var(--line)] py-2 pr-2"><button onClick={() => setSel({ id: r.id, k })} className="text-left font-semibold underline decoration-[var(--line)] underline-offset-4 hover:decoration-[var(--ink)]">{r.titre}</button><span className="block text-[12px] text-[var(--mute)]">{SALLES[r.salle]}</span></td>
                    <td data-l="Représentation" className="border-b border-[var(--line)] py-2 pr-2 num">{fmtD(r.date)}</td>
                    <td data-l="Prix facial" className="border-b border-[var(--line)] py-2 pr-2 text-right num">{m.min == null ? "N/D" : m.min === m.max ? `${m.min} €` : `${m.min} – ${m.max} €`}</td>
                    <td data-l="Prix réservable" className="border-b border-[var(--line)] py-2 pr-2 text-right num">{m.resa == null ? (m.connu ? "aucun" : "N/D") : `${m.resa} €`}</td>
                    <td data-l="Épuisées" className="border-b border-[var(--line)] py-2 pr-2 text-right num">{m.connu ? `${m.ep} / ${m.nc}` : "N/D"}</td>
                    <td data-l="Statut" className="border-b border-[var(--line)] py-2 pr-2">{statutB(s.statut) || <span className="text-[13px] text-[var(--mute)]">—</span>}</td>
                    <td data-l="Évolution" className="border-b border-[var(--line)] py-2 pr-2">{evoB(e)}</td>
                    <td className="border-b border-[var(--line)] py-2 text-right"><button onClick={() => setSel({ id: r.id, k })} className="h-11 rounded border border-[var(--ink)] px-3 text-[14px] font-semibold hover:bg-[var(--ink)] hover:text-[var(--bg)]">Détail</button></td>
                  </tr>
                ))}
                {res.length === 0 && <tr><td colSpan="10" className="py-6 text-[var(--mute)]">Aucun relevé ne correspond. {evo !== "Toutes" && evo !== "nm" && cles.length < 2 ? "Une évolution demande au moins deux relevés : importez le relevé t2." : ""}</td></tr>}
              </tbody>
            </table>
          </div>
          {pages > 1 && <div className="mt-3 flex items-center gap-2">
            <button onClick={() => setPage(Math.max(0, page - 1))} disabled={page === 0} className="h-11 rounded border border-[var(--line)] px-3 font-semibold disabled:opacity-40">Précédent</button>
            <span className="text-[14px] num">Page {page + 1} sur {pages}</span>
            <button onClick={() => setPage(Math.min(pages - 1, page + 1))} disabled={page >= pages - 1} className="h-11 rounded border border-[var(--line)] px-3 font-semibold disabled:opacity-40">Suivant</button>
          </div>}
        </section>
        {sel && (() => { const rep = reps.find((x) => x.id === sel.id); return rep ? <Detail rep={rep} cle={sel.k} fermer={() => setSel(null)} /> : null; })()}
      </>)}
    </div>
  );
}

ReactDOM.createRoot(document.getElementById("root")).render(<App />);
