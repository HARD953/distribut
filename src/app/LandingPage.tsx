"use client";

/*
  Page de présentation (avant connexion) : ce qu'est LanfiaLink, pour qui, comment ça marche.
  Contenu tiré de l'Analyse stratégique (août 2026) et des Argumentaires commerciaux (sept. 2026).
*/
import React from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight, BadgeCheck, BarChart3, Building2, Camera, CheckCircle2, Code2, Eye, Factory, Fingerprint, Gauge,
  Landmark, Link2, LogIn, Map as MapIcon, MapPin, MessageSquare, Radar, ShieldCheck, Smartphone, Store, Target,
  Truck, Wallet, WifiOff, Zap, LayoutDashboard, Lock, History, Users,
} from "lucide-react";
import { useAuth } from "./AuthContext";

const NAV = [
  { href: "#plateforme", label: "La plateforme" },
  { href: "#solutions", label: "Solutions" },
  { href: "#parcours", label: "Comment ça marche" },
  { href: "#applis", label: "Applications" },
  { href: "#confiance", label: "Confiance" },
];

const PILOT = [
  { value: "1 049", label: "points de vente recensés" },
  { value: "98,5 %", label: "positions GPS valides" },
  { value: "216", label: "boutiques éligibles au branding" },
  { value: "3", label: "communes pilotes : Cocody, Abobo, Treichville" },
];

const PAINS = [
  { icon: Radar, title: "Des zones blanches invisibles", text: "Les réseaux historiques ne montrent que les boutiques déjà servies. Le potentiel non couvert reste hors radar." },
  { icon: Target, title: "Un effort commercial dispersé", text: "Toutes les boutiques reçoivent le même effort, alors qu'elles n'ont pas le même potentiel." },
  { icon: Camera, title: "Des budgets terrain sans preuve", text: "Branding, PLV, activations : difficile de prouver ce qui a été fait, où, et avec quel résultat." },
  { icon: Wallet, title: "Des boutiques bloquées par la trésorerie", text: "Un commerçant régulier n'a pas d'historique formel pour obtenir un financement de stock." },
];

const METHOD = [
  { icon: Eye, step: "Voir", text: "Recenser, géolocaliser et vérifier chaque point de vente, avec photos et preuve GPS." },
  { icon: Gauge, step: "Choisir", text: "Segmenter, scorer et prioriser les boutiques selon vos propres critères." },
  { icon: Zap, step: "Agir", text: "Prospecter, distribuer, brander, activer : tournées, missions et commandes." },
  { icon: BadgeCheck, step: "Prouver", text: "GPS, photos horodatées, statuts et reporting : chaque action est vérifiable." },
];

const SCORE = [
  { label: "Potentiel commercial", weight: 30, text: "Type, emplacement, capacité, assortiment, flux observés" },
  { label: "Régularité opérationnelle", weight: 25, text: "Fréquence des commandes, visites, disponibilité" },
  { label: "Fiabilité de paiement", weight: 25, text: "Ponctualité, incidents, régularité des flux" },
  { label: "Qualité et conformité", weight: 10, text: "Litiges, vérifications, cohérence des informations" },
  { label: "Dynamique de croissance", weight: 10, text: "Évolution des volumes et de l'assortiment" },
];

const SOLUTIONS = [
  { icon: BarChart3, name: "Intelligence", promise: "Savoir où vendre et où investir", text: "Cartes de potentiel, zones blanches, segments, analyse des points de vente et tableaux de bord." },
  { icon: Zap, name: "Activate", promise: "Exécuter et prouver une activation", text: "Campagnes, missions d'agents, photos avant/après géolocalisées, validation par un superviseur." },
  { icon: MapIcon, name: "Route", promise: "Optimiser la force de vente", text: "Tournées ordonnées, visites prouvées par GPS, contrôle de la disponibilité des produits en rayon." },
  { icon: Link2, name: "Connect", promise: "Relier boutique, distributeur et commande", text: "Catalogues, commandes, livraisons, litiges et ventes des vendeurs-livreurs, suivis en un seul endroit." },
  { icon: Wallet, name: "Pay", promise: "Orchestrer les paiements", text: "Demandes de paiement via des partenaires agréés (Orange Money…), confirmation et rapprochement." },
  { icon: Landmark, name: "Finance", promise: "Débloquer du stock financé", text: "Pré-éligibilité, dossier, transmission au partenaire, décaissement et suivi du remboursement." },
  { icon: Code2, name: "API", promise: "Ouvrir le Merchant Graph", text: "Accès sécurisé par clé pour les systèmes partenaires, limité aux marchands consentants." },
  { icon: ShieldCheck, name: "Compliance", promise: "Sécuriser le branding", text: "Autorisations, taxes de publicité, échéances et renouvellements des opérations de branding." },
];

