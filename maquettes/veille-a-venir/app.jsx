const { useState, useMemo, useEffect } = React;

/* ---------- Référentiels ---------- */
const GENRES = ["Ciné-concert","Comédie musicale","Conférence","Danse, Ballet","Electro, Techno","Famille, Jeune public","Festival","Gaming","Hard Rock, Metal","Humour","Jazz, Musiques du monde","K-pop","Magie, Illusion","Musique classique","Musique de films","Opéra et oratorio","Pop, Rock","Rap, Hip-Hop, RnB","Reggae","Soul, Funk","Spectacle, Evènement","Variété française","Variété internationale"];
const SALLES = [
  { id: "LSM", nom: "La Seine Musicale (référence)" },
  { id: "DOME", nom: "Dôme de Paris" },
  { id: "ACCOR", nom: "Accor Arena" },
  { id: "PHILHA", nom: "Philharmonie de Paris" },
  { id: "TCE", nom: "Théâtre des Champs-Élysées" },
];
const MOIS = [];
for (let y = 2026, m = 12; y < 2028 || m <= 3; m++) { if (m > 12) { m = 1; y++; } MOIS.push(`${y}-${String(m).padStart(2, "0")}`); if (y === 2028 && m === 3) break; }
const moisLib = (k, court) => { const [y, m] = k.split("-").map(Number); return new Date(y, m - 1, 1).toLocaleDateString("fr-FR", court ? { month: "short" } : { month: "long", year: "numeric" }); };

const SRC = {
  dome: "Audit Dôme de Paris, relevé n°1 du 09/12/2026",
  tce: "Audit Théâtre des Champs-Élysées (Myriam Trojette), grilles du 09/12/2026",
  philha: "Audit Philharmonie de Paris (Jessica), relevé du 09/12/2026",
  lsm: "Fiche d'audit La Seine Musicale, relevé du 09/12/2026",
  philhaCsv: "Relevé n°1 de la Grande salle Pierre Boulez (60 dates), agenda public de la Philharmonie consulté le 09/12/2026 vers 12 h",
};

/* ---------- Données ---------- */
const parse = (s) => { if (!s) return null; const [d, t = "00:00"] = s.split(" "); const [y, m, j] = d.split("-").map(Number); const [h, mi] = t.split(":").map(Number); return new Date(y, m - 1, j, h, mi); };
const plage = (a, b) => { const out = []; const d = parse(a), f = parse(b); for (let x = new Date(d); x <= f; x.setDate(x.getDate() + 1)) out.push(`${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")} 20:00`); return out; };

const fromDome = DOME.map((o, i) => ({
  id: "dome-" + i, salle: "DOME", lieu: "Dôme de Paris", pole: "GS", titre: o.t, date: o.d,
  dates: o.dates.length ? o.dates : [], datesNote: o.dates.length ? null : "Dates non publiées : 16/10/2027 → 02/01/2028",
  fin: o.dates.length ? null : "2028-01-02 20:00",
  lib: o.lib, libSource: o.tm_genre ? `Site : ${o.lib} · Ticketmaster : ${o.tm_genre}` : o.lib,
  g: o.g, g2: o.g2, conf: o.conf, min: o.min, max: o.max, nc: o.nc, ep: o.ep || 0,
  promo: o.promo, red: o.red, nost: o.nost, platinum: false, nrep: o.nrep, prem: o.prem, revente: o.rev,
  statut: null, rempl: o.rempl, grille: o.grille, ecart: o.ecart, seance: o.seance, releve: o.rel,
  methode: "Catégories « Épuisé » sur Ticketmaster (relevé assisté) ; prix du site du Dôme et de Ticketmaster",
  liens: [["Page du Dôme", o.dome], ["Fiche Ticketmaster", o.tm]], source: SRC.dome,
}));

