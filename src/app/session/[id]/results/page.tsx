import { getSessionUser } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { redirect } from "next/navigation";
import BackButton from "@/components/BackButton";
import WhatsAppShareButton from "@/components/WhatsAppShareButton";
import { finishSessionAndCalculatePoints } from "@/app/admin/actions";
import SubmitButton from "@/components/SubmitButton";
import {
  Trophy,
  LayoutGrid,
  BarChart3,
  Swords,
  TrendingDown,
  CheckCircle2,
  AlertTriangle,
  Hourglass,
  Star,
  Calendar,
} from "lucide-react";

export default async function SessionResultsPage({ params }: { params: Promise<{ id: string }> }) {
  const p = await params;
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const session = await prisma.session.findUnique({
    where: { id: p.id },
    include: {
      pools: {
        include: {
          players: { include: { user: true } },
          matches: {
            include: {
              team1Player1: true,
              team1Player2: true,
              team2Player1: true,
              team2Player2: true
            },
            orderBy: { order: 'asc' }
          }
        },
        orderBy: { level: 'asc' }
      }
    }
  });

  if (!session) return <div className="text-center p-10 font-bold text-slate-500">Session introuvable</div>;

  const finishedPools = session.pools.filter(
    pool => pool.matches.length === 3 && pool.matches.every(m => m.team1Games !== null && m.team2Games !== null)
  );

  const allPoolsFinished = session.pools.length > 0 && finishedPools.length === session.pools.length;
  const isBoard = ['PRESIDENT', 'ORGA', 'TRESORIER'].includes(user.role);
  const isTournoi = Boolean(session.isTournament);

  // Build result groups (1 pool per group in classic mode, 2 paired pools per group in tournament mode)
  type SessionPool = (typeof session.pools)[number];
  type ResultGroup = {
    id: string;
    isPaired: boolean;
    title: string;
    courtsLabel: string;
    shareLabel: string;
    fileName: string;
    players: SessionPool['players'];
    matches: SessionPool['matches'];
  };

  const resultGroups: ResultGroup[] = [];
  if (!isTournoi) {
    finishedPools.forEach(pool => {
      resultGroups.push({
        id: `capture-pool-${pool.id}`,
        isPaired: false,
        title: `Poule #${pool.level}`,
        courtsLabel: `Court n° ${pool.courtNumber}`,
        shareLabel: `Scores Poule ${pool.level}`,
        fileName: `scores-poule-${pool.level}.png`,
        players: pool.players,
        matches: pool.matches,
      });
    });
  } else {
    const pairsCount = Math.floor(session.pools.length / 2);
    for (let k = 0; k < pairsCount; k++) {
      const poolA: SessionPool = session.pools[2 * k];
      const poolB: SessionPool = session.pools[2 * k + 1];
      const aDone = poolA.matches.length === 3 && poolA.matches.every(m => m.team1Games !== null && m.team2Games !== null);
      const bDone = poolB.matches.length === 3 && poolB.matches.every(m => m.team1Games !== null && m.team2Games !== null);
      if (aDone && bDone) {
        const interleavedMatches: SessionPool['matches'] = [];
        for (let rot = 1; rot <= 3; rot++) {
          const mA = poolA.matches.find(m => m.order === rot);
          const mB = poolB.matches.find(m => m.order === rot);
          if (mA) interleavedMatches.push(mA);
          if (mB) interleavedMatches.push(mB);
        }
        resultGroups.push({
          id: `capture-pool-${poolA.id}`,
          isPaired: true,
          title: `Méga Poule ${k + 1} : Poules #${poolA.level} & #${poolB.level}`,
          courtsLabel: `Courts ${poolA.courtNumber} & ${poolB.courtNumber}`,
          shareLabel: `Scores Tournoi Poules ${poolA.level} & ${poolB.level}`,
          fileName: `scores-tournoi-poules-${poolA.level}-${poolB.level}.png`,
          players: [...poolA.players, ...poolB.players],
          matches: interleavedMatches,
        });
      }
    }
    if (session.pools.length % 2 === 1) {
      const orphan = session.pools[session.pools.length - 1];
      const oDone = orphan.matches.length === 3 && orphan.matches.every(m => m.team1Games !== null && m.team2Games !== null);
      if (oDone) {
        resultGroups.push({
          id: `capture-pool-${orphan.id}`,
          isPaired: false,
          title: `Poule #${orphan.level} (Classique)`,
          courtsLabel: `Court n° ${orphan.courtNumber}`,
          shareLabel: `Scores Poule ${orphan.level}`,
          fileName: `scores-poule-${orphan.level}.png`,
          players: orphan.players,
          matches: orphan.matches,
        });
      }
    }
  }

  let finalWhatsAppText = `🏆 *Résultats de la session ${isTournoi ? 'Tournoi ' : ''}du ${new Date(session.date).toLocaleDateString('fr-FR')}*\n\nVoici les classements de toutes les poules !\n`;
  if (session.status === 'TERMINEE') {
    resultGroups.forEach(group => {
      const standings = group.players.map(pt => {
        let sessionPoints = 0; let wins = 0; let draws = 0; let losses = 0; let validMatches = 0;
        for (const match of group.matches) {
          const isTeam1 = match.team1Player1Id === pt.userId || match.team1Player2Id === pt.userId;
          const isTeam2 = match.team2Player1Id === pt.userId || match.team2Player2Id === pt.userId;
          if (!isTeam1 && !isTeam2) continue;
          const myGames = isTeam1 ? match.team1Games : match.team2Games;
          const theirGames = isTeam1 ? match.team2Games : match.team1Games;
          if (myGames === null || theirGames === null) continue;
          if (myGames === 0 && theirGames === 0) continue;
          validMatches++;
          sessionPoints += myGames;
          if (myGames > theirGames) { sessionPoints += 30; wins++; }
          else if (myGames === theirGames) { sessionPoints += 20; draws++; }
          else { sessionPoints += 10; losses++; }
        }
        const sessionAvg = validMatches > 0 ? sessionPoints / validMatches : 0;
        return { player: pt.user, wins, draws, losses, validMatches, sessionPoints, sessionAvg };
      });
      standings.sort((a, b) => b.sessionAvg - a.sessionAvg || b.sessionPoints - a.sessionPoints);
      const topPlayers = standings.filter(s => s.validMatches === 3 && (s.wins === 3 || (s.wins === 2 && s.draws === 1)));
      const flopPlayers = standings.filter(s => s.validMatches === 3 && s.losses === 3);

      if (topPlayers.length > 0 || flopPlayers.length > 0) {
        finalWhatsAppText += `\n🎾 *${group.title}* :\n`;
        if (topPlayers.length > 0) finalWhatsAppText += `🏆 TOP : ${topPlayers.map(tp => `${tp.player.nickname || tp.player.name.split(' ')[0]} (Moy: ${tp.sessionAvg.toFixed(2).replace('.', ',')})`).join(', ')}\n`;
        if (flopPlayers.length > 0) finalWhatsAppText += `💩 FLOP : ${flopPlayers.map(fp => `${fp.player.nickname || fp.player.name.split(' ')[0]} (Moy: ${fp.sessionAvg.toFixed(2).replace('.', ',')})`).join(', ')}\n`;
      }
    });
  }

  const rawDate = new Date(session.date).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const formattedDate = rawDate.charAt(0).toUpperCase() + rawDate.slice(1);

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-20">
      <BackButton />

      {/* Hero Header */}
      <section className={`${isTournoi ? 'hero-court-banner-tournoi' : 'hero-court-banner'} rounded-3xl p-6 sm:p-7 text-white shadow-lg`}>
        <div className="relative z-10 flex flex-col md:flex-row justify-between md:items-end gap-5">
          <div className="space-y-2.5">
            <div className="inline-flex items-center gap-1.5 bg-[#E5A410] text-[#091628] text-[10px] font-extrabold px-2.5 py-0.5 rounded-full uppercase tracking-wider">
              <Trophy size={11} />
              <span>{isTournoi ? 'Mode Tournoi · Paires Fixes' : 'Classements officiels'}</span>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-wide text-white leading-none">
              {isTournoi ? 'Résultats du Tournoi' : 'Résultats de la Session'}
            </h1>
            <p className="inline-flex items-center gap-2 text-sm sm:text-base font-bold text-[#C3E1F7]">
              <Calendar size={16} className="text-[#F06D16]" />
              <span>{formattedDate}</span>
            </p>
          </div>

          {isBoard && allPoolsFinished && session.status !== 'TERMINEE' && (
            <form action={finishSessionAndCalculatePoints.bind(null, session.id)} className="flex flex-col gap-2.5 items-stretch sm:items-end">
              <label className="flex items-center gap-2 cursor-pointer bg-white/10 border border-white/20 px-3 py-2 rounded-xl w-fit">
                <input type="checkbox" name="countPoints" value="true" defaultChecked className="w-4 h-4 accent-[#F06D16]" />
                <span className="text-xs font-bold text-white">Comptabiliser pour le classement général</span>
              </label>
              <SubmitButton pendingText="Fermeture en cours..." className="bg-[#D95B09] hover:bg-[#B84A05] text-white font-extrabold py-2.5 px-6 rounded-xl shadow-md transition-colors text-sm cursor-pointer">
                Clôturer la session définitivement
              </SubmitButton>
            </form>
          )}

          {isBoard && session.status === 'TERMINEE' && (
            <div data-html2canvas-ignore>
              <WhatsAppShareButton
                elementIds={resultGroups.map(g => g.id)}
                text={finalWhatsAppText}
                fileName="resultats.png"
              />
            </div>
          )}
        </div>
      </section>

      {allPoolsFinished && session.status !== 'TERMINEE' && (
        <div className="bg-[#E6F7F0] border border-emerald-200 p-5 rounded-2xl flex items-start gap-3.5">
          <CheckCircle2 size={22} className="text-[#0E8F5B] shrink-0 mt-0.5" />
          <div>
            <h3 className="font-extrabold text-[#0E223D]">Tous les matchs sont terminés !</h3>
            <p className="text-emerald-900/80 text-sm font-medium mt-0.5">
              La session est provisoirement clôturée. En attente de la validation finale par le Board pour le calcul de vos points au classement général.
            </p>
          </div>
        </div>
      )}

      {session.status === 'TERMINEE' && !session.isCounted && (
        <div className="bg-[#FEECEB] border border-red-200 p-5 rounded-2xl flex items-start gap-3.5">
          <AlertTriangle size={22} className="text-[#DC2626] shrink-0 mt-0.5" />
          <div>
            <h3 className="font-extrabold text-[#DC2626]">Session non comptabilisée</h3>
            <p className="text-red-800/80 text-sm font-medium mt-0.5">
              Les points de cette session n&apos;ont pas été pris en compte pour le classement général.
            </p>
          </div>
        </div>
      )}

      {resultGroups.length === 0 ? (
        <div className="card-club p-10 rounded-3xl text-center text-slate-500 font-medium space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-[#E6F3FC] text-[#1467A3] flex items-center justify-center mx-auto">
            <Hourglass size={26} />
          </div>
          <p className="font-bold text-[#0E223D]">Aucune poule n&apos;a encore validé tous ses matchs.</p>
          <p className="text-sm">Revenez un peu plus tard !</p>
        </div>
      ) : (
        <div className="space-y-6">
          {(() => {
            const myGroup = resultGroups.find(g => g.players.some(pt => pt.userId === user.id));
            const displayedResultGroups = myGroup
              ? [myGroup, ...resultGroups.filter(g => g.id !== myGroup.id)]
              : resultGroups;
            return displayedResultGroups;
          })().map(group => {
            const isMyGroup = group.players.some(pt => pt.userId === user.id);

            const standings = group.players.map(pt => {
              let sessionPoints = 0;
              let wins = 0;
              let draws = 0;
              let losses = 0;
              let gamesWon = 0;
              let validMatches = 0;

              for (const match of group.matches) {
                const isTeam1 = match.team1Player1Id === pt.userId || match.team1Player2Id === pt.userId;
                const isTeam2 = match.team2Player1Id === pt.userId || match.team2Player2Id === pt.userId;

                if (!isTeam1 && !isTeam2) continue;

                const myGames = isTeam1 ? match.team1Games : match.team2Games;
                const theirGames = isTeam1 ? match.team2Games : match.team1Games;

                if (myGames === null || theirGames === null) continue;
                if (myGames === 0 && theirGames === 0) continue; // Match annulé (forfait/blessure)

                validMatches++;
                sessionPoints += myGames;
                gamesWon += myGames;

                if (myGames > theirGames) {
                  sessionPoints += 30; wins++;
                } else if (myGames === theirGames) {
                  sessionPoints += 20; draws++;
                } else {
                  sessionPoints += 10; losses++;
                }
              }
              const sessionAvg = validMatches > 0 ? sessionPoints / validMatches : 0;
              return { player: pt.user, wins, draws, losses, gamesWon, validMatches, sessionPoints, sessionAvg };
            });

            standings.sort((a, b) => b.sessionAvg - a.sessionAvg || b.sessionPoints - a.sessionPoints);

            const topPlayers = standings.filter(s => s.validMatches === 3 && (s.wins === 3 || (s.wins === 2 && s.draws === 1)));
            const flopPlayers = standings.filter(s => s.validMatches === 3 && s.losses === 3);

            return (
              <div
                key={group.id}
                id={group.id}
                className={`bg-white rounded-3xl shadow-sm border overflow-hidden ${
                  isMyGroup
                    ? 'ring-2 ring-[#F06D16] border-[#F06D16]'
                    : isTournoi
                      ? 'border-[#C3E1F7]'
                      : 'border-slate-200'
                }`}
              >
                <div className={`${
                  isTournoi
                    ? 'bg-gradient-to-r from-[#0E3565] to-[#1467A3]'
                    : 'bg-gradient-to-r from-[#091628] to-[#16335A]'
                } px-6 py-4 flex flex-col sm:flex-row justify-between sm:items-center gap-3 text-white`}>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="font-display font-extrabold text-2xl uppercase tracking-wide">{group.title}</h2>
                    {isMyGroup && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-extrabold bg-[#F06D16] text-white px-2.5 py-0.5 rounded-full uppercase tracking-wider" data-html2canvas-ignore>
                        <Star size={10} className="fill-white" />
                        <span>{group.isPaired ? 'Ma Méga Poule' : 'Ma poule'}</span>
                      </span>
                    )}
                    <span className="bg-white/15 border border-white/15 px-3 py-1 rounded-full text-xs font-bold inline-flex items-center gap-1.5">
                      <LayoutGrid size={13} />
                      <span>{group.courtsLabel}</span>
                    </span>
                  </div>
                  {session.status !== 'TERMINEE' && (
                    <div data-html2canvas-ignore>
                      <WhatsAppShareButton
                        elementId={group.id}
                        text={group.shareLabel}
                        fileName={group.fileName}
                        className="py-1.5 px-3 text-sm"
                      />
                    </div>
                  )}
                </div>

                <div className="p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Standings Table */}
                  <div>
                    <h3 className="font-display text-lg font-extrabold uppercase tracking-wide text-[#0E223D] mb-3 flex items-center gap-2">
                      <BarChart3 size={17} className="text-[#1467A3]" />
                      <span>{group.isPaired ? 'Classement de la Méga Poule' : 'Classement de la poule'}</span>
                    </h3>
                    <div className="overflow-x-auto border border-slate-200 rounded-2xl">
                      <table className="w-full text-sm text-left">
                        <thead className="bg-[#F8FAFC] text-slate-500 font-extrabold uppercase text-[11px] tracking-wider border-b border-slate-200">
                          <tr>
                            <th className="px-3.5 py-2.5">Joueur</th>
                            <th className="px-2.5 py-2.5 text-center">V</th>
                            <th className="px-2.5 py-2.5 text-center">N</th>
                            <th className="px-2.5 py-2.5 text-center">D</th>
                            <th className="px-2.5 py-2.5 text-center">Jeux</th>
                            <th className="px-2.5 py-2.5 text-center">Pts</th>
                            <th className="px-3.5 py-2.5 text-right">Moy.</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 tabular-nums">
                          {standings.map((s, idx: number) => (
                            <tr key={s.player.id} className="hover:bg-[#F8FAFC] transition-colors">
                              <td className="px-3.5 py-2.5 font-bold text-[#0E223D] flex items-center gap-2">
                                <span className={`w-6 h-6 rounded-lg flex items-center justify-center text-xs font-extrabold shrink-0 ${
                                  idx === 0 ? 'bg-[#FEF7E0] text-[#92400E] border border-[#FDE5A0]' : 'bg-slate-100 text-slate-500'
                                }`}>
                                  {idx + 1}
                                </span>
                                <span className="flex items-center gap-1 truncate">
                                  {(s.player.stars || 0) > 0 && (
                                    <span className="inline-flex items-center gap-0.5 text-[#E5A410]">
                                      {Array.from({ length: s.player.stars }).map((_, sIdx) => (
                                        <Star key={sIdx} size={11} className="fill-[#E5A410] text-[#E5A410]" />
                                      ))}
                                    </span>
                                  )}
                                  <span>{s.player.nickname || s.player.name.split(' ')[0]}</span>
                                </span>
                              </td>
                              <td className="px-2.5 py-2.5 text-center font-extrabold text-[#0E8F5B]">{s.wins}</td>
                              <td className="px-2.5 py-2.5 text-center font-extrabold text-[#D95B09]">{s.draws}</td>
                              <td className="px-2.5 py-2.5 text-center font-extrabold text-[#DC2626]">{s.losses}</td>
                              <td className="px-2.5 py-2.5 text-center text-slate-500 font-semibold">{s.gamesWon}</td>
                              <td className="px-2.5 py-2.5 text-center font-bold text-[#0E223D]">+{s.sessionPoints}</td>
                              <td className="px-3.5 py-2.5 text-right font-extrabold bg-[#F8FAFC] text-[#1467A3]">
                                {s.validMatches > 0 ? (
                                  <span>
                                    {s.sessionAvg.toFixed(2).replace('.', ',')}
                                    {s.validMatches < 3 && (
                                      <span className="text-[10px] font-bold text-slate-400 ml-1">({s.validMatches}m)</span>
                                    )}
                                  </span>
                                ) : '-'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Matches List */}
                  <div>
                    <h3 className="font-display text-lg font-extrabold uppercase tracking-wide text-[#0E223D] mb-3 flex items-center gap-2">
                      <Swords size={17} className="text-[#D95B09]" />
                      <span>Scores finaux</span>
                    </h3>
                    <div className="space-y-2.5">
                      {group.matches.map(m => {
                        const isCancelled = m.team1Games === 0 && m.team2Games === 0;
                        return (
                          <div key={m.id} className={`p-3 rounded-2xl border flex items-center justify-between text-xs sm:text-sm ${
                            isCancelled ? 'bg-slate-100/70 border-slate-200 opacity-70' : 'bg-[#F8FAFC] border-slate-200/80'
                          }`}>
                            <div className="flex-1 text-right font-bold text-[#0E223D]">
                              {m.team1Player1.nickname || m.team1Player1.name.split(' ')[0]} / {m.team1Player2.nickname || m.team1Player2.name.split(' ')[0]}
                            </div>
                            <div className="px-3.5 font-display text-xl font-extrabold flex flex-col items-center shrink-0 tabular-nums">
                              <div className="flex items-center gap-1.5">
                                <span className={isCancelled ? 'text-slate-400' : (m.team1Games || 0) > (m.team2Games || 0) ? 'text-[#0E8F5B]' : (m.team1Games || 0) < (m.team2Games || 0) ? 'text-[#DC2626]' : 'text-[#D95B09]'}>
                                  {m.team1Games ?? 0}
                                </span>
                                <span className="text-slate-300">-</span>
                                <span className={isCancelled ? 'text-slate-400' : (m.team2Games || 0) > (m.team1Games || 0) ? 'text-[#0E8F5B]' : (m.team2Games || 0) < (m.team1Games || 0) ? 'text-[#DC2626]' : 'text-[#D95B09]'}>
                                  {m.team2Games ?? 0}
                                </span>
                              </div>
                              {isCancelled && (
                                <span className="font-sans text-[10px] font-bold uppercase tracking-wider text-slate-500">Annulé</span>
                              )}
                            </div>
                            <div className="flex-1 text-left font-bold text-[#0E223D]">
                              {m.team2Player1.nickname || m.team2Player1.name.split(' ')[0]} / {m.team2Player2.nickname || m.team2Player2.name.split(' ')[0]}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Top / Flop */}
                {(topPlayers.length > 0 || flopPlayers.length > 0) && (
                  <div className="bg-[#F8FAFC] px-5 sm:px-6 py-4 border-t border-slate-200 flex flex-col sm:flex-row justify-between sm:items-center gap-3">
                    {topPlayers.length > 0 ? (
                      <div className="flex items-center gap-3 bg-[#E6F7F0] p-3.5 rounded-2xl border border-emerald-200 flex-1">
                        <div className="w-10 h-10 rounded-xl bg-white border border-emerald-200 text-[#0E8F5B] flex items-center justify-center shrink-0">
                          <Trophy size={20} />
                        </div>
                        <div>
                          <span className="font-extrabold text-[#0E8F5B] uppercase text-[10px] tracking-wider block">TOP · Invaincu</span>
                          <span className="font-extrabold text-[#0E223D] text-sm sm:text-base tabular-nums">
                            {topPlayers.map(tp => `${tp.player.nickname || tp.player.name.split(' ')[0]} (${tp.sessionAvg.toFixed(2).replace('.', ',')})`).join(' & ')}
                          </span>
                        </div>
                      </div>
                    ) : <div className="flex-1" />}

                    {flopPlayers.length > 0 ? (
                      <div className="flex items-center gap-3 bg-[#FEECEB] p-3.5 rounded-2xl border border-red-200 flex-1 justify-end text-right">
                        <div>
                          <span className="font-extrabold text-[#DC2626] uppercase text-[10px] tracking-wider block">FLOP · 3 défaites</span>
                          <span className="font-extrabold text-[#0E223D] text-sm sm:text-base tabular-nums">
                            {flopPlayers.map(fp => `${fp.player.nickname || fp.player.name.split(' ')[0]} (${fp.sessionAvg.toFixed(2).replace('.', ',')})`).join(' & ')}
                          </span>
                        </div>
                        <div className="w-10 h-10 rounded-xl bg-white border border-red-200 text-[#DC2626] flex items-center justify-center shrink-0">
                          <TrendingDown size={20} />
                        </div>
                      </div>
                    ) : <div className="flex-1" />}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