const JOURNEY = ["Identifier", "Qualifier", "Activer", "Vendre", "Payer", "Scorer", "Financer", "Fidéliser"];

// Photos libres (Wikimedia Commons), créditées en pied de page comme l'exigent leurs licences.
const PHOTOS = {
  alimentation: { src: "/photos/boutique-alimentation.jpg", alt: "Boutique d'alimentation de quartier, rayons de produits de grande consommation", credit: "SAgbley", license: "CC BY-SA 4.0", url: "https://commons.wikimedia.org/wiki/File:Provision_Store.jpg" },
  quincaillerie: { src: "/photos/quincaillerie-abidjan.jpg", alt: "Quincaillerie de quartier à Abidjan, tenue par une commerçante", credit: "Aman ADO", license: "CC BY-SA 4.0", url: "https://commons.wikimedia.org/wiki/File:Quincaillerie_d%27Abidjan_tenu_par_une_femme.jpg" },
  superetteClient: { src: "/photos/superette-client.jpg", alt: "Supérette : une vendeuse sert un client au comptoir", credit: "Aristidek5maya", license: "CC BY-SA 4.0", url: "https://commons.wikimedia.org/wiki/File:Femme_commerciale_3.jpg" },
  superetteCaisse: { src: "/photos/superette-caisse.jpg", alt: "Caissière d'une supérette devant les rayons", credit: "Aristidek5maya", license: "CC BY-SA 4.0", url: "https://commons.wikimedia.org/wiki/File:Caissi%C3%A8re_d%27une_sup%C3%A9rette.jpg" },
  grossiste: { src: "/photos/quincaillerie-grossiste.jpg", alt: "Quincaillerie grossiste au bord d'une route, en Afrique de l'Ouest", credit: "4MAPS", license: "CC BY 4.0", url: "https://commons.wikimedia.org/wiki/File:Quincaillerie_A.A.D_(Abdou_Alima_Diop)_Cit%C3%A9_APIX_06.jpg" },
  etals: { src: "/photos/etals-quartier.jpg", alt: "Étals de quartier à Abidjan, avec un kiosque Orange Money", credit: "Serein", license: "CC BY-SA 3.0", url: "https://commons.wikimedia.org/wiki/File:Vendeurs_rue_Abidjan.JPG" },
  plateau: { src: "/photos/plateau-nuit.jpg", alt: "Le Plateau d'Abidjan de nuit, depuis le pont Alassane Ouattara", credit: "Edison McCullen", license: "CC BY 4.0", url: "https://commons.wikimedia.org/wiki/File:Le_Plateau_depuis_le_Pont_ADO_%E2%80%93_Abidjan.jpg" },
};

const FIELD_GALLERY = [
  { photo: PHOTOS.quincaillerie, caption: "Quincaillerie de quartier", note: "Abidjan : un commerce de proximité souvent absent des fichiers" },
  { photo: PHOTOS.superetteClient, caption: "Supérette", note: "un client, une vente, une donnée à valoriser" },
  { photo: PHOTOS.etals, caption: "Boutique de rue", note: "à côté du kiosque mobile money" },
  { photo: PHOTOS.superetteCaisse, caption: "À la caisse", note: "paiement, crédit, réassort : tout passe par là" },
  { photo: PHOTOS.grossiste, caption: "Quincaillerie grossiste", note: "le distributeur qui approvisionne le quartier" },
];

