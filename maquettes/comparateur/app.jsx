const { useState, useMemo, useEffect } = React;

const SALLE_NOM = { LSM: "La Seine Musicale", DOME: "Dôme de Paris", ACCOR: "Accor Arena", PHILHA: "Philharmonie de Paris", TCE: "Théâtre des Champs-Élysées" };
const ORDRE = ["LSM", "DOME", "ACCOR", "PHILHA", "TCE"];
const parse = (s) => { if (!s) return null; const [d, t = "00:00"] = s.split(" "); const [y, m, j] = d.split("-").map(Number); const [h, mi] = t.split(":").map(Number); return new Date(y, m - 1, j, h || 0, mi || 0); };
const fmtD = (s) => { const d = parse(s); if (!d) return "—"; return d.toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" }) + (s.length > 10 ? " · " + d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) : ""); };
const eur = (v) => v == null ? "N/D" : `${Number.isInteger(v) ? v : v.toFixed(1).replace(".", ",")} €`;
const pct = (v) => v == null ? "N/D" : `${Math.round(v * 100)} %`;
const signe = (v, u = " €") => v == null ? "N/D" : `${v > 0 ? "+" : v < 0 ? "−" : "±"}${Math.abs(Math.round(v))}${u}`;
const PREMIUM = /carr[ée] or|prestige|premium|diamant|c(œ|oe)ur d'orchestre|^or$|cat\. or/i;

const mesurer = (s) => {
  const c = (s.cats || []).filter((x) => x.p != null);
  if (!c.length) return { nc: 0 };
  const p = c.map((x) => x.p).sort((a, b) => a - b);
  const med = p.length % 2 ? p[(p.length - 1) / 2] : (p[p.length / 2 - 1] + p[p.length / 2]) / 2;
  const dispo = c.filter((x) => x.ep === false);
  const haut = [...c].sort((a, b) => b.p - a.p)[0];
  const prem = c.filter((x) => PREMIUM.test(x.c)).sort((a, b) => b.p - a.p)[0];
  const ep = c.filter((x) => x.ep === true).length;
  const basse = [...c].sort((a, b) => a.p - b.p)[0];
  return { nc: c.length, min: p[0], max: p[p.length - 1], med, resa: dispo.length ? Math.min(...dispo.map((x) => x.p)) : null, connu: c.some((x) => x.ep != null), ep, tension: c.some((x) => x.ep != null) ? ep / c.length : null, haut, prem, basseEp: basse.ep === true, promoAff: c.filter((x) => x.aff) };
};

const PRESETS = [
  { lib: "Grande Seine face au Dôme et à l'Accor Arena", ids: ["lsm-7598", "Le Roi Soleil", "accor-ref"] },
  { lib: "Auditorium face à la Philharmonie et au TCE, le 12 décembre", ids: ["lsm-6876", "Jordi Savall / Antonio Vivaldi", "tce-2"] },
];
const trouver = (k) => SPECS.find((s) => s.id === k) || SPECS.find((s) => s.titre === k);

/* ---------- Sélecteur ---------- */
function Selecteur({ i, val, set, retirer, peutRetirer }) {
  const groupes = ORDRE.map((sl) => [sl, SPECS.filter((s) => s.salle === sl).sort((a, b) => (a.date || "").localeCompare(b.date || ""))]);
  return (
    <div className="flex min-w-0 flex-1 basis-[220px] items-end gap-2">
      <label className="min-w-0 flex-1 text-[13px] text-[var(--mute)]">Spectacle {i + 1}{i === 0 ? " (référence)" : ""}<br />
        <select id={`sel-${i}`} value={val} onChange={(e) => set(e.target.value)} className="h-11 w-full rounded border border-[var(--line)] bg-[var(--bg)] px-2 text-[16px] text-[var(--ink)]">
          {groupes.map(([sl, l]) => <optgroup key={sl} label={SALLE_NOM[sl]}>{l.map((s) => <option key={s.id} value={s.id}>{s.date ? `${s.titre} — ${fmtD(s.date.slice(0, 10))}` : s.titre}</option>)}</optgroup>)}
        </select>
      </label>
      {peutRetirer && <button onClick={retirer} aria-label={`Retirer le spectacle ${i + 1}`} className="h-11 w-11 flex-none rounded border border-[var(--line)] text-[20px] leading-none">×</button>}
    </div>
  );
}

/* ---------- Graphique des fourchettes ---------- */
function Fourchettes({ cols }) {
  const top = Math.max(20, ...cols.map((c) => c.m.max || 0));
  const echelle = Math.ceil((top * 1.08) / 20) * 20;
  const x = (v) => `${(v / echelle) * 100}%`;
  const ticks = [0, echelle / 4, echelle / 2, (3 * echelle) / 4, echelle];
  return (
    <figure className="m-0">
      <div className="grid grid-cols-[minmax(0,180px)_minmax(0,1fr)] gap-x-3 gap-y-4 sm:grid-cols-[minmax(0,240px)_minmax(0,1fr)]">
        {cols.map((c, i) => (
          <React.Fragment key={c.s.id + i}>
            <div className="text-[14px] font-semibold leading-tight">{c.s.titre}<span className="block text-[12px] font-normal text-[var(--mute)]">{c.s.lieu}</span></div>
            <div className="relative h-12">
              {ticks.map((t) => <div key={t} className="absolute inset-y-0 border-l border-[var(--line)]" style={{ left: x(t) }} aria-hidden="true"></div>)}
              {c.m.nc ? <>
                <div className="absolute top-[18px] h-3 rounded-full" style={{ left: x(c.m.min), width: `calc(${x(c.m.max - c.m.min)} + 2px)`, background: c.s.pole === "GS" ? "var(--gs)" : "var(--au)", opacity: 0.85 }} title={`${eur(c.m.min)} – ${eur(c.m.max)}`}></div>
                <div className="absolute top-[12px] h-6 w-[3px] -translate-x-1/2 bg-[var(--ink)]" style={{ left: x(c.m.med) }} title={`Médiane ${eur(c.m.med)}`}></div>
                {c.m.resa != null && <div className="absolute top-[17px] h-4 w-4 -translate-x-1/2 rounded-full border-2 border-[var(--bg)] bg-[var(--lim)]" style={{ left: x(c.m.resa) }} title={`Prix réservable ${eur(c.m.resa)}`}></div>}
                <span className="num absolute top-0 -translate-x-1/2 text-[12px] text-[var(--mute)]" style={{ left: x(c.m.min) }}>{c.m.min}</span>
                <span className="num absolute top-0 -translate-x-1/2 text-[12px] font-semibold" style={{ left: x(c.m.med) }}>{c.m.med}</span>
                <span className="num absolute top-0 -translate-x-1/2 text-[12px] text-[var(--mute)]" style={{ left: x(c.m.max) }}>{c.m.max}</span>
              </> : <span className="absolute top-3 text-[13px] text-[var(--mute)]">Aucune grille relevée</span>}
            </div>
          </React.Fragment>
        ))}
        <div></div>
        <div className="relative h-5 text-[12px] text-[var(--mute)]">{ticks.map((t) => <span key={t} className="num absolute -translate-x-1/2" style={{ left: x(t) }}>{t} €</span>)}</div>
      </div>
      <figcaption className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-[var(--mute)]">
        <span><span className="mr-1 inline-block h-2.5 w-6 rounded-full bg-[var(--gs)] align-middle"></span>Fourchette min – max, pôle Grande Seine</span>
        <span><span className="mr-1 inline-block h-2.5 w-6 rounded-full bg-[var(--au)] align-middle"></span>Pôle Auditorium</span>
        <span><span className="mr-1 inline-block h-4 w-[3px] bg-[var(--ink)] align-middle"></span>Prix médian des catégories</span>
        <span><span className="mr-1 inline-block h-3 w-3 rounded-full bg-[var(--lim)] align-middle"></span>Prix réservable (moins chère encore en vente)</span>
      </figcaption>
    </figure>
  );
}

/* ---------- Synthèse ---------- */
function Synthese({ cols }) {
  const ref = cols[0];
  const lignes = cols.slice(1).map((c) => {
    const d = (k) => ref.m[k] != null && c.m[k] != null ? c.m[k] - ref.m[k] : null;
    const r = (k) => ref.m[k] && c.m[k] != null ? (c.m[k] - ref.m[k]) / ref.m[k] : null;
    return { c, dMin: d("min"), dResa: d("resa"), dMed: d("med"), rMed: r("med"), dHaut: ref.m.haut && c.m.haut ? c.m.haut.p - ref.m.haut.p : null, dT: ref.m.tension != null && c.m.tension != null ? c.m.tension - ref.m.tension : null };
  });
  const pistes = [];
  cols.slice(1).forEach((c) => {
    if (c.s.pole !== ref.s.pole) pistes.push(`${c.s.titre} relève du pôle ${c.s.pole === "GS" ? "Grande Seine" : "Auditorium"} : comparaison indirecte avec la référence.`);
    if (!c.m.nc) pistes.push(`${c.s.lieu} : aucune grille par spectacle dans l'audit ; seuls la jauge, les frais et les offres de salle sont comparables.`);
    if (/épuisé|^complet|attente/i.test(c.s.statut || "")) pistes.push(`${c.s.titre} est affiché « ${c.s.statut} » au relevé : plus aucune place en vente en ligne à ces prix.`);
    if (c.m.basseEp) pistes.push(`${c.s.titre} : sa catégorie la moins chère (${eur(c.m.min)}) est épuisée. La demande se porte sur l'entrée de gamme ; le prix réservable réel est ${eur(c.m.resa)}.`);
    if (c.m.tension != null && ref.m.tension != null && c.m.tension - ref.m.tension >= 0.25) pistes.push(`${c.s.titre} est nettement plus tendu que la référence (${pct(c.m.tension)} de catégories épuisées contre ${pct(ref.m.tension)}).`);
    if (c.m.promoAff?.length) pistes.push(`${c.s.titre} : prix affichés inférieurs au tarif normal sur ${c.m.promoAff.length} catégorie(s) (${c.m.promoAff.map((x) => `${x.c} « ${x.aff} »`).join(", ")}).`);
    if (c.s.jauge?.v && ref.s.jauge?.v && c.s.jauge.v / ref.s.jauge.v >= 3) pistes.push(`${c.s.lieu} vend une jauge environ ${Math.round(c.s.jauge.v / ref.s.jauge.v)} fois plus grande : un même prix n'y a pas le même poids commercial.`);
    if (/2 €/.test(c.s.frais.txt) && !/2 €/.test(ref.s.frais.txt)) pistes.push(`${c.s.lieu} ajoute 2 € de frais de gestion par billet : comparer aussi le prix payé.`);
  });
  const rm = lignes.filter((l) => l.rMed != null);
  if (rm.length) {
    const moy = rm.reduce((s, l) => s + l.rMed, 0) / rm.length;
    pistes.unshift(`Prix médian de la référence : ${eur(ref.m.med)}, soit ${Math.abs(Math.round(moy * 100))} % ${moy >= 0 ? "sous" : "au-dessus de"} la moyenne des médianes concurrentes sélectionnées.`);
  }
  return (
    <section aria-label="Synthèse des écarts" className="rounded border-2 border-[var(--ink)] p-4">
      <h2 className="text-[22px] font-bold">Synthèse des écarts face à la référence</h2>
      <p className="text-[14px] text-[var(--mute)]">Référence : {ref.s.titre} ({ref.s.lieu}). Écart = concurrent − référence, en € TTC hors frais.</p>
      <div className="scroll mt-3">
        <table className="w-full min-w-[560px] border-collapse text-[14px]">
          <thead><tr className="text-left text-[13px] text-[var(--mute)]">{["Concurrent", "Prix d'appel facial", "Prix réservable", "Prix médian", "Haut de grille", "Indice de tension"].map((h, i) => <th key={h} className={`border-b border-[var(--line)] py-1.5 pr-2 ${i ? "text-right" : ""}`}>{h}</th>)}</tr></thead>
          <tbody>{lignes.map((l, i) => <tr key={i}>
            <td className="border-b border-[var(--line)] py-1.5 pr-2 font-semibold">{l.c.s.titre}</td>
            <td className="num border-b border-[var(--line)] py-1.5 pr-2 text-right">{signe(l.dMin)}</td>
            <td className="num border-b border-[var(--line)] py-1.5 pr-2 text-right">{signe(l.dResa)}</td>
            <td className="num border-b border-[var(--line)] py-1.5 pr-2 text-right">{signe(l.dMed)}{l.rMed != null && <span className="text-[var(--mute)]"> ({signe(l.rMed * 100, " %")})</span>}</td>
            <td className="num border-b border-[var(--line)] py-1.5 pr-2 text-right">{signe(l.dHaut)}</td>
            <td className="num border-b border-[var(--line)] py-1.5 text-right">{l.dT == null ? "N/D" : signe(l.dT * 100, " pts")}</td>
          </tr>)}</tbody>
        </table>
      </div>
      <h3 className="mt-4 text-[16px] font-bold">Points pour la décision tarifaire</h3>
      <ul className="mt-1 list-disc space-y-1 pl-5 text-[15px]">{pistes.map((p, i) => <li key={i}>{p}</li>)}</ul>
      <p className="mt-3 text-[13px] text-[var(--mute)]">Constats tirés d'un seul relevé (09/12/2026). Une hausse ou une baisse de grille se décide après au moins deux relevés des mêmes représentations.</p>
    </section>
  );
}

/* ---------- Tableau comparatif ---------- */
function Tableau({ cols }) {
  const C = (props) => <td className="border-b border-[var(--line)] px-2 py-2 align-top" {...props} />;
  const rows = [
    ["Salle et date", (c) => <>{c.s.lieu}<span className="block text-[12px] text-[var(--mute)]">{c.s.date ? fmtD(c.s.date) : "—"}</span></>],
    ["Pôle comparable", (c) => <span className="font-semibold" style={{ color: c.s.pole === "GS" ? "var(--gs)" : "var(--au)" }}>{c.s.pole === "GS" ? "Grande Seine" : "Auditorium"}</span>],
    ["Genre commun", (c) => c.s.g || "N/D"],
    ["Jauge estimée", (c) => <><span className="num font-semibold">{c.s.jauge.v.toLocaleString("fr-FR")}</span><span className="block text-[12px] text-[var(--mute)]">{c.s.jauge.txt}</span></>],
    ["Prix d'appel facial", (c) => <span className="num">{eur(c.m.min)}</span>],
    ["Prix d'appel réservable", (c) => <span className="num">{c.m.nc ? (c.m.resa == null ? (c.m.connu ? "aucune catégorie en vente" : "N/D") : eur(c.m.resa)) : "N/D"}</span>],
    ["Prix médian", (c) => <span className="num">{eur(c.m.med)}</span>],
    ["Prix maximum", (c) => <span className="num">{eur(c.m.max)}</span>],
    ["Prix Carré Or / Prestige", (c) => c.m.prem ? <><span className="num">{eur(c.m.prem.p)}</span><span className="block text-[12px] text-[var(--mute)]">{c.m.prem.c}{c.m.prem.ep ? " · épuisé" : ""}</span></> : c.m.haut ? <><span className="num">{eur(c.m.haut.p)}</span><span className="block text-[12px] text-[var(--mute)]">pas de catégorie premium ; plus haute : {c.m.haut.c}</span></> : "N/D"],
    ["Catégories", (c) => c.m.nc ? <span className="num">{c.m.nc}</span> : "N/D"],
    ["Frais de gestion", (c) => <span className="text-[13px]">{c.s.frais.txt}</span>],
    ["Indice de tension", (c) => c.m.tension == null ? (c.s.statut ? c.s.statut : "N/D") : <><span className="num font-semibold">{pct(c.m.tension)}</span><span className="block text-[12px] text-[var(--mute)]">{c.m.ep} catégorie(s) épuisée(s) sur {c.m.nc}{c.s.statut ? ` · ${c.s.statut}` : ""}</span></>],
    ["Offres promotionnelles", (c) => c.s.offres?.length ? <ul className="m-0 list-disc pl-4 text-[13px]">{c.s.offres.map((o) => <li key={o}>{o}</li>)}</ul> : "Aucune relevée"],
    ["Source et horodatage", (c) => <span className="text-[12px] break-words">{c.s.h}{/^https?:/.test(c.s.src) ? <> · <a href={c.s.src} target="_blank" rel="noopener" className="underline">page relevée</a></> : ` · ${c.s.src}`}</span>],
  ];
  return (
    <div className="scroll">
      <table className="w-full border-collapse text-[14px]" style={{ minWidth: `${160 + cols.length * 190}px` }}>
        <thead><tr><th className="w-[160px] border-b-2 border-[var(--ink)] py-2 pr-2 text-left text-[13px] text-[var(--mute)]">Critère</th>{cols.map((c, i) => <th key={i} className="border-b-2 border-[var(--ink)] px-2 py-2 text-left align-bottom text-[15px] leading-tight">{c.s.titre}{i === 0 && <span className="mt-1 block text-[12px] font-semibold text-[var(--mute)]">Référence</span>}</th>)}</tr></thead>
        <tbody>{rows.map(([lib, f]) => <tr key={lib}><th scope="row" className="border-b border-[var(--line)] py-2 pr-2 text-left align-top text-[13px] font-semibold">{lib}</th>{cols.map((c, i) => <C key={i}>{f(c)}</C>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

/* ---------- Grilles détaillées ---------- */
function Grilles({ cols }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {cols.map((c, i) => <div key={i} className="rounded border border-[var(--line)] p-3">
        <p className="text-[14px] font-semibold leading-tight">{c.s.titre}</p>
        {c.s.cats.length ? <table className="mt-2 w-full text-[13px]"><tbody>{c.s.cats.map((x, j) => <tr key={j}><td className="py-0.5 pr-2">{x.c}</td><td className="num py-0.5 text-right">{eur(x.p)}{x.ep ? <span className="ml-1 font-semibold text-[var(--ko)]">épuisé</span> : ""}{x.aff ? <span className="block text-[12px] text-[var(--mute)]">affiché « {x.aff} »</span> : ""}{x.note ? <span className="block text-[12px] text-[var(--mute)]">{x.note}</span> : ""}</td></tr>)}</tbody></table> : <p className="mt-2 text-[13px] text-[var(--mute)]">Aucune grille par spectacle dans l'audit.</p>}
      </div>)}
    </div>
  );
}

/* ---------- Spécification ---------- */
function Spec() {
  const S = ({ t, children }) => <section className="mt-6"><h2 className="text-[22px] font-bold">{t}</h2><div className="mt-2 max-w-[860px] space-y-2">{children}</div></section>;
  return (<div>
    <S t="Objet"><p>Le comparateur met 2 à 4 spectacles côte à côte pour décider d'une grille tarifaire : un spectacle de La Seine Musicale en référence (colonne 1), face à des spectacles concurrents du même pôle.</p></S>
    <S t="Sélection"><ul className="list-disc pl-5"><li>Listes groupées par salle ; ajout jusqu'à 4 colonnes, retrait jusqu'à 2. La colonne 1 sert de référence aux écarts.</li><li>Deux préréglages : Grande Seine face au Dôme et à l'Accor Arena ; Auditorium face à la Philharmonie et au TCE le même soir (12 décembre 2026).</li></ul></S>
    <S t="Critères du tableau">
      <ul className="list-disc pl-5">
        <li><b>Pôle comparable</b> : Grande Seine ou Auditorium, selon la salle et le genre (ciné-concerts, jazz et pop de la Philharmonie → Grande Seine).</li>
        <li><b>Jauge estimée</b> : capacité de la configuration probable, jamais une jauge vendue. Dôme : 2 200 à 4 400 en tout assis, 4 700 à 5 200 avec fosse ; Philharmonie : 2 400 assis, 3 600 debout ; TCE : 1 965 ; Auditorium : 1 150 ; Accor Arena : 20 300.</li>
        <li><b>Prix d'appel facial</b> = catégorie la moins chère de la grille ; <b>réservable</b> = la moins chère encore en vente au relevé.</li>
        <li><b>Prix médian</b> = médiane des prix faciaux des catégories, sans pondération par le nombre de sièges (inconnu).</li>
        <li><b>Prix Carré Or / Prestige</b> = catégorie premium (Carré Or, Prestige, Premium, Diamant, Or, cœur d'orchestre) ; à défaut, la catégorie la plus chère.</li>
        <li><b>Frais de gestion</b> : tels que documentés par chaque audit ; « non relevé » quand le panier n'a pas été ouvert.</li>
        <li><b>Indice de tension</b> = catégories épuisées ÷ catégories, en % ; N/D quand l'épuisement n'est pas relevé (TCE).</li>
        <li><b>Offres promotionnelles</b> : remises visibles, tarifs jeunes, dernière minute, formules.</li>
      </ul>
    </S>
    <S t="Graphique et synthèse"><ul className="list-disc pl-5"><li>Fourchettes sur une échelle commune : barre min – max, trait du prix médian, point du prix réservable.</li><li>Synthèse : écarts en € et en % face à la référence, puis constats automatiques (pôle différent, entrée de gamme épuisée, tension nettement supérieure, prix promotionnels, écart de jauge, frais).</li><li>Les prix Platinum à prix dynamique de l'Accor Arena sont exclus des comparaisons.</li></ul></S>
    <S t="Données chargées"><ul className="list-disc pl-5"><li>Relevé du 9 décembre 2026 : 30 séances du Dôme (grilles Ticketmaster de l'agent IA), 60 dates de la Grande salle de la Philharmonie, 5 grilles du TCE, 2 spectacles de La Seine Musicale avec grille complète.</li><li>Accor Arena : aucune grille par spectacle dans l'audit ; la salle est comparable sur la jauge, les frais et les offres seulement.</li></ul></S>
    <S t="Sources"><ul className="list-disc pl-5"><li>Audit Dôme de Paris (fiche salle, mémoire de l'agent, audit des spectacles).</li><li>Relevé n°1 de la Grande salle Pierre Boulez (CSV) et audit Philharmonie de Paris (Jessica).</li><li>Audit Théâtre des Champs-Élysées (Myriam Trojette).</li><li>Synthèse finale – Audit Accor Arena (Chris).</li><li>Fiche d'audit La Seine Musicale.</li></ul><p className="text-[14px] text-[var(--mute)]">Maquette et spécification réalisées avec Claude (Anthropic, Claude Opus 5.5) à partir de ces seules sources.</p></S>
  </div>);
}

/* ---------- Application ---------- */
function App() {
  const [vue, setVue] = useState(location.hash === "#specification" ? "spec" : "maquette");
  useEffect(() => { const f = () => setVue(location.hash === "#specification" ? "spec" : "maquette"); window.addEventListener("hashchange", f); return () => window.removeEventListener("hashchange", f); }, []);
  const [sel, setSel] = useState(PRESETS[0].ids.map((k) => trouver(k).id));
  const cols = useMemo(() => sel.map((id) => { const s = SPECS.find((x) => x.id === id); return { s, m: mesurer(s) }; }), [sel]);
  const setAt = (i, v) => setSel(sel.map((x, j) => (j === i ? v : x)));
  const ajouter = () => { const libre = SPECS.find((s) => !sel.includes(s.id) && s.salle === "PHILHA") || SPECS.find((s) => !sel.includes(s.id)); setSel([...sel, libre.id]); };
  const ref = cols[0];
  const autres = cols.slice(1).filter((c) => c.m.med != null);
  const titre = ref.m.med != null && autres.length
    ? `${ref.s.titre} : prix médian ${eur(ref.m.med)}, contre ${autres.map((c) => eur(c.m.med)).join(" et ")} chez ${autres.length > 1 ? "ses concurrents" : "son concurrent"}`
    : `Comparer ${cols.length} spectacles critère par critère`;

  return (
    <div className="mx-auto max-w-[1240px] px-4 pb-16 pt-5 sm:px-6">
      <nav className="flex flex-wrap items-center gap-2 border-b border-[var(--line)] pb-3" aria-label="Vues">
        <a href="#maquette" className={`rounded px-3 py-2 text-[14px] font-semibold ${vue === "maquette" ? "bg-[var(--ink)] text-[var(--bg)]" : ""}`}>Maquette</a>
        <a href="#specification" className={`rounded px-3 py-2 text-[14px] font-semibold ${vue === "spec" ? "bg-[var(--ink)] text-[var(--bg)]" : ""}`}>Spécification</a>
        <span className="ml-auto text-[13px] text-[var(--mute)]">Relevé du 09/12/2026 · € TTC hors frais</span>
      </nav>
      <header className="mt-5">
        <p className="text-[14px] font-semibold text-[var(--mute)]">Comparateur de spectacles, de prix et de disponibilités</p>
        <h1>{titre}</h1>
      </header>
      {vue === "spec" ? <Spec /> : (<>
        <section aria-label="Sélection" className="mt-5 rounded border border-[var(--line)] bg-[var(--panel)] p-3">
          <div className="flex flex-wrap gap-2">
            {PRESETS.map((p) => <button key={p.lib} onClick={() => setSel(p.ids.map((k) => trouver(k).id))} className="h-11 rounded border border-[var(--ink)] bg-[var(--bg)] px-3 text-[14px] font-semibold">{p.lib}</button>)}
          </div>
          <div className="mt-3 flex flex-wrap items-end gap-3">
            {sel.map((v, i) => <Selecteur key={i} i={i} val={v} set={(x) => setAt(i, x)} retirer={() => setSel(sel.filter((_, j) => j !== i))} peutRetirer={sel.length > 2} />)}
            {sel.length < 4 && <button onClick={ajouter} className="h-11 rounded bg-[var(--ink)] px-4 text-[14px] font-semibold text-[var(--bg)]">+ Ajouter un spectacle</button>}
          </div>
        </section>

        <section aria-label="Fourchettes de prix" className="mt-6">
          <h2 className="text-[22px] font-bold">Fourchettes de prix</h2>
          <div className="mt-3"><Fourchettes cols={cols} /></div>
        </section>

        <div className="mt-6"><Synthese cols={cols} /></div>

        <section aria-label="Tableau comparatif" className="mt-6">
          <h2 className="text-[22px] font-bold">Critère par critère</h2>
          <div className="mt-3"><Tableau cols={cols} /></div>
        </section>

        <section aria-label="Grilles détaillées" className="mt-6">
          <h2 className="text-[22px] font-bold">Grilles détaillées</h2>
          <div className="mt-3"><Grilles cols={cols} /></div>
        </section>
        <p className="mt-4 text-[13px] text-[var(--mute)]">Prix faciaux relevés le 09/12/2026. Jauges : capacités de configuration, pas de jauges vendues. Remplissage non chiffré : places du producteur, invitations, guichet et autres canaux invisibles en ligne.</p>
      </>)}
    </div>
  );
}

ReactDOM.createRoot(document.getElementById("root")).render(<App />);
