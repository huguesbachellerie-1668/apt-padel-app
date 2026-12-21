import prisma from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { redirect } from "next/navigation";
import BackButton from "@/components/BackButton";
import { TrendingUp, TrendingDown, Minus, Play, BarChart2, Calendar } from "lucide-react";

export const dynamic = 'force-dynamic';

export default async function LatestSessionSummary() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const session = await prisma.session.findFirst({
    where: { status: 'TERMINEE' },
    orderBy: { date: 'desc' },
    include: { pools: { include: { players: { include: { user: true } }, matches: true } } }
  });

  if (!session) {
    return (
      <div className="max-w-4xl mx-auto space-y-6 pb-12">
        <BackButton fallback="/" />
        <div className="card-club rounded-3xl p-10 text-center space-y-2">
          <h1 className="font-display text-2xl font-extrabold uppercase text-[#0E223D]">Bilan de la dernière session</h1>
          <p className="text-slate-500 text-sm font-medium">Aucune session terminée trouvée.</p>
        </div>
      </div>
    );
  }

  const allUsers = await prisma.user.findMany();
  const usersBefore: { id: string; name: string; avg: number; playedBefore: boolean; rank?: number }[] = [];
  const usersAfter: { id: string; name: string; avg: number; playedAfter: boolean; played: boolean; sessionAverage: number; rank?: number }[] = [];

  const allSessionMatches = session.pools.flatMap(p => p.matches);

  for (const u of allUsers) {
    let sessionAverage = 0;
    let pointsContribution = 0;
    let validMatches = 0;
    let playedInSession = false;

    for (const pool of session.pools) {
      const pp = pool.players.find(p => p.userId === u.id);
      if (pp) {
        playedInSession = true;
        let sessionPoints = 0;
        for (const match of allSessionMatches) {
          const isTeam1 = match.team1Player1Id === u.id || match.team1Player2Id === u.id;
          const isTeam2 = match.team2Player1Id === u.id || match.team2Player2Id === u.id;
          if (!isTeam1 && !isTeam2) continue;

          const myGames = isTeam1 ? match.team1Games : match.team2Games;
          const theirGames = isTeam1 ? match.team2Games : match.team1Games;
          if (myGames === null || theirGames === null || (myGames === 0 && theirGames === 0)) continue;

          validMatches++;
          sessionPoints += myGames;
          if (myGames > theirGames) sessionPoints += 30;
          else if (myGames === theirGames) sessionPoints += 20;
          else sessionPoints += 10;
        }
        pointsContribution = sessionPoints / 3;
        sessionAverage = validMatches > 0 ? sessionPoints / validMatches : 0;
        break;
      }
    }

    let beforePoints = u.points || 0;
    let beforeMatches = u.totalMatches || 0;
    if (playedInSession) {
      beforePoints -= pointsContribution;
      beforeMatches -= validMatches;
    }
    const realSessionsBefore = beforeMatches / 3;
    let beforeAvg = 0;
    let ghostAverage = 0;

    const histStats = u.historicalStats ? (typeof u.historicalStats === 'object' ? u.historicalStats : JSON.parse(u.historicalStats as string)) : {};
    const keys = Object.keys(histStats).sort();
    if (keys.length > 0) {
      const lastStat = histStats[keys[keys.length - 1]];
      if (typeof lastStat === 'object' && lastStat !== null && 'averagePoints' in lastStat) {
        ghostAverage = Number(lastStat.averagePoints) || 0;
      } else {
        ghostAverage = Number(lastStat) || 0;
      }
    }

    if (realSessionsBefore > 0) {
      if (realSessionsBefore < 4) {
        if (ghostAverage > 0) {
          beforeAvg = (ghostAverage + beforePoints) / (1 + realSessionsBefore);
        } else {
          beforeAvg = beforePoints / realSessionsBefore;
        }
      } else {
        beforeAvg = beforePoints / realSessionsBefore;
      }
    } else {
      beforeAvg = ghostAverage > 0 ? ghostAverage : 0;
    }

    usersBefore.push({ id: u.id, name: u.nickname || u.name, avg: beforeAvg || 0, playedBefore: realSessionsBefore > 0 });
    usersAfter.push({ id: u.id, name: u.nickname || u.name, avg: u.averagePoints || 0, playedAfter: (u.totalMatches || 0) > 0, played: playedInSession, sessionAverage });
  }

  const validBefore = usersBefore.filter(u => u.playedBefore).sort((a, b) => b.avg - a.avg);
  validBefore.forEach((u, i) => { u.rank = i + 1; });

  const validAfter = usersAfter.filter(u => u.playedAfter).sort((a, b) => b.avg - a.avg);
  validAfter.forEach((u, i) => { u.rank = i + 1; });

  const sessionRanking = usersAfter.filter(u => u.played).sort((a, b) => b.sessionAverage - a.sessionAverage);

  const fmt = (n: number) => n.toFixed(2).replace('.', ',');

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-16">
      <BackButton fallback="/" />

      {/* Hero Header */}
      <section className="hero-court-banner rounded-3xl p-6 sm:p-7 text-white shadow-lg">
        <div className="relative z-10 space-y-2.5">
          <div className="inline-flex items-center gap-1.5 bg-white/10 border border-white/15 text-[#C3E1F7] text-[10px] font-extrabold px-2.5 py-0.5 rounded-full uppercase tracking-wider">
            <BarChart2 size={12} className="text-[#F06D16]" />
            <span>Impact sur le classement général</span>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-wide text-white leading-none">
            Bilan de la dernière session
          </h1>
          <p className="inline-flex items-center gap-2 text-sm sm:text-base font-bold text-[#C3E1F7]">
            <Calendar size={16} className="text-[#F06D16]" />
            <span>
              Session du {new Date(session.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}
            </span>
          </p>
        </div>
      </section>

      <div className="card-club rounded-3xl overflow-hidden">
        <div className="overflow-x-auto overflow-y-auto max-h-[75vh]">
          <table className="w-full text-left border-collapse min-w-[780px]">
            <thead className="sticky top-0 z-20 shadow-xs">
              <tr className="bg-[#0E223D] text-slate-200 text-[11px] font-extrabold uppercase tracking-wider">
                <th className="px-4 py-3.5 text-center w-24">Cl. Session</th>
                <th className="px-4 py-3.5">Joueur</th>
                <th className="px-3 py-3.5 text-center w-28">Class. Avant</th>
                <th className="px-3 py-3.5 text-center w-28">Class. Après</th>
                <th className="px-3 py-3.5 text-center w-28">Évolution</th>
                <th className="px-4 py-3.5 text-right w-32">Moy. Avant</th>
                <th className="px-4 py-3.5 text-right text-[#FDE5A0] w-36">Points Session</th>
                <th className="px-4 py-3.5 text-right w-32">Moy. Après</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {sessionRanking.map((u, index) => {
                const before = validBefore.find(b => b.id === u.id);
                const beforeData = usersBefore.find(b => b.id === u.id);
                const beforeRankStr = before && before.rank ? `#${before.rank}` : 'NC';
                const afterRank = u.rank;
                const isMe = u.id === user.id;

                let evIcon = (
                  <span className="inline-flex items-center justify-center gap-1 text-slate-500 font-bold bg-slate-100 px-2.5 py-1 rounded-lg text-xs">
                    <Minus size={14} /> 0
                  </span>
                );
                if (!before || !before.rank) {
                  evIcon = (
                    <span className="inline-flex items-center justify-center gap-1 text-[#D95B09] font-extrabold bg-[#FFF1E6] border border-[#FED7BA] px-2.5 py-1 rounded-lg text-xs">
                      <Play size={11} className="fill-current" /> Entrée
                    </span>
                  );
                } else {
                  const diff = before.rank - (afterRank as number);
                  if (diff > 0) {
                    evIcon = (
                      <span className="inline-flex items-center justify-center gap-1 text-[#0E8F5B] font-extrabold bg-[#E6F7F0] border border-emerald-200 px-2.5 py-1 rounded-lg text-xs">
                        <TrendingUp size={14} /> +{diff}
                      </span>
                    );
                  } else if (diff < 0) {
                    evIcon = (
                      <span className="inline-flex items-center justify-center gap-1 text-[#DC2626] font-extrabold bg-[#FEECEB] border border-red-200 px-2.5 py-1 rounded-lg text-xs">
                        <TrendingDown size={14} /> {diff}
                      </span>
                    );
                  }
                }

                return (
                  <tr key={u.id} className={`transition-colors ${isMe ? 'bg-[#FFF1E6]/70' : 'hover:bg-[#F8FAFC]'}`}>
                    <td className="px-4 py-3.5 text-center font-display text-xl font-extrabold text-slate-400">
                      {index + 1}
                    </td>
                    <td className="px-4 py-3.5 font-extrabold text-[#0E223D]">
                      <a href={`/profile/${u.id}`} className="hover:text-[#1467A3] transition-colors">
                        {u.name}
                      </a>
                      {isMe && (
                        <span className="ml-2 text-[10px] uppercase font-extrabold bg-[#F06D16] text-white px-2 py-0.5 rounded-full">
                          Vous
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3.5 text-center font-semibold text-slate-500">{beforeRankStr}</td>
                    <td className="px-3 py-3.5 text-center font-extrabold text-[#0E223D]">{afterRank ? `#${afterRank}` : '-'}</td>
                    <td className="px-3 py-3.5 text-center">{evIcon}</td>
                    <td className="px-4 py-3.5 text-right font-medium text-slate-500">{fmt(beforeData?.avg || 0)}</td>
                    <td className="px-4 py-3.5 text-right font-extrabold text-[#0E8F5B] bg-[#E6F7F0]/40">{fmt(u.sessionAverage)}</td>
                    <td className="px-4 py-3.5 text-right font-extrabold text-[#1467A3]">{fmt(u.avg)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