const autres = [
  { id: "tce-1", salle: "TCE", lieu: "TCE", pole: "AU", titre: "Les Pêcheurs de perles (Bizet)", date: "2026-12-11 19:30", lib: "Opéra mis en scène", g: "Opéra et oratorio", conf: "Équivalent clair", min: 5, max: 190, nc: 8, ep: 0, statut: "À relever", grille: "Cœur d'orchestre 190 € ; cat. 1 145 € ; 2 120 € ; 3 105 € ; 4 75 € ; 5 30 € ; 6 10 € ; 7 5 € (places d'écoute vendues aux caisses).", liens: [["Fiche TCE", "https://www.theatrechampselysees.fr/saison-2026-27/opera-mis-en-scene/les-pecheurs-de-perles-2"]] },
  { id: "tce-2", salle: "TCE", lieu: "TCE", pole: "AU", titre: "Le Grand concert de Noël de Radio Classique", date: "2026-12-12 20:00", lib: "Orchestre", g: "Musique classique", conf: "Équivalent clair", min: 5, max: 95, nc: 6, ep: 6, statut: "Complet", grille: "Cat. 1 95 € ; 2 74 € ; 3 55 € ; 4 30 € ; 5 10 € ; 6 5 €. Événement affiché épuisé pour les 12 et 13 décembre ; détail par date à confirmer.", liens: [["Fiche TCE", "https://www.theatrechampselysees.fr/saison-2026-27/orchestre/le-grand-concert-de-noel-de-radio-classique-1"]] },
  { id: "tce-3", salle: "TCE", lieu: "TCE", pole: "AU", titre: "Cirque Le Roux", date: "2026-12-22 19:30", lib: "Danse", g: "Spectacle, Evènement", g2: "Danse, Ballet", conf: "Choix de l'équipe", min: 15, max: 95, nc: 7, ep: 0, statut: "À relever", grille: "Cœur d'orchestre 95 € (110 € le 31 décembre, +15,8 %) ; cat. 1 85 € ; 2 75 € ; 3 60 € ; 4 40 € ; 5 30 € ; 6 15 €.", liens: [["Fiche TCE", "https://www.theatrechampselysees.fr/saison-2026-27/danse/cirque-le-roux"]] },
  { id: "tce-4", salle: "TCE", lieu: "TCE", pole: "AU", titre: "Ballet de l'Opéra de Lyon", date: "2027-01-14 20:00", heureNd: true, lib: "Danse", g: "Danse, Ballet", conf: "Équivalent clair", min: 15, max: 95, nc: 7, ep: 0, statut: "À relever", grille: "Cœur d'orchestre 95 € ; cat. 1 85 € ; 2 75 € ; 3 60 € ; 4 40 € ; 5 30 € ; 6 15 €.", liens: [["Fiche TCE", "https://www.theatrechampselysees.fr/saison-2026-27/danse/ballet-de-l-opera-de-lyon"]] },
  { id: "tce-5", salle: "TCE", lieu: "TCE", pole: "AU", titre: "Casse-Noisette", date: "2027-01-31 15:00", lib: "En famille", g: "Famille, Jeune public", conf: "Équivalent clair", min: 10, max: 40, nc: 6, ep: 0, statut: "À relever", grille: "Cat. 1 40 € ; 2 35 € ; 3 30 € ; 4 25 € ; 5 20 € ; 6 10 €.", liens: [["Fiche TCE", "https://www.theatrechampselysees.fr/saison-2026-27/en-famille/casse-noisette"]] },
  { id: "ph-2", salle: "PHILHA", lieu: "Philharmonie · Salle des concerts", pole: "AU", titre: "Jean Rondeau", date: "2026-12-10 20:00", heureNd: true, lib: "Non relevé", g: "Musique classique", conf: "Choix de l'équipe", min: 28, max: 39, nc: 2, ep: 0, statut: null, grille: "28 / 39 €.", liens: [] },
  { id: "lsm-1", salle: "LSM", lieu: "LSM · Grande Seine", pole: "GS", titre: "Joss Stone", date: "2026-12-09 20:00", lib: "Aucun tag sur la fiche", g: "Soul, Funk", conf: "Choix de l'équipe", min: 70, max: 136, nc: 5, ep: 0, statut: null, grille: "Diamant 136 € ; Or 114 € ; cat. 1 92 € ; 2 81 € ; 3 70 €. Lecture visuelle du plan le jour J : Diamant quasi complet, places restantes surtout en cat. 1 à 3.", liens: [["Fiche LSM", "https://www.laseinemusicale.com/spectacles-concerts/joss-stone/"]] },
  { id: "lsm-2", salle: "LSM", lieu: "LSM · Auditorium", pole: "AU", titre: "Magnificat (accentus, Insula orchestra)", date: "2026-12-12 18:00", dates: ["2026-12-12 18:00", "2026-12-13 16:00"], lib: "Les Grandes Œuvres", g: "Opéra et oratorio", conf: "Choix de l'équipe", min: 10, max: 65, nc: 4, ep: 1, statut: null, grille: "Cat. 1 65 € ; 2 50 € (1 place restante) ; 3 32 € ; 4 10 € complet (séance du 12 déc.).", liens: [["Fiche LSM", "https://www.laseinemusicale.com/spectacles-concerts/magnificat-bach-accentus-insula-orchestra-laurence-equilbey/"]] },
  { id: "lsm-3", salle: "LSM", lieu: "LSM · Grande Seine", pole: "GS", titre: "Véronique Sanson", date: "2026-12-16 20:00", dates: ["2026-12-16 20:00", "2026-12-17 20:00"], heureNd: true, lib: "Non relevé", g: "Variété française", conf: "Choix de l'équipe", min: null, max: null, nc: null, ep: 0, statut: "Complet", grille: "Affiché « Complet » sur la programmation ; grille non relevée.", liens: [["Programmation LSM", "https://www.laseinemusicale.com/programmation/"]] },
  { id: "lsm-4", salle: "LSM", lieu: "LSM · Grande Seine", pole: "GS", titre: "K-Pop Forever !", date: "2026-12-18 20:00", lib: "Aucun tag sur la fiche", g: "K-pop", conf: "Équivalent clair", min: 49, max: null, nc: null, ep: 0, statut: "Complet", grille: "Prix d'appel 49 € ; complet ; revente officielle ouverte (Reelax).", liens: [["Fiche LSM", "https://www.laseinemusicale.com/spectacles-concerts/k-pop-forever/"]] },
  { id: "lsm-5", salle: "LSM", lieu: "LSM · Grande Seine", pole: "GS", titre: "Le Lac des cygnes (Ballet Preljocaj)", date: "2026-12-22 20:00", dates: plage("2026-12-22 20:00", "2026-12-27 20:00"), datesNote: "Du 22 au 27 décembre ; horaires non relevés", lib: "Création", g: "Danse, Ballet", conf: "Équivalent clair", min: 25, max: null, nc: null, ep: 0, statut: null, grille: "Prix d'appel 25 € ; grille non relevée.", liens: [["Fiche LSM", "https://www.laseinemusicale.com/spectacles-concerts/le-lac-des-cygnes-ballet-preljocaj/"]] },
  { id: "lsm-6", salle: "LSM", lieu: "LSM · Grande Seine", pole: "GS", titre: "The Smashing Pumpkins", date: "2027-06-22 19:30", lib: "Saison 26-27", g: "Pop, Rock", conf: "Choix de l'équipe", min: 85, max: null, nc: null, ep: 0, statut: null, grille: "Prix d'appel 85 € ; encart « Nos offres » : chèques cadeaux 25, 50, 75 €.", liens: [] },
].map((o) => ({
  dates: o.dates || (o.date ? [o.date] : []), nrep: (o.dates || (o.date ? [o.date] : [])).length || null,
  promo: false, red: null, nost: false, platinum: false, g2: null, ...o,
  source: o.salle === "TCE" ? SRC.tce : o.salle === "PHILHA" ? SRC.philha : SRC.lsm, releve: "2026-12-09",
  methode: o.salle === "TCE" ? "Grille officielle du site ; statut par date à relever" : o.salle === "PHILHA" ? "Statut de la date et catégories « Tarif non disponible » de l'agenda" : "Grille et plan de salle de la billetterie LSM ; lecture visuelle sans comptage",
}));