const APPS = [
  {
    icon: LayoutDashboard, name: "Tableau de bord", who: "Marques, distributeurs, partenaires, équipe LanfiaLink",
    points: ["Merchant Graph et passeport de chaque boutique", "Ciblage, tournées, activations et preuves", "Commandes, paiements, crédit et financement", "Qualité des données, intelligence et API"],
  },
  {
    icon: MapPin, name: "LanfiaLink Terrain", who: "Agents et superviseurs sur le terrain",
    capture: { src: "/captures/terrain-tournee.jpg", alt: "LanfiaLink Terrain : tournée du jour avec une visite prouvée par GPS" },
    points: ["Recensement des boutiques avec GPS et photos", "Tournées, visites prouvées, contrôle de disponibilité", "Missions d'activation, validation par le superviseur", "Fonctionne hors ligne, envoi au retour du réseau"],
  },
  {
    icon: Store, name: "LanfiaLink Commerce", who: "Vendeurs-livreurs et boutiques",
    capture: { src: "/captures/commerce-boutique.jpg", alt: "LanfiaLink Commerce : accueil d'une boutique avec son LanfiaScore détaillé" },
    points: ["Ventes ambulantes et aux boutiques, stock du vendeur-livreur", "Commandes aux distributeurs, réassort suggéré", "Paiement, crédit boutique, financement de stock", "Reçus par WhatsApp ou SMS, langues locales"],
  },
];

const AUDIENCES = [
  { icon: Factory, who: "Marques FMCG et importateurs", need: "« Où sont mes prochaines ventes ? »", answer: "Repérer les boutiques et microzones à potentiel, choisir où lancer et activer, mesurer le retour." },
  { icon: Truck, who: "Distributeurs et grossistes", need: "« Comment couvrir plus de boutiques utiles par jour ? »", answer: "Prioriser les tournées, réduire les zones blanches, suivre commandes et commerciaux." },
  { icon: Building2, who: "Banques, microfinances, fintechs", need: "« Quels commerçants financer, et comment suivre ? »", answer: "Accéder à des marchands qualifiés et scorés, recevoir des dossiers, suivre les remboursements." },
  { icon: Store, who: "Boutiques de quartier", need: "« Comment commander, payer et grandir ? »", answer: "Commander, payer, accéder au crédit et au financement de stock grâce à leur historique." },
];

const TRUST = [
  { icon: Fingerprint, title: "Un identifiant unique par boutique", text: "Le Merchant ID relie visites, commandes, paiements, activations et litiges, sans doublon." },
  { icon: History, title: "Une donnée fraîche et datée", text: "Chaque information porte sa date de vérification, sa source et son niveau de confiance." },
  { icon: Users, title: "Le consentement du commerçant", text: "Rien n'est partagé avec un partenaire sans l'accord enregistré de la boutique." },
  { icon: Lock, title: "Des accès par rôle", text: "Chaque utilisateur ne voit que son périmètre ; les accès des partenaires sont journalisés." },
  { icon: Landmark, title: "Des partenaires agréés", text: "Paiements et crédits sont portés par des établissements réglementés ; LanfiaLink orchestre." },
  { icon: Camera, title: "Des preuves terrain", text: "Photos horodatées et positions GPS pour chaque visite, mission et mise à jour." },
];

function Section({ id, kicker, title, intro, children, tone = "white" }: {
  id?: string; kicker: string; title: string; intro?: string; children: React.ReactNode; tone?: "white" | "soft";
}) {
  return (
    <section id={id} className={`scroll-mt-20 px-4 py-16 sm:px-6 sm:py-20 ${tone === "soft" ? "bg-[#F0F5F9]" : "bg-white"}`}>
      <div className="mx-auto max-w-6xl">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#0D6FAB]">{kicker}</p>
        <h2 className="mt-2 max-w-3xl text-2xl font-extrabold leading-tight text-[#0D1B2A] sm:text-3xl">{title}</h2>
        {intro && <p className="mt-3 max-w-3xl text-base leading-relaxed text-[#4A6278]">{intro}</p>}
        <div className="mt-10">{children}</div>
      </div>
    </section>
  );
}

