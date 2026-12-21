import { getSessionUser } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { redirect } from "next/navigation";
import Link from "next/link";
import BackButton from "@/components/BackButton";
import { Trophy, ScrollText, Star } from "lucide-react";

export const revalidate = 3600;

export default async function ArchivesPage({ searchParams }: { searchParams: Promise<{ season?: string }> }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const p = await searchParams;

  const allSeasons = await prisma.season.findMany({
    orderBy: { startDate: 'desc' }
  });

  const selectedSeasonId = p.season || allSeasons[0]?.id;
  const selectedSeason = allSeasons.find(s => s.id === selectedSeasonId);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let ranking: any[] = [];

  if (selectedSeason) {
    let usedPrecomputed = false;

    const allUsers = await prisma.user.findMany({ select: { id: true, historicalStats: true } });
    for (const u of allUsers) {
      const hist = u.historicalStats ? (typeof u.historicalStats === 'object' ? u.historicalStats : JSON.parse(u.historicalStats as string)) : {};
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const finalStats = (hist as Record<string, any>)[`${selectedSeason.name}_Final`];
      if (finalStats) {
        usedPrecomputed = true;
        ranking.push(finalStats);
      }
    }

    if (!usedPrecomputed) {
      const sessionData = await prisma.session.findMany({
        where: { seasonId: selectedSeason.id, status: 'TERMINEE', isCounted: true },
        include: {
          pools: {
            include: {
              players: { include: { user: true } },
              matches: true
            }
          }
        }
      });

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const userStats: Record<string, any> = {};

      for (const session of sessionData) {
        const allSessionMatches = session.pools.flatMap(pl => pl.matches);
        for (const pool of session.pools) {
          for (const poolPlayer of pool.players) {
            const userId = poolPlayer.userId;
            if (!userStats[userId]) {
              userStats[userId] = {
                id: userId,
                name: poolPlayer.user.name,
                nickname: poolPlayer.user.nickname,
                stars: poolPlayer.user.stars,
                totalMatches: 0,
                validMatches: 0,
                wins: 0,
                points: 0,
                tops: 0,
                flops: 0,
                sessionsCount: 0
              };
            }

            const stats = userStats[userId];
            stats.sessionsCount++;

            let sessionPoints = 0;
            let wins = 0;
            let draws = 0;
            let losses = 0;
            let validMatches = 0;

            for (const match of allSessionMatches) {
              const isTeam1 = match.team1Player1Id === userId || match.team1Player2Id === userId;
              const isTeam2 = match.team2Player1Id === userId || match.team2Player2Id === userId;

              if (!isTeam1 && !isTeam2) continue;

              const myGames = isTeam1 ? match.team1Games : match.team2Games;
              const theirGames = isTeam1 ? match.team2Games : match.team1Games;

              if (myGames === null || theirGames === null) continue;
              if (myGames === 0 && theirGames === 0) continue;

              validMatches++;
              sessionPoints += myGames;

              if (myGames > theirGames) {
                sessionPoints += 30; wins++;
              } else if (myGames === theirGames) {
                sessionPoints += 20; draws++;
              } else {
                sessionPoints += 10; losses++;
              }
            }

            stats.validMatches += validMatches;
            stats.totalMatches += validMatches;
            stats.points += sessionPoints / 3;
            stats.wins += wins;

            const isTop = validMatches === 3 && (wins === 3 || (wins === 2 && draws === 1));
            const isFlop = validMatches === 3 && losses === 3;

            if (isTop) stats.tops++;
            if (isFlop) stats.flops++;
          }
        }
      }

      ranking = Object.values(userStats).map(s => {
        s.averagePoints = s.validMatches > 0 ? (s.points / (s.validMatches / 3)) : 0;
        return s;
      }).filter(s => s.totalMatches > 0);
    }

    ranking.sort((a, b) => b.averagePoints - a.averagePoints);
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-20">
      <BackButton fallback="/history" />

      {/* Hero Banner */}
      <section className="hero-court-banner rounded-3xl p-6 sm:p-7 text-white shadow-lg">
        <div className="relative z-10 space-y-2">
          <div className="inline-flex items-center gap-1.5 bg-[#E5A410] text-[#091628] text-[10px] font-extrabold px-2.5 py-0.5 rounded-full uppercase tracking-wider">
            <ScrollText size={11} />
            <span>Palmarès Historique</span>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-wide text-white leading-none">
            Archives des Saisons
          </h1>
          <p className="text-sm text-[#C3E1F7] font-medium">
            Statistiques finales et classements complets des saisons passées
          </p>
        </div>
      </section>

      {allSeasons.length === 0 ? (
        <div className="card-club p-10 rounded-3xl text-center text-slate-500 font-medium">
          Aucune saison enregistrée.
        </div>
      ) : (
        <div className="space-y-5">
          {/* Season pills */}
          <div className="flex flex-wrap gap-2">
            {allSeasons.map(s => (
              <Link
                key={s.id}
                href={`/history/archives?season=${s.id}`}
                className={`px-4 py-2 rounded-xl font-extrabold text-xs sm:text-sm transition-all border ${
                  selectedSeasonId === s.id
                    ? 'bg-[#0E223D] text-white border-[#0E223D] shadow-sm'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-[#C3E1F7] hover:bg-[#E6F3FC]/40'
                }`}
              >
                {s.name} {s.isActive && '(En cours)'}
              </Link>
            ))}
          </div>

          {selectedSeason && (
            <div className="card-club rounded-3xl overflow-hidden">
              <div className="hero-court-banner px-6 py-5 text-white flex justify-between items-center">
                <div className="relative z-10">
                  <h2 className="font-display text-2xl sm:text-3xl font-extrabold uppercase tracking-wide">{selectedSeason.name}</h2>
                  <p className="text-[#C3E1F7] text-xs sm:text-sm font-medium mt-0.5 tabular-nums">{ranking.length} joueurs classés</p>
                </div>
                <Trophy size={32} className="text-[#E5A410] relative z-10 opacity-90" />
              </div>

              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200">
                  <thead>
                    <tr className="bg-[#F8FAFC] text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                      <th scope="col" className="px-4 py-3.5 text-left">Rang</th>
                      <th scope="col" className="px-4 py-3.5 text-left">Joueur</th>
                      <th scope="col" className="px-4 py-3.5 text-center text-[#1467A3]">Moyenne</th>
                      <th scope="col" className="px-4 py-3.5 text-center text-[#0E8F5B]">Victoires</th>
                      <th scope="col" className="px-4 py-3.5 text-center text-[#0E223D]">Win Rate</th>
                      <th scope="col" className="px-4 py-3.5 text-center text-[#D95B09] hidden sm:table-cell">Tops</th>
                      <th scope="col" className="px-4 py-3.5 text-center text-[#DC2626] hidden sm:table-cell">Flops</th>
                      <th scope="col" className="px-4 py-3.5 text-center hidden md:table-cell">Sessions</th>
                      <th scope="col" className="px-4 py-3.5 text-center hidden md:table-cell">Matchs</th>
                      <th scope="col" className="px-4 py-3.5 text-center hidden md:table-cell">Points</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-slate-100 tabular-nums">
                    {ranking.length > 0 ? ranking.map((player, index: number) => {
                      const winRate = player.totalMatches > 0 ? Math.round((player.wins / player.totalMatches) * 100) : 0;
                      const isCurrentUser = player.id === user.id;

                      return (
                        <tr
                          key={player.id}
                          className={`${isCurrentUser ? 'bg-[#FFF1E6]/80' : 'hover:bg-[#F8FAFC]'} transition-colors`}
                        >
                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <div className={`flex items-center justify-center w-8 h-8 rounded-xl font-display font-extrabold text-base ${
                              index === 0 ? 'bg-[#E5A410] text-[#091628]' :
                              index === 1 ? 'bg-slate-200 text-[#0E223D]' :
                              index === 2 ? 'bg-[#FED7BA] text-[#9A3412]' :
                              'bg-slate-100 text-slate-600'
                            }`}>
                              {index + 1}
                            </div>
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <Link href={`/profile/${player.id}`} className="flex flex-col group">
                              <span className={`text-sm font-extrabold uppercase flex items-center gap-1 transition-colors ${
                                isCurrentUser ? 'text-[#D95B09]' : 'text-[#0E223D] group-hover:text-[#1467A3]'
                              }`}>
                                {(player.stars || 0) > 0 && (
                                  <span className="inline-flex items-center gap-0.5 text-[#E5A410]">
                                    {Array.from({ length: player.stars }).map((_, sIdx) => (
                                      <Star key={sIdx} size={11} className="fill-[#E5A410] text-[#E5A410]" />
                                    ))}
                                  </span>
                                )}
                                <span>{player.nickname || player.name}</span>
                              </span>
                              {player.nickname && <span className="text-xs text-slate-500 font-medium">{player.name}</span>}
                            </Link>
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap text-center">
                            <div className="font-display text-2xl font-extrabold text-[#1467A3]">
                              {player.averagePoints.toFixed(2).replace('.', ',')}
                            </div>
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap text-center text-sm font-extrabold text-[#0E8F5B]">
                            {player.wins}
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap text-center text-sm font-extrabold text-[#0E223D]">
                            {winRate}%
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap text-center text-sm font-bold hidden sm:table-cell">
                            {player.tops > 0 ? <span className="text-[#0E8F5B]">{player.tops}</span> : <span className="text-slate-300">-</span>}
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap text-center text-sm font-bold hidden sm:table-cell">
                            {player.flops > 0 ? <span className="text-[#DC2626]">{player.flops}</span> : <span className="text-slate-300">-</span>}
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap text-center text-sm text-slate-500 font-bold hidden md:table-cell">
                            {player.sessionsCount}
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap text-center text-sm text-slate-500 font-bold hidden md:table-cell">
                            {player.totalMatches}
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap text-center text-sm text-slate-500 font-bold hidden md:table-cell">
                            {Math.floor(player.points)}
                          </td>
                        </tr>
                      );
                    }) : (
                      <tr>
                        <td colSpan={10} className="px-6 py-10 text-center text-slate-500 font-medium italic">
                          Aucune donnée disponible pour cette saison.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
