import { getSessionUser } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { Megaphone, ShieldCheck, ShoppingBag, ScrollText, Users } from "lucide-react";

export default async function RulesPage() {
  const user = await getSessionUser();

  if (user) {
    await prisma.user.update({
      where: { id: user.id },
      data: { lastNewsSeenAt: new Date() }
    });
  }

  const [totalPlayers, rawBoardMembers, news, goodies] = await Promise.all([
    prisma.user.count(),
    prisma.user.findMany({
      where: { role: { in: ['PRESIDENT', 'ORGA', 'TRESORIER'] } }
    }),
    prisma.news.findMany({ where: { isActive: true }, orderBy: { date: 'desc' } }),
    prisma.goodie.findMany({ where: { isActive: true }, orderBy: { name: 'asc' } })
  ]);

  const roleOrder: Record<string, number> = { 'PRESIDENT': 1, 'ORGA': 2, 'TRESORIER': 3 };
  const boardMembers = rawBoardMembers.sort((a, b) => roleOrder[a.role] - roleOrder[b.role]);

  return (
    <div className="space-y-7 max-w-4xl mx-auto pb-12">
      {/* Hero Banner */}
      <section className="hero-court-banner rounded-3xl p-6 sm:p-7 text-white shadow-lg">
        <div className="relative z-10 space-y-2">
          <div className="inline-flex items-center gap-1.5 bg-white/10 border border-white/15 text-[#C3E1F7] text-[10px] font-extrabold px-2.5 py-0.5 rounded-full uppercase tracking-wider">
            <ShieldCheck size={12} className="text-[#E5A410]" />
            <span>Atlantic Padel Team Bordeaux</span>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-wide text-white leading-none">
            Vie de l&apos;APT &amp; Règlement
          </h1>
          <p className="text-sm text-[#C3E1F7] font-medium">
            Toutes les informations, actualités, boutique et règles officielles du club
          </p>
        </div>
      </section>

      {/* Annonces de la direction */}
      {news.length > 0 && (
        <div className="space-y-3.5">
          <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-[#0E223D] flex items-center gap-2">
            <Megaphone size={20} className="text-[#D95B09]" />
            <span>Annonces de la direction</span>
          </h2>
          <div className="grid grid-cols-1 gap-4">
            {news.map(item => (
              <div key={item.id} className="hero-court-banner text-white p-6 sm:p-7 rounded-3xl shadow-md border-l-8 border-[#F06D16]">
                <div className="relative z-10 flex flex-col md:flex-row justify-between items-start md:items-center mb-3 gap-2">
                  <h3 className="font-display text-2xl font-extrabold uppercase tracking-wide">{item.title}</h3>
                  <span className="text-xs bg-white/15 border border-white/20 px-3 py-1 rounded-full font-bold uppercase tabular-nums">
                    {new Date(item.date).toLocaleDateString('fr-FR')}
                  </span>
                </div>
                <p className="text-slate-100 leading-relaxed whitespace-pre-wrap relative z-10 text-sm sm:text-base">
                  {item.content}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* L'APT & Le Board */}
      <div className="card-club rounded-3xl p-6 sm:p-7 flex flex-col md:flex-row gap-6 justify-between items-center">
        <div className="text-center md:text-left min-w-[170px] space-y-1.5">
          <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-[#0E223D]">L&apos;APT</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Créé le : <strong className="text-[#0E223D]">1er Sept. 2018</strong><br />
            Communauté : <strong className="text-[#1467A3] inline-flex items-center gap-1 tabular-nums"><Users size={13} />{totalPlayers} joueurs</strong>
          </p>
        </div>
        <div className="flex-1 w-full bg-[#F8FAFC] p-5 rounded-2xl border border-slate-200">
          <h3 className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wider mb-3.5 text-center md:text-left">
            Le Board Administratif
          </h3>
          <div className="flex flex-col sm:flex-row flex-wrap gap-3 justify-center md:justify-start">
            {boardMembers.map(member => (
              <div key={member.id} className="flex items-center gap-2 bg-white pr-4 rounded-full border border-slate-200 shadow-xs">
                <span className={`px-3.5 py-1.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider ${
                  member.role === 'PRESIDENT'
                    ? 'bg-[#D95B09] text-white'
                    : 'bg-[#0E223D] text-white'
                }`}>
                  {member.role === 'ORGA' ? 'Vice-Président' : member.role}
                </span>
                <span className="font-bold text-[#0E223D] text-sm whitespace-nowrap">{member.name}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Boutique Goodies */}
      {goodies.length > 0 && (
        <div className="space-y-4">
          <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-[#0E223D] flex items-center gap-2">
            <ShoppingBag size={20} className="text-[#1467A3]" />
            <span>La Boutique APT</span>
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-5">
            {goodies.map(gd => (
              <div key={gd.id} className="card-club p-6 rounded-3xl flex flex-col justify-between hover:shadow-md transition-shadow">
                <div>
                  <div className="flex justify-between items-start mb-4">
                    <div className="w-14 h-14 bg-[#E6F7F0] border-2 border-emerald-200 text-[#0E8F5B] rounded-2xl flex items-center justify-center font-display font-extrabold text-2xl shrink-0 tabular-nums">
                      {gd.price}€
                    </div>
                    {gd.imageUrl && (
                      <>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={gd.imageUrl} alt={gd.name} className="h-20 w-20 object-contain drop-shadow-sm ml-4" />
                      </>
                    )}
                  </div>
                  <h3 className="font-extrabold text-[#0E223D] text-lg leading-tight mb-1.5">{gd.name}</h3>
                  {gd.description && <p className="text-sm text-slate-500">{gd.description}</p>}
                </div>
                <div className="mt-5 pt-4 border-t border-slate-100">
                  <p className="text-[11px] font-extrabold text-center text-[#D95B09] uppercase tracking-wider">
                    Pour commander : Voir avec le Board
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Règlement Section — 36 articles intégraux */}
      <div className="space-y-4">
        <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-[#0E223D] flex items-center gap-2">
          <ScrollText size={20} className="text-[#1467A3]" />
          <span>Règlement Officiel</span>
        </h2>
        <div className="card-club rounded-3xl overflow-hidden p-6 md:p-8">
          <div className="max-w-none text-slate-700 text-sm md:text-base leading-relaxed">
            <ol className="list-decimal pl-5 space-y-3.5 marker:font-extrabold marker:text-[#1467A3]">
              <li>L’APT (Atlantic Padel Team) est constitué d’1 board et de joueurs qui acceptent le règlement suivant.</li>
              <li>Le board de l’APT est constitué de 3 personnes : 1 président fondateur = Bacho, 1 vice-président qui gère l’organisation de l’APT = Benoît, 1 trésorier qui gère les réservations et inscriptions aux sessions = Paco.</li>
              <li>Le but du jeu est de prendre du plaisir à jouer au Padel avec des adversaires de niveaux équivalent.</li>
              <li><strong className="text-[#B45309]">Cartons jaunes :</strong> Tout gestes déplacés, insultes, mauvais comportement sera sanctionné d’un carton jaune.</li>
              <li>Deux cartons jaunes entraîne un <strong className="text-[#DC2626]">carton rouge</strong>, synonyme d’exclusion d’un mois de l’APT.</li>
              <li>Deux cartons rouges entraînera une exclusion définitive</li>
              <li>Les cartons jaunes ou rouges sont remis à 0 a la fin de la saison</li>
              <li>Les matchs se déroulent de Septembre à fin juin de l’année suivante (il peut y avoir quelques jours de dépassement du calendrier après validation du board).</li>
              <li>Les matchs se jouent lors d’une session hebdomadaire maximum. Une session équivaut à une journée de rencontre entre les joueurs inscrits.</li>
              <li>Lors d’une session, un terrain est attribué à 4 joueurs, regroupés dans une poule.</li>
              <li>Les poules sont constituées de 4 joueurs de niveaux de points équivalents. Lors de la session, chaque joueur participe à 3 matchs de 25 minutes, à chaque match, il fait équipe avec un joueur différent de sa poule.</li>
              <li>Une fois les 25 minutes passées, les joueurs finissent le jeu avant de passer au match suivant. S’il reste moins d’1 minute de jeu, les joueurs ont libre appréciation de jouer ou pas le dernier jeu.</li>
              <li><strong className="text-[#0E223D]">Point en or :</strong> lorsque les 25 minutes sont écoulées, la regle de l’avantage est supprimée sur le jeu en cours : en cas d’égalité 40A, la 1ere equipe qui gagne le point remporte le jeu.</li>
              <li>Chaque joueur a un nombre de points calculé à la fin de chaque session. Les poules sont établies en fonction des points de chaque joueur.</li>
              <li>Le système de points est défini comme suit : une victoire = <strong className="text-[#0E8F5B]">30 points</strong>, un match nul = <strong className="text-[#D95B09]">20 points</strong>, une défaite = <strong className="text-[#DC2626]">10 points</strong>. À ce total, on rajoute le nombre de jeux marqués par le joueur au cours de ses matchs.</li>
              <li>L’équipe qui remporte le 1er set remporte le match, quelque soient les résultats suivants. Si le set n’est pas terminé avant la fin des 25 minutes, l’équipe qui a le plus de jeux remporte le match, et en cas d’égalité c’est un match nul.</li>
              <li>En début de saison, les scores de l&apos;année précédente sont conservés pendant 3 sessions pour consolider la moyenne des points de chaque joueur. A la 4eme session du joueur, les scores de l’année précédente sont retirés de la moyenne de points du joueur pour ne conserver que les sessions de la saison en cours.</li>
              <li>En fin de saison, apparaîtront dans le classement final uniquement les joueurs qui ont participé à au moins 10 sessions dans la saison.</li>
              <li>Lors de chaque session, les équipes sont constituées ainsi : le 1er et le 4eme de la poule contre le 2eme et le 3eme. Deuxième match le 1er et le 3eme de la poule contre le 2eme et le 4eme. Dernier match : le 1er et le 2eme contre le 3eme et le 4eme. A l’issue de ce troisième match, on compte les points.</li>
              <li><strong className="text-[#0E223D]">Plafonnement des variations :</strong> La montée ou descente d&apos;un joueur d&apos;une session à l&apos;autre est plafonnée à 3 poules (à la hausse ou à la baisse) selon le niveau calculé lors de sa dernière participation.</li>
              <li>Lors des inscriptions à la prochaine session, priorité est donnée aux joueurs qui viennent d’effectuer la dernière session, puis aux joueurs inscrits à l’APT, puis inscriptions des nouveaux arrivants 48 heures avant la date de la session (vendredi soir 20h max quand la session est le dimanche soir). Exception pour la 1ère session de la saison, l’ordre de priorité est déterminé par le nombre de présence des joueurs aux sessions de l’année précédente.</li>
              <li>Suite à un retour de blessure un joueur peut demander à jouer dans la poule inférieure pour la première session de son retour,</li>
              <li>Si un joueur veut s’inscrire à l’avance, il informe le board (sur l’appli ou le whatsapp) et entrera dans les inscriptions selon l’ordre etabli au paragraphe précédent.</li>
              <li>En cas d’annulation d’un joueur après vendredi 20h00, quelque soit la raison, il se verra attribuer un carton jaune sauf si il trouve un remplaçant.</li>
              <li>Si par manque de joueurs, il faut annuler un terrain, les derniers inscrits seront dé-sélectionnés de la session.</li>
              <li>Si il n’y a pas assez de terrains par rapport au nombre de joueurs inscrits, un joueur peut se désister et annuler un de ses cartons jaunes déjà reçus.</li>
              <li>Si un joueur a plus d’1/4 d’heure de retard a son match (sans raison valable) = carton jaune.</li>
              <li>Si un joueur annule au dernier moment (à 1/4 d’heure du début de son match) =&gt; carton jaune + 3 défaites (=30 points) comptabilisés pour le classement APT.</li>
              <li>Si la balle fait un coin, si elle remonte, elle est bonne. Si elle descend, la balle est faute. Si vraiment litige, à remettre.</li>
              <li>Si blessure d’un joueur pendant son match : le match est considéré comme perdu pour les 2 joueurs de l’équipe du blessé. Elle marque 10 points + les jeux marqués, et l’équipe adverse marque 30 points + 6 jeux. Les matchs suivants sont annulés et la moyenne de points est ajustée en conséquence.</li>
              <li>Dans chaque poule, le joueur le mieux classé doit transmettre au board les scores des 3 matchs, et est garant des résultats.</li>
              <li>Tous les cas non traités ou points de règlements manquants pourront être rajoutés et mis à jour par le Président avec ou sans concertation.</li>
              <li>L’application web de l’APT est : <a href="https://apt-padel-app.vercel.app" className="text-[#1467A3] font-bold hover:underline" target="_blank" rel="noopener noreferrer">https://apt-padel-app.vercel.app</a></li>
              <li>Le Mot de passe par défaut de l’application : <strong className="text-[#0E223D]">Apt2026!</strong></li>
              <li>En cas d’oubli de votre mdp, contactez le bureau pour réinitialiser le mdp.</li>
              <li>Une bière est offerte à chaque joueur APT par session, par le club Big Padel, lorsque l&apos;on réserve plus de 4 terrains. Si un joueur ne prends pas sa bière, il doit la donner à Bacho, Benoit ou Paco. Sinon carton jaune 😉</li>
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
}