/** Aperçu d'un passeport marchand : ce que la plateforme sait d'une boutique. */
function MerchantCard() {
  return (
    <div className="relative mx-auto w-full max-w-sm rounded-2xl border border-white/15 bg-white p-5 text-[#0D1B2A] shadow-2xl shadow-black/30" aria-label="Exemple de fiche marchand">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#6B8299]">Merchant ID · LL-CI-0000020</p>
          <p className="mt-1 text-lg font-extrabold">Boutique Aminata</p>
          <p className="text-sm text-[#4A6278]">Blockhaus, Cocody · Supérette</p>
        </div>
        <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-full border-4 border-[#1A8FD1]">
          <span className="text-lg font-extrabold leading-none">72</span>
          <span className="text-[9px] font-bold text-[#6B8299]">SCORE B</span>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-1.5">
        <span className="inline-flex items-center gap-1 rounded-full bg-[#E6F6EE] px-2 py-0.5 text-[11px] font-bold text-[#0B6B45]"><MapPin size={11} /> GPS vérifié il y a 12 j</span>
        <span className="inline-flex items-center gap-1 rounded-full bg-[#E8F0FA] px-2 py-0.5 text-[11px] font-bold text-[#0D6FAB]"><ShieldCheck size={11} /> Accord de partage</span>
        <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF2E6] px-2 py-0.5 text-[11px] font-bold text-[#B5520F]"><Wallet size={11} /> Éligible au financement</span>
      </div>
      <ul className="mt-4 space-y-2.5 border-t border-[#E3EBF2] pt-4 text-sm">
        {[
          { icon: CheckCircle2, color: "text-[#0B6B45]", text: "Visite prouvée · 1 m de la boutique", when: "auj." },
          { icon: Truck, color: "text-[#0D6FAB]", text: "Commande livrée · 82 000 FCFA", when: "il y a 3 j" },
          { icon: Zap, color: "text-[#E8722D]", text: "Mission d'activation validée", when: "il y a 9 j" },
          { icon: Landmark, color: "text-[#4B2A94]", text: "Financement remboursé à 100 %", when: "il y a 1 mois" },
        ].map((e) => (
          <li key={e.text} className="flex items-center gap-2.5">
            <e.icon size={15} className={`shrink-0 ${e.color}`} aria-hidden />
            <span className="flex-1 text-[#2A4A62]">{e.text}</span>
            <span className="text-xs text-[#8AAABF]">{e.when}</span>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-center text-[11px] text-[#8AAABF]">Exemple illustratif</p>
    </div>
  );
}

export default function LandingPage() {
  const { user } = useAuth();
  const cta = user
    ? { href: "/dashboard", label: "Ouvrir le tableau de bord", short: "Tableau de bord", icon: LayoutDashboard }
    : { href: "/login", label: "Se connecter", short: "Connexion", icon: LogIn };

  return (
    <div className="min-h-screen bg-white font-sans text-[#0D1B2A] antialiased">
      {/* En-tête */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#0D1B2A]/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <a href="#top" className="flex items-center gap-2.5 text-white" aria-label="LanfiaLink, retour en haut">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#1A8FD1]"><Store size={18} aria-hidden /></span>
            <span className="text-lg font-extrabold tracking-tight">LanfiaLink</span>
          </a>
          <nav aria-label="Sections" className="hidden items-center gap-6 lg:flex">
            {NAV.map((n) => (
              <a key={n.href} href={n.href} className="text-sm font-semibold text-white/75 transition hover:text-white focus-visible:text-white">{n.label}</a>
            ))}
          </nav>
          <Link href={cta.href} className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-xl bg-[#1A8FD1] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#0D6FAB] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4FB3E8]">
            <cta.icon size={16} aria-hidden /> <span className="sm:hidden">{cta.short}</span><span className="hidden sm:inline">{cta.label}</span>
          </Link>
        </div>
      </header>

      <main id="top">
        {/* Accroche */}
        <section className="relative overflow-hidden bg-[#0D1B2A] px-4 pb-16 pt-14 text-white sm:px-6 sm:pb-24 sm:pt-20">
          <Image src={PHOTOS.alimentation.src} alt="" fill priority sizes="100vw" className="object-cover opacity-60" />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0D1B2A] via-[#0D1B2A]/85 to-[#0D1B2A]/35" aria-hidden />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-[#0D1B2A] to-transparent" aria-hidden />
          <div className="pointer-events-none absolute inset-0 opacity-40" aria-hidden
            style={{ backgroundImage: "radial-gradient(circle at 15% 20%, rgba(26,143,209,0.35), transparent 40%), radial-gradient(circle at 85% 70%, rgba(79,179,232,0.25), transparent 45%)" }} />
          <div className="relative mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-[1.15fr_1fr]">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-semibold text-[#9FD3F2]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#4FB3E8]" aria-hidden /> Infrastructure du commerce de proximité · Côte d&apos;Ivoire et UEMOA
              </p>
              <h1 className="mt-5 text-3xl font-extrabold leading-[1.1] tracking-tight sm:text-5xl">
                Le commerce de proximité, enfin <span className="text-[#4FB3E8]">visible, ciblable et activable.</span>
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-white/80 sm:text-lg">
                LanfiaLink vous dit où sont les points de vente, lesquels valent la peine d&apos;être ciblés, comment les activer
                et comment suivre l&apos;exécution, puis relie leurs commandes aux paiements et au financement.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href={cta.href} className="inline-flex items-center gap-2 rounded-xl bg-[#1A8FD1] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#0D6FAB] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4FB3E8]">
                  <cta.icon size={17} aria-hidden /> {cta.label}
                </Link>
                <a href="#plateforme" className="inline-flex items-center gap-2 rounded-xl border border-white/25 px-5 py-3 text-sm font-bold text-white transition hover:bg-white/10">
                  Découvrir la plateforme <ArrowRight size={16} aria-hidden />
                </a>
              </div>
            </div>
            <MerchantCard />
          </div>

          {/* Preuves du pilote */}
          <div className="relative mx-auto mt-14 max-w-6xl">
            <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-white/10 bg-white/10 lg:grid-cols-4">
              {PILOT.map((s) => (
                <div key={s.label} className="bg-[#0D1B2A] p-5">
                  <dt className="sr-only">{s.label}</dt>
                  <dd className="text-2xl font-extrabold text-white sm:text-3xl">{s.value}</dd>
                  <dd className="mt-1 text-xs leading-snug text-white/65 sm:text-sm">{s.label}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-3 text-xs text-white/50">Pilote de recensement, septembre 2026 : preuve de capacité opérationnelle, pas une estimation du marché.</p>
          </div>
        </section>

        {/* Problème */}
        <Section id="plateforme" kicker="Le constat" title="Les marques et distributeurs déploient encore leur effort terrain à l'aveugle."
          intro="Des centaines de milliers de boutiques font vivre la distribution en Afrique de l'Ouest. Elles restent pourtant mal connues, inégalement couvertes et sans accès aux services financiers.">
          {/* Le terrain en images */}
          <div className="mb-10 grid auto-rows-[160px] grid-cols-2 gap-3 sm:auto-rows-[190px] lg:grid-cols-4">
            {FIELD_GALLERY.map((g, i) => (
              <figure key={g.caption}
                className={`group relative overflow-hidden rounded-2xl bg-[#0D1B2A] ${i === 0 ? "col-span-2 row-span-2" : ""}`}>
                <Image src={g.photo.src} alt={g.photo.alt} fill sizes={i === 0 ? "(min-width: 1024px) 50vw, 100vw" : "(min-width: 1024px) 25vw, 50vw"}
                  className="object-cover transition duration-500 group-hover:scale-105" />
                <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-3 pt-10 text-white">
                  <span className="block text-sm font-bold">{g.caption}</span>
                  <span className="hidden text-xs text-white/80 sm:block">{g.note}</span>
                </figcaption>
              </figure>
            ))}
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {PAINS.map((p) => (
              <article key={p.title} className="rounded-2xl border border-[#E3EBF2] p-5">
                <p.icon size={22} className="text-[#E8722D]" aria-hidden />
                <h3 className="mt-3 font-bold">{p.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[#4A6278]">{p.text}</p>
              </article>
            ))}
          </div>
          <div className="mt-10 rounded-2xl bg-[#0D1B2A] p-6 text-white sm:p-8">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#4FB3E8]">Notre méthode</p>
            <p className="mt-2 text-lg font-bold sm:text-xl">On ne vend pas une base de boutiques : on aide à prendre une meilleure décision commerciale, boutique par boutique.</p>
            <ol className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {METHOD.map((m, i) => (
                <li key={m.step} className="rounded-xl bg-white/5 p-4">
                  <div className="flex items-center gap-2">
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#1A8FD1] text-xs font-extrabold">{i + 1}</span>
                    <m.icon size={17} className="text-[#4FB3E8]" aria-hidden />
                    <span className="font-extrabold">{m.step}</span>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-white/75">{m.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </Section>

        {/* Merchant Graph et LanfiaScore */}
        <Section tone="soft" kicker="Le cœur de la plateforme" title="Chaque boutique devient un actif de données vivant."
          intro="Le Merchant Graph relie chaque point de vente à son propriétaire, son emplacement, ses produits, ses distributeurs, ses commandes, ses paiements, ses activations et ses incidents.">
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-2xl bg-white p-6 shadow-sm">
              <div className="flex items-center gap-2"><Fingerprint size={20} className="text-[#0D6FAB]" aria-hidden /><h3 className="font-extrabold">Merchant ID et passeport marchand</h3></div>
              <p className="mt-2 text-sm leading-relaxed text-[#4A6278]">
                Un identifiant unique, stable malgré les changements de téléphone, d&apos;agent ou de campagne. Tout s&apos;y rattache :
                visites, commandes, livraisons, paiements, activations, litiges et photos de preuve.
              </p>
              <ul className="mt-4 space-y-2 text-sm text-[#2A4A62]">
                {["Identité, contact, type de boutique et ancienneté", "Position GPS, commune, quartier, zone de chalandise", "Assortiment, marques présentes, disponibilité en rayon", "Commandes, livraisons, paiements, litiges", "Fraîcheur : date, source et niveau de confiance de chaque information"].map((t) => (
                  <li key={t} className="flex gap-2"><CheckCircle2 size={16} className="mt-0.5 shrink-0 text-[#1A8FD1]" aria-hidden />{t}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-2xl bg-white p-6 shadow-sm">
              <div className="flex items-center gap-2"><Gauge size={20} className="text-[#0D6FAB]" aria-hidden /><h3 className="font-extrabold">LanfiaScore : la capacité commerciale, sur 100</h3></div>
              <p className="mt-2 text-sm leading-relaxed text-[#4A6278]">
                Un score explicable, calculé sur des données observées et vérifiables. Il sert d&apos;abord à segmenter et prioriser ;
                partagé avec un partenaire financier, il aide à décider d&apos;un financement de stock.
              </p>
              <ul className="mt-4 space-y-3">
                {SCORE.map((s) => (
                  <li key={s.label}>
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="font-bold">{s.label}</span><span className="font-extrabold text-[#0D6FAB]">{s.weight} %</span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[#E3EBF2]" aria-hidden>
                      <div className="h-full rounded-full bg-[#1A8FD1]" style={{ width: `${(s.weight / 30) * 100}%` }} />
                    </div>
                    <p className="mt-1 text-xs text-[#6B8299]">{s.text}</p>
                  </li>
                ))}
              </ul>
              <p className="mt-4 rounded-lg bg-[#F0F5F9] px-3 py-2 text-xs text-[#4A6278]">Ce n&apos;est pas un score bancaire : c&apos;est un score de comportement commercial, validé avec les partenaires avant tout usage financier.</p>
            </div>
          </div>
        </Section>

        {/* Solutions */}
        <Section id="solutions" kicker="Solutions" title="Huit modules, un même réseau marchand."
          intro="Chaque organisation active les modules dont elle a besoin. Tous s'appuient sur la même base de boutiques vérifiées.">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {SOLUTIONS.map((s) => (
              <article key={s.name} className="group rounded-2xl border border-[#E3EBF2] p-5 transition hover:border-[#1A8FD1] hover:shadow-md">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E8F0FA] text-[#0D6FAB] transition group-hover:bg-[#1A8FD1] group-hover:text-white"><s.icon size={19} aria-hidden /></span>
                <h3 className="mt-3 font-extrabold">LanfiaLink {s.name}</h3>
                <p className="text-sm font-semibold text-[#0D6FAB]">{s.promise}</p>
                <p className="mt-2 text-sm leading-relaxed text-[#4A6278]">{s.text}</p>
              </article>
            ))}
          </div>
        </Section>

        {/* Parcours */}
        <Section id="parcours" tone="soft" kicker="Comment ça marche" title="Du recensement au financement, une boucle qui se renforce."
          intro="Plus une boutique utilise LanfiaLink, mieux son activité est documentée. Mieux elle est documentée, plus elle accède à des services. Plus elle accède à des services, plus ses volumes progressent.">
          <ol className="flex flex-wrap items-center gap-2" aria-label="Étapes de la chaîne de valeur">
            {JOURNEY.map((j, i) => (
              <li key={j} className="flex items-center gap-2">
                <span className={`rounded-full px-3.5 py-1.5 text-sm font-bold ${i < 4 ? "bg-white text-[#0D6FAB] shadow-sm" : "bg-[#0D1B2A] text-white"}`}>{j}</span>
                {i < JOURNEY.length - 1 && <ArrowRight size={15} className="text-[#8AAABF]" aria-hidden />}
              </li>
            ))}
          </ol>
          <div className="mt-8 grid gap-6 lg:grid-cols-3">
            {[
              { n: "1", title: "Sur le terrain", text: "Les agents recensent et vérifient les boutiques (GPS, photos), suivent leurs tournées et réalisent les missions d'activation, même sans réseau." },
              { n: "2", title: "Dans le commerce", text: "Boutiques et vendeurs-livreurs commandent, vendent et paient via l'application. Chaque flux enrichit le profil de la boutique et son LanfiaScore." },
              { n: "3", title: "Vers la finance", text: "Une boutique régulière devient éligible : le dossier est transmis à un partenaire, qui décaisse et dont les remboursements sont suivis dans la plateforme." },
            ].map((s) => (
              <div key={s.n} className="rounded-2xl bg-white p-6 shadow-sm">
                <span className="text-3xl font-extrabold text-[#C8D8E8]">{s.n}</span>
                <h3 className="mt-1 font-extrabold">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#4A6278]">{s.text}</p>
              </div>
            ))}
          </div>
          <div className="mt-6 rounded-2xl border-l-4 border-[#E8722D] bg-white p-5 shadow-sm">
            <p className="text-sm font-bold text-[#B5520F]">Exemple</p>
            <p className="mt-1 text-sm leading-relaxed text-[#2A4A62]">
              Une boutique dispose de 50 000 FCFA mais veut commander 100 000 FCFA. Son historique la rend éligible : un partenaire
              finance la différence, le distributeur est payé, la marchandise est livrée et le remboursement est suivi jusqu&apos;au solde.
            </p>
          </div>
        </Section>

        {/* Applications */}
        <Section id="applis" kicker="Applications" title="Trois outils, chacun pour son métier." intro="Deux applications mobiles pour le terrain et le commerce, un tableau de bord pour piloter. Captures réelles des applications.">
          <div className="grid gap-6 lg:grid-cols-2">
            {APPS.filter((a) => a.capture).map((a) => (
              <article key={a.name} className="flex flex-col gap-6 overflow-hidden rounded-3xl bg-[#F0F5F9] p-6 sm:flex-row sm:items-center">
                {/* Capture réelle de l'application, dans un cadre de téléphone */}
                <div className="mx-auto w-44 shrink-0 rounded-[2rem] bg-[#0D1B2A] p-2 shadow-xl shadow-[#0D1B2A]/25 sm:mx-0 sm:w-48">
                  <Image src={a.capture!.src} alt={a.capture!.alt} width={640} height={1385} sizes="200px"
                    className="h-auto w-full rounded-[1.6rem]" />
                </div>
                <div>
                  <div className="flex items-center gap-3">
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0D1B2A] text-white"><a.icon size={20} aria-hidden /></span>
                    <div>
                      <h3 className="font-extrabold">{a.name}</h3>
                      <p className="text-xs text-[#6B8299]">{a.who}</p>
                    </div>
                  </div>
                  <ul className="mt-4 space-y-2 text-sm text-[#2A4A62]">
                    {a.points.map((p) => (
                      <li key={p} className="flex gap-2"><CheckCircle2 size={16} className="mt-0.5 shrink-0 text-[#1A8FD1]" aria-hidden />{p}</li>
                    ))}
                  </ul>
                </div>
              </article>
            ))}
          </div>
          {APPS.filter((a) => !a.capture).map((a) => (
            <article key={a.name} className="mt-6 rounded-3xl border border-[#E3EBF2] p-6">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#1A8FD1] text-white"><a.icon size={20} aria-hidden /></span>
                <div>
                  <h3 className="font-extrabold">{a.name}</h3>
                  <p className="text-xs text-[#6B8299]">{a.who}</p>
                </div>
              </div>
              <ul className="mt-4 grid gap-2 text-sm text-[#2A4A62] sm:grid-cols-2">
                {a.points.map((p) => (
                  <li key={p} className="flex gap-2"><CheckCircle2 size={16} className="mt-0.5 shrink-0 text-[#1A8FD1]" aria-hidden />{p}</li>
                ))}
              </ul>
            </article>
          ))}
          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            {[
              { icon: WifiOff, text: "Pensé pour le réseau instable : saisies gardées sur le téléphone et envoyées sans doublon." },
              { icon: MessageSquare, text: "Commandes et reçus par SMS ou WhatsApp, pour les boutiques sans smartphone." },
              { icon: Smartphone, text: "Interfaces simples, en français et en langues locales, utilisables d'une main en boutique." },
            ].map((f) => (
              <p key={f.text} className="flex gap-3 rounded-xl bg-[#F0F5F9] p-4 text-sm text-[#2A4A62]">
                <f.icon size={18} className="mt-0.5 shrink-0 text-[#0D6FAB]" aria-hidden />{f.text}
              </p>
            ))}
          </div>
        </Section>

        {/* Pour qui */}
        <Section tone="soft" kicker="Pour qui" title="Une même plateforme, une réponse à chaque acteur de la chaîne.">
          <div className="grid gap-4 sm:grid-cols-2">
            {AUDIENCES.map((a) => (
              <article key={a.who} className="flex gap-4 rounded-2xl bg-white p-5 shadow-sm">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#E8F0FA] text-[#0D6FAB]"><a.icon size={20} aria-hidden /></span>
                <div>
                  <h3 className="font-extrabold">{a.who}</h3>
                  <p className="mt-0.5 text-sm font-semibold italic text-[#0D6FAB]">{a.need}</p>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#4A6278]">{a.answer}</p>
                </div>
              </article>
            ))}
          </div>
        </Section>

        {/* Confiance */}
        <Section id="confiance" kicker="Confiance" title="La qualité de la donnée est une promesse, pas une option."
          intro="LanfiaLink orchestre ; les paiements et les crédits restent portés par des partenaires agréés. La donnée est vérifiée, datée et partagée seulement avec l'accord du commerçant.">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {TRUST.map((t) => (
              <div key={t.title} className="flex gap-3 rounded-2xl border border-[#E3EBF2] p-5">
                <t.icon size={20} className="mt-0.5 shrink-0 text-[#0D6FAB]" aria-hidden />
                <div>
                  <h3 className="font-bold">{t.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-[#4A6278]">{t.text}</p>
                </div>
              </div>
            ))}
          </div>
        </Section>

        {/* Appel final */}
        <section className="relative overflow-hidden bg-[#0D1B2A] px-4 py-20 text-white sm:px-6">
          <Image src={PHOTOS.plateau.src} alt="" fill sizes="100vw" className="object-cover opacity-45" />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0D1B2A] via-[#0D1B2A]/85 to-[#0D1B2A]/40" aria-hidden />
          <div className="relative mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 md:flex-row md:items-center">
            <div className="max-w-2xl">
              <h2 className="text-2xl font-extrabold sm:text-3xl">Prêt à voir votre marché autrement ?</h2>
              <p className="mt-2 text-white/75">
                Connectez-vous à votre espace, ou lancez un Proof of Value de 30 à 45 jours sur 1 à 3 communes :
                carte, base qualifiée, segments prioritaires et recommandations.
              </p>
            </div>
            <Link href={cta.href} className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-[#1A8FD1] px-6 py-3.5 text-sm font-bold text-white transition hover:bg-[#0D6FAB] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4FB3E8]">
              <cta.icon size={17} aria-hidden /> {cta.label}
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-white/10 bg-[#0A1622] px-4 py-8 text-sm text-white/55 sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-col justify-between gap-3 sm:flex-row">
          <p><span className="font-bold text-white/80">LanfiaLink</span> · une solution LanfiaTech · Abidjan, Côte d&apos;Ivoire</p>
          <p>Infrastructure commerciale et de données du commerce de proximité</p>
        </div>
        <p className="mx-auto mt-4 max-w-6xl text-xs leading-relaxed text-white/40">
          Photos (Wikimedia Commons) :{" "}
          {Object.values(PHOTOS).map((ph, i, all) => (
            <React.Fragment key={ph.src}>
              <a href={ph.url} target="_blank" rel="noopener noreferrer" className="underline decoration-white/20 hover:text-white/70">{ph.alt.split(",")[0]}</a>
              {" "}© {ph.credit}, {ph.license}{i < all.length - 1 ? " · " : "."}
            </React.Fragment>
          ))}
        </p>
      </footer>
    </div>
  );
}