const PH_URL = "https://philharmoniedeparis.fr/fr/agenda-selection/prochains-evenements-dans-la-grande-salle-pierre-boulez";
const fromPhilha = PHILHA.map((o, i) => ({
  id: "ph-csv-" + i, salle: "PHILHA", lieu: "Philharmonie · Grande salle", pole: o.pole, titre: o.t, date: o.dates[0], dates: o.dates,
  lib: o.lib, g: o.g, g2: o.g2, conf: o.conf, min: o.min, max: o.max, nc: o.nc, ep: o.ep, statut: o.statut,
  promo: false, red: null, nost: false, platinum: false, nrep: o.dates.length, grille: o.grille,
  seance: `event_eid ${o.eids} · performance_eid ${o.peids}`,
  methode: "Relevé manuel assisté de l'agenda public : catégories « Tarif non disponible » comptées comme épuisées, statut affiché par date",
  source: SRC.philhaCsv, releve: "2026-12-09", liens: [["Agenda de la Grande salle", PH_URL]],
}));

const DATA = [...fromDome, ...fromPhilha, ...autres];

/* Agrégats mensuels publiés par les audits (non filtrables par genre) */
const COUVERTURE = { DOME: "2028-03", PHILHA: "2027-03" }; /* mois relevés en entier : 0 = aucune date */
const AGREGATS = {
  TCE: { lib: "Entrées de calendrier relevées", src: SRC.tce, v: { "2026-12": 26, "2027-01": 27, "2027-02": 10, "2027-03": 21, "2027-04": 15, "2027-05": 19, "2027-06": 21, "2027-07": 4 }, note: {} },
};

/* ---------- Badges ---------- */
const Badge = ({ k, children, title }) => {
  const s = {
    ep: "bg-[var(--ko)] text-white", promo: "bg-[var(--promo)] text-[var(--promoInk)]", nost: "border border-[var(--au)] text-[var(--au)]",
    plat: "border border-dashed border-[var(--unk)] text-[var(--unk)]", lim: "bg-[var(--lim)] text-white", ok: "bg-[var(--ok)] text-white", unk: "bg-[var(--unk)] text-white",
  }[k];
  return <span title={title} className={`inline-flex items-center rounded px-1.5 py-0.5 text-[12px] font-semibold leading-tight whitespace-nowrap ${s}`}>{children}</span>;
};
const estComplet = (st) => /^complet|attente/i.test(st || "");
const statutBadge = (st) => !st ? null : estComplet(st) ? <Badge k="ep">{st}</Badge> : /derni|presque/i.test(st) ? <Badge k="lim">{st}</Badge> : /dispon/i.test(st) ? <Badge k="ok">{st}</Badge> : <Badge k="unk">{st}</Badge>;
const badges = (r) => (
  <div className="flex flex-wrap gap-1">
    {statutBadge(r.statut)}
    {r.ep > 0 && !estComplet(r.statut) && <Badge k="ep" title={`${r.ep} catégorie(s) épuisée(s) au relevé`}>Catégorie épuisée</Badge>}
    {r.promo && <Badge k="promo" title="Promotion visible au relevé">{r.red ? `Promo active −${Math.round(r.red * 100)} %` : "Promo active (Ticketmaster < site)"}</Badge>}
    {r.nost && <Badge k="nost">Format nostalgie</Badge>}
    {r.platinum && <Badge k="plat">Tarif Platinum</Badge>}
  </div>
);

const fmtDate = (s, nd) => { const d = parse(s); if (!d) return "Non relevée"; const o = { day: "numeric", month: "short", year: "numeric" }; return d.toLocaleDateString("fr-FR", o) + (nd ? "" : " · " + d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })); };
const prix = (r) => r.min == null && r.max == null ? "N/D" : r.max == null ? `dès ${r.min} €` : `${r.min} – ${r.max} €`;
const poleCol = (p) => p === "GS" ? "var(--gs)" : "var(--au)";

/* ---------- Calendrier ---------- */
function Calendrier({ rows, filtres, setMois }) {
  const lignes = SALLES.filter((s) => filtres.salles.has(s.id));
  const parSalle = (id) => { const c = {}; rows.filter((r) => r.salle === id).forEach((r) => r.dates.forEach((d) => { const k = d.slice(0, 7); c[k] = (c[k] || 0) + 1; })); return c; };
  const max = 25;
  const cell = (v, k, extra) => {
    const creux = k === "2027-07" || k === "2027-08";
    if (v === undefined) return <td key={k} className={`h-11 border border-[var(--line)] text-center text-[12px] text-[var(--mute)] ${creux ? "hatch" : ""}`} title="Non relevé">·</td>;
    const a = Math.min(1, v / max);
    return <td key={k} title={extra || ""} className={`h-11 border border-[var(--line)] text-center num text-[13px] font-semibold ${creux && v === 0 ? "hatch" : ""}`} style={{ background: v ? `color-mix(in srgb, var(--gs) ${Math.round(12 + a * 78)}%, transparent)` : undefined, color: a > 0.45 ? "#fff" : undefined }}>{v}</td>;
  };
  const series = rows.filter((r) => (r.nrep >= 10 || r.fin || (r.dates.length >= 4 && r.salle === "LSM")) && (r.dates.length || r.fin));
  const t0 = new Date(2026, 11, 1), t1 = new Date(2028, 3, 1), span = t1 - t0;
  const pos = (d) => Math.max(0, Math.min(100, ((d - t0) / span) * 100));
  return (
    <section aria-label="Calendrier des représentations" className="mt-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-[22px] font-bold">Calendrier des représentations par salle</h2>
        <p className="text-[13px] text-[var(--mute)]">Cliquer sur un mois filtre le tableau · hachures : période creuse juillet-août</p>
      </div>
      <div className="scroll mt-3">
        <table className="w-full min-w-[860px] border-collapse">
          <thead><tr>
            <th className="w-[190px] text-left text-[13px] font-semibold text-[var(--mute)] pb-1">Salle</th>
            {MOIS.map((k) => <th key={k} className="pb-1"><button onClick={() => setMois(filtres.mois === k ? "Tous" : k)} className={`w-full rounded px-1 py-1 text-[12px] font-semibold ${filtres.mois === k ? "bg-[var(--ink)] text-[var(--bg)]" : "text-[var(--mute)] hover:bg-[var(--panel)]"}`}>{moisLib(k, true)}<br />{k.slice(2, 4)}</button></th>)}
          </tr></thead>
          <tbody>
            {lignes.map((s) => {
              const ag = AGREGATS[s.id];
              const useAg = ag && filtres.genre === "Tous" && !(s.id === "TCE" && filtres.pole === "GS");
              const c = parSalle(s.id);
              return (
                <tr key={s.id}>
                  <th scope="row" className="pr-2 text-left text-[13px] font-semibold leading-tight">{s.nom}<span className="block text-[12px] font-normal text-[var(--mute)]">{s.id === "ACCOR" ? "Aucun spectacle relevé ligne à ligne" : useAg ? ag.lib : s.id === "LSM" ? "Spectacles relevés (partiel)" : s.id === "PHILHA" ? "Grande salle relevée jusqu'au 6 mars 2027, plus 1 date en Salle des concerts" : ag ? "Échantillon de l'audit (agrégat non filtrable)" : "Représentations publiées"}</span></th>
                  {MOIS.map((k) => s.id === "ACCOR" ? cell(undefined, k) : useAg ? cell(ag.v[k], k, ag.note[k] ? `${ag.v[k]} (${ag.note[k]}) — ${ag.src}` : ag.src) : COUVERTURE[s.id] && k <= COUVERTURE[s.id] ? cell(c[k] || 0, k, s.id === "PHILHA" && k === "2027-03" ? "Liste coupée au 6 mars 2027" : "") : cell(c[k], k))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="mt-5">
        <h3 className="text-[16px] font-bold">Longues séries et résidences</h3>
        <div className="mt-2 rounded border border-[var(--line)] p-3"><div className="relative">
          <div className="absolute inset-y-0 hatch" style={{ left: `${pos(new Date(2027, 6, 1))}%`, width: `${pos(new Date(2027, 8, 1)) - pos(new Date(2027, 6, 1))}%` }} aria-hidden="true"></div>
          {series.length === 0 && <p className="text-[14px] text-[var(--mute)]">Aucune série longue dans la sélection.</p>}
          {series.map((r) => {
            const ds = r.dates.map(parse).sort((a, b) => a - b);
            const a = ds[0] || parse(r.date), b = r.fin ? parse(r.fin) : ds[ds.length - 1];
            const l = pos(a), w = Math.max(1.2, pos(b) - l);
            return (
              <div key={r.id} className="relative my-2 h-9">
                <div className={`absolute top-0 h-9 rounded ${r.fin ? "border-2 border-dashed" : ""}`} style={{ left: `${l}%`, width: `${w}%`, background: r.fin ? "transparent" : poleCol(r.pole), borderColor: poleCol(r.pole) }} title={r.datesNote || ""}></div>
                <div className="absolute top-1.5 text-[13px] font-semibold whitespace-nowrap" style={l > 55 ? { right: `${100 - l + 1}%` } : { left: `${l + w + 1}%` }}>
                  {r.titre} <span className="font-normal text-[var(--mute)]">· {r.lieu} · {r.fin ? "dates non publiées" : `${r.nrep} représentations`}</span>
                </div>
              </div>
            );
          })}
          <div className="relative mt-1 h-5 text-[12px] text-[var(--mute)]">
            {["2027-01", "2027-04", "2027-07", "2027-10", "2028-01"].map((k) => { const [y, m] = k.split("-").map(Number); return <span key={k} className="absolute -translate-x-1/2 whitespace-nowrap" style={{ left: `${pos(new Date(y, m - 1, 1))}%` }}>{moisLib(k, true)} {String(y).slice(2)}</span>; })}
          </div>
        </div></div>
      </div>
    </section>
  );
}

/* ---------- Tableau ---------- */
function Tableau({ rows, ouvrir }) {
  const [tri, setTri] = useState("date");
  const tries = useMemo(() => [...rows].sort((a, b) => tri === "prix" ? (b.max ?? b.min ?? -1) - (a.max ?? a.min ?? -1) : tri === "tension" ? (b.ep / (b.nc || 1)) - (a.ep / (a.nc || 1)) : (parse(a.date) ?? 9e15) - (parse(b.date) ?? 9e15)), [rows, tri]);
  return (
    <section aria-label="Spectacles à venir" className="mt-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[22px] font-bold">{rows.length} spectacles à venir</h2>
        <label className="text-[14px]">Trier par{" "}
          <select id="tri" value={tri} onChange={(e) => setTri(e.target.value)} className="ml-1 h-11 rounded border border-[var(--line)] bg-[var(--bg)] px-2 text-[16px]">
            <option value="date">Date</option><option value="prix">Prix maximum</option><option value="tension">Indice de tension</option>
          </select>
        </label>
      </div>
      <div className="mt-3">
        <table className="stack w-full border-collapse text-[14px]">
          <thead><tr className="text-left text-[13px] text-[var(--mute)]">
            <th className="border-b border-[var(--line)] py-2 pr-2">Spectacle</th><th className="border-b border-[var(--line)] py-2 pr-2">1re date</th><th className="border-b border-[var(--line)] py-2 pr-2 text-right">Repr.</th><th className="border-b border-[var(--line)] py-2 pr-2">Genre commun</th><th className="border-b border-[var(--line)] py-2 pr-2 text-right">Prix min – max (€ TTC hors frais)</th><th className="border-b border-[var(--line)] py-2 pr-2">Alertes</th><th className="border-b border-[var(--line)] py-2"></th>
          </tr></thead>
          <tbody>
            {tries.map((r) => (
              <tr key={r.id} className="align-top hover:bg-[var(--panel)]">
                <td data-l="Spectacle" className="border-b border-[var(--line)] py-2 pr-2"><span className="block font-semibold">{r.titre}</span><span className="text-[12px] font-semibold" style={{ color: poleCol(r.pole) }}>{r.pole === "GS" ? "Pôle Grande Seine" : "Pôle Auditorium"}</span><span className="text-[12px] text-[var(--mute)]"> · {r.lieu}</span></td>
                <td data-l="1re date" className="border-b border-[var(--line)] py-2 pr-2 num">{fmtDate(r.date, r.heureNd)}</td>
                <td data-l="Représentations" className="border-b border-[var(--line)] py-2 pr-2 text-right num">{r.nrep ?? "N/D"}</td>
                <td data-l="Genre commun" className="border-b border-[var(--line)] py-2 pr-2" title={`Libellé d'origine : ${r.libSource || r.lib} · Confiance : ${r.conf || "N/D"}`}>{r.g}{r.g2 && <span className="block text-[12px] text-[var(--mute)]">+ {r.g2}</span>}</td>
                <td data-l="Prix" className="border-b border-[var(--line)] py-2 pr-2 text-right num">{prix(r)}{r.nc ? <span className="block text-[12px] text-[var(--mute)]">{r.nc} catégories</span> : null}</td>
                <td data-l="Alertes" className="border-b border-[var(--line)] py-2 pr-2">{badges(r)}</td>
                <td className="border-b border-[var(--line)] py-2 text-right"><button onClick={() => ouvrir(r)} className="h-11 rounded border border-[var(--ink)] px-3 text-[14px] font-semibold hover:bg-[var(--ink)] hover:text-[var(--bg)]">Fiche</button></td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan="7" className="py-6 text-[var(--mute)]">Aucun spectacle ne correspond aux filtres.</td></tr>}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/* ---------- Fiche détaillée ---------- */
function Fiche({ r, fermer }) {
  useEffect(() => { const f = (e) => e.key === "Escape" && fermer(); window.addEventListener("keydown", f); return () => window.removeEventListener("keydown", f); }, []);
  if (!r) return null;
  const L = ({ k, v }) => v == null || v === "" ? null : <div className="border-b border-[var(--line)] py-2"><dt className="text-[13px] text-[var(--mute)]">{k}</dt><dd className="m-0">{v}</dd></div>;
  return (
    <div className="fixed inset-0 z-20 flex justify-end bg-black/30" onClick={fermer} role="dialog" aria-modal="true" aria-label={`Fiche ${r.titre}`}>
      <aside className="h-full w-full max-w-[440px] overflow-y-auto bg-[var(--bg)] p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3">
          <div><p className="text-[13px] font-semibold" style={{ color: poleCol(r.pole) }}>{r.lieu}</p><h2 className="text-[24px] font-bold leading-tight">{r.titre}</h2></div>
          <button onClick={fermer} className="h-11 rounded border border-[var(--line)] px-3 font-semibold" autoFocus>Fermer</button>
        </div>
        <div className="mt-3">{badges(r)}</div>
        <dl className="mt-3">
          <L k="Date(s)" v={r.datesNote || (r.dates.length ? r.dates.map((d) => fmtDate(d, r.heureNd)).join(" ; ") : "Non relevée")} />
          <L k="Genre commun" v={`${r.g}${r.g2 ? " + " + r.g2 : ""} — confiance : ${r.conf || "N/D"}`} />
          <L k="Libellé d'origine" v={r.libSource || r.lib} />
          <L k="Grille et prix" v={r.grille} />
          <L k="Indice de tension" v={r.nc ? `${r.ep} catégorie(s) épuisée(s) sur ${r.nc} = ${(r.ep / r.nc).toFixed(2).replace(".", ",")}` : null} />
          <L k="Remplissage visible" v={r.rempl} />
          <L k="Catégorie premium" v={r.prem} />
          <L k="Écart entre sources" v={r.ecart} />
          <L k="Séance relevée" v={r.seance} />
          <L k="Méthode" v={r.methode} />
          <L k="Marge d'erreur" v="Non chiffrée : places du producteur, invitations, guichet et autres canaux invisibles en ligne." />
          <L k="Source et horodatage" v={`${r.source} · relevé ${r.releve.length > 10 ? "le " + fmtDate(r.releve) + " (UTC)" : "le 09/12/2026"}`} />
        </dl>
        {r.liens.length > 0 && <div className="mt-3 flex flex-wrap gap-2">{r.liens.map(([t, u]) => <a key={u} href={u} target="_blank" rel="noopener" className="inline-flex h-11 items-center rounded bg-[var(--ink)] px-3 text-[14px] font-semibold text-[var(--bg)]">{t} ↗</a>)}</div>}
      </aside>
    </div>
  );
}

/* ---------- Spécification ---------- */
function Spec() {
  const S = ({ t, children }) => <section className="mt-6"><h2 className="text-[22px] font-bold">{t}</h2><div className="mt-2 max-w-[860px] space-y-2 text-[16px]">{children}</div></section>;
  return (
    <div>
      <S t="Objet">
        <p>L'espace « Veille à venir » montre, pour les semaines et mois qui viennent, ce que programment les salles concurrentes et quels signaux de demande ou de prix elles envoient. Il sert la programmation (créneaux, producteurs) et le pricing (grilles, promotions).</p>
      </S>
      <S t="Filtres">
        <ul className="list-disc pl-5">
          <li><b>Pôle LSM</b> : Tous, Grande Seine, Auditorium. Chaque spectacle concurrent est rattaché au pôle qu'il concurrence : Dôme et Accor Arena → Grande Seine ; TCE et concerts classiques, opéras en concert et concerts en famille de la Philharmonie → Auditorium ; ciné-concerts, jazz, pop, rap et soirées de la Philharmonie → Grande Seine.</li>
          <li><b>Salle</b> : choix multiple ; La Seine Musicale apparaît comme ligne de référence.</li>
          <li><b>Genre commun</b> : les 23 catégories de La Seine Musicale ; un spectacle correspond s'il y figure en genre principal ou secondaire.</li>
          <li><b>Mois</b> : de décembre 2026 à mars 2028, aussi sélectionnable en cliquant sur une colonne du calendrier.</li>
        </ul>
      </S>
      <S t="Calendrier">
        <ul className="list-disc pl-5">
          <li>Une ligne par salle, une colonne par mois ; la cellule compte les représentations relevées, plus foncée quand elles sont nombreuses.</li>
          <li>« · » signifie non relevé, à distinguer de 0 (relevé, aucune date). Les mois de juillet et août sont hachurés : aucune date au Dôme, 4 entrées seulement au TCE en juillet.</li>
          <li>Le TCE n'a que des comptages mensuels d'entrées de calendrier : ils s'affichent quand aucun filtre de genre n'est actif. La Philharmonie est comptée date par date jusqu'au 6 mars 2027, où s'arrête la liste relevée.</li>
          <li>Les longues séries (10 représentations ou plus, ou dates non publiées) sont tracées à l'échelle du temps : Le Roi Soleil, The Rise, Dalida in Paradisco ; Le Lac des cygnes pour La Seine Musicale.</li>
        </ul>
      </S>
      <S t="Tableau et badges">
        <ul className="list-disc pl-5">
          <li>Colonnes : spectacle et pôle, première date, nombre de représentations, genre commun (libellé d'origine et confiance au survol), prix minimum et maximum en € TTC hors frais avec le nombre de catégories, alertes, bouton « Fiche ».</li>
          <li><b>Catégorie épuisée</b> : au moins une catégorie « Épuisé » au relevé ; remplacé par le statut quand la date est complète ou en liste d'attente.</li>
          <li><b>Promo active −X %</b> : promotion visible, avec la réduction maximale relevée (de 20 à 50 % au Dôme) ; « Ticketmaster &lt; site » quand seul un écart de prix la signale.</li>
          <li><b>Format nostalgie</b> : hommage ou format revival, selon le classement de l'audit du Dôme.</li>
          <li><b>Tarif Platinum</b> : prix dynamique, exclu des comparaisons. L'audit Accor Arena le signale sur certains spectacles Live Nation sans en nommer : aucun spectacle ne porte ce badge à ce jour.</li>
          <li>La fiche détaillée reprend grille, indice de tension, méthode, marge, source, horodatage et liens vers les pages d'origine.</li>
        </ul>
      </S>
      <S t="Couverture des données au 9 décembre 2026">
        <ul className="list-disc pl-5">
          <li>Dôme de Paris : 30 spectacles et 98 représentations datées (Dalida in Paradisco sans dates publiées).</li>
          <li>Philharmonie : 60 dates de la Grande salle Pierre Boulez du 9 décembre 2026 au 6 mars 2027 (48 spectacles), relevées sur l'agenda public avec grille, catégories épuisées et statut ; plus 1 date en Salle des concerts citée dans l'audit. Le genre commun est attribué à partir de la catégorie du site (« Choix de l'équipe » quand elle ne suffit pas).</li>
          <li>TCE : 5 spectacles et les entrées mensuelles du calendrier ; statuts par date encore à relever.</li>
          <li>Accor Arena : aucun spectacle relevé ligne à ligne dans l'audit ; la salle reste listée, vide.</li>
          <li>La Seine Musicale : 6 spectacles relevés, en référence.</li>
        </ul>
        <p>Tout classement de genre absent des audits est marqué « Choix de l'équipe ». Le remplissage visible reste une estimation : places du producteur, invitations et ventes au guichet ou par d'autres canaux n'apparaissent pas.</p>
      </S>
      <S t="Sources">
        <ul className="list-disc pl-5">
          <li>{SRC.dome}.</li><li>{SRC.philhaCsv} (fichier releve-1_grande-salle_2026-12-09.csv).</li><li>{SRC.philha}.</li><li>{SRC.tce}.</li><li>Synthèse finale – Audit Accor Arena (Chris).</li><li>{SRC.lsm}.</li>
        </ul>
        <p className="text-[14px] text-[var(--mute)]">Maquette et spécification réalisées avec Claude (Anthropic, Claude Opus 5.5) à partir de ces seules sources.</p>
      </S>
    </div>
  );
}

/* ---------- Application ---------- */
function App() {
  const [vue, setVue] = useState(location.hash === "#specification" ? "spec" : "maquette");
  useEffect(() => { const f = () => setVue(location.hash === "#specification" ? "spec" : "maquette"); window.addEventListener("hashchange", f); return () => window.removeEventListener("hashchange", f); }, []);
  const [pole, setPole] = useState("Tous");
  const [salles, setSalles] = useState(new Set(SALLES.map((s) => s.id)));
  const [genre, setGenre] = useState("Tous");
  const [mois, setMois] = useState("Tous");
  const [fiche, setFiche] = useState(null);
  const filtres = { pole, salles, genre, mois };

  const base = DATA.filter((r) => salles.has(r.salle) && (pole === "Tous" || r.pole === pole) && (genre === "Tous" || r.g === genre || r.g2 === genre));
  const rows = base.filter((r) => mois === "Tous" || r.dates.some((d) => d.startsWith(mois)) || (r.fin && mois >= r.date.slice(0, 7) && mois <= r.fin.slice(0, 7)));

  const dome = DATA.filter((r) => r.salle === "DOME");
  const domeRep = dome.reduce((s, r) => s + r.dates.length, 0);
  const deux = dome.filter((r) => r.nrep >= 20).reduce((s, r) => s + r.dates.length, 0);
  const chiffres = [
    ["Spectacles affichés", rows.length],
    ["Représentations datées", rows.reduce((s, r) => s + r.dates.length, 0)],
    ["Avec catégorie épuisée", rows.filter((r) => r.ep > 0 || estComplet(r.statut)).length],
    ["Promotion active", rows.filter((r) => r.promo).length],
    ["Format nostalgie", rows.filter((r) => r.nost).length],
    ["Tarif Platinum", rows.filter((r) => r.platinum).length],
  ];
  const toggleSalle = (id) => { const n = new Set(salles); n.has(id) ? n.delete(id) : n.add(id); setSalles(n); };
  const reset = () => { setPole("Tous"); setSalles(new Set(SALLES.map((s) => s.id))); setGenre("Tous"); setMois("Tous"); };

  return (
    <div className="mx-auto max-w-[1240px] px-4 pb-16 pt-5 sm:px-6">
      <nav className="flex flex-wrap items-center gap-2 border-b border-[var(--line)] pb-3" aria-label="Vues">
        <a href="#maquette" className={`rounded px-3 py-2 text-[14px] font-semibold ${vue === "maquette" ? "bg-[var(--ink)] text-[var(--bg)]" : ""}`}>Maquette</a>
        <a href="#specification" className={`rounded px-3 py-2 text-[14px] font-semibold ${vue === "spec" ? "bg-[var(--ink)] text-[var(--bg)]" : ""}`}>Spécification</a>
        <span className="ml-auto text-[13px] text-[var(--mute)]">Données des audits · relevé du 09/12/2026</span>
      </nav>

      <header className="mt-5">
        <p className="text-[14px] font-semibold text-[var(--mute)]">Veille à venir</p>
        <h1>Au Dôme, deux séries font {deux} des {domeRep} représentations datées, et l'été est vide</h1>
      </header>

      {vue === "spec" ? <Spec /> : (<>
        <div className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded border border-[var(--line)] bg-[var(--line)] sm:grid-cols-3 lg:grid-cols-6">
          {chiffres.map(([k, v]) => <div key={k} className="bg-[var(--bg)] p-3"><div className="num text-[28px] font-bold leading-none">{v}</div><div className="mt-1 text-[13px] text-[var(--mute)]">{k}</div></div>)}
        </div>

        <section aria-label="Filtres" className="sticky top-0 z-10 mt-4 border-y border-[var(--line)] bg-[var(--bg)] py-3">
          <div className="flex flex-wrap items-end gap-3">
            <div role="group" aria-label="Pôle LSM" className="flex rounded border border-[var(--line)]">
              {[["Tous", "Tous"], ["GS", "Grande Seine"], ["AU", "Auditorium"]].map(([v, t]) => <button key={v} onClick={() => setPole(v)} aria-pressed={pole === v} className="h-11 px-3 text-[14px] font-semibold" style={pole === v ? { background: v === "Tous" ? "var(--ink)" : poleCol(v), color: v === "Tous" ? "var(--bg)" : "#fff" } : {}}>{t}</button>)}
            </div>
            <label className="text-[13px] text-[var(--mute)]">Genre commun<br />
              <select id="genre" value={genre} onChange={(e) => setGenre(e.target.value)} className="h-11 w-[230px] rounded border border-[var(--line)] bg-[var(--bg)] px-2 text-[16px] text-[var(--ink)]"><option>Tous</option>{GENRES.map((g) => <option key={g}>{g}</option>)}</select>
            </label>
            <label className="text-[13px] text-[var(--mute)]">Mois<br />
              <select id="mois" value={mois} onChange={(e) => setMois(e.target.value)} className="h-11 w-[190px] rounded border border-[var(--line)] bg-[var(--bg)] px-2 text-[16px] text-[var(--ink)]"><option value="Tous">Tous les mois</option>{MOIS.map((k) => <option key={k} value={k}>{moisLib(k)}</option>)}</select>
            </label>
            <button onClick={reset} className="h-11 rounded border border-[var(--line)] px-3 text-[14px] font-semibold">Réinitialiser</button>
          </div>
          <div role="group" aria-label="Salles" className="mt-2 flex flex-wrap gap-2">
            {SALLES.map((s) => <button key={s.id} onClick={() => toggleSalle(s.id)} aria-pressed={salles.has(s.id)} className={`h-9 rounded-full border px-3 text-[13px] font-semibold ${salles.has(s.id) ? "border-[var(--ink)] bg-[var(--panel)]" : "border-[var(--line)] text-[var(--mute)] line-through"}`}>{s.nom}</button>)}
          </div>
        </section>

        <Calendrier rows={base} filtres={filtres} setMois={setMois} />
        <Tableau rows={rows} ouvrir={setFiche} />
        <p className="mt-4 text-[13px] text-[var(--mute)]">Prix faciaux relevés le 09/12/2026, TTC hors frais. Remplissage et statuts : estimation, marge non chiffrée. Genres « Choix de l'équipe » à valider.</p>
        <Fiche r={fiche} fermer={() => setFiche(null)} />
      </>)}
    </div>
  );
}

ReactDOM.createRoot(document.getElementById("root")).render(<App />);
