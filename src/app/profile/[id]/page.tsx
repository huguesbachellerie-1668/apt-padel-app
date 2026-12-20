import { getSessionUser } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { redirect } from "next/navigation";
import Link from "next/link";
import BackButton from "@/components/BackButton";
import UserAvatar from "@/components/UserAvatar";
import { AvatarCameraBadge } from "@/components/AvatarUploadControl";
import dynamic from "next/dynamic";

const PlayerStatsChart = dynamic(() => import("@/components/PlayerStatsChart"));
const PlayerRankChart = dynamic(() => import("@/components/PlayerRankChart"));
import { Prisma } from "@prisma/client";

export default async function PlayerProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const p = await params;
  const currentUser = await getSessionUser();
  if (!currentUser) redirect("/login");

  // Fetch the target user and all others for ranking
  const [player, allUsers, allSessions, activeSeason] = await Promise.all([
    prisma.user.findUnique({ where: { id: p.id } }),
    prisma.user.findMany({ select: { id: true, points: true, totalMatches: true, historicalStats: true } }),
    prisma.session.findMany({
      where: { status: 'TERMINEE', isCounted: true },
      orderBy: { date: 'asc' },
      include: {
        season: true,
        pools: {
          include: {
            matches: {
              select: {
                 team1Player1Id: true, team1Player2Id: true, team2Player1Id: true, team2Player2Id: true,
                 team1Games: true, team2Games: true
              }
            }
          }
        }
      }
    }),
    prisma.season.findFirst({ where: { isActive: true } })
  ]);

  if (!player) return <div className="text-center p-10 font-bold text-gray-500">Joueur introuvable</div>;

  // Fetch all completed pools for this user AND all matches where this user actually played
  // (Crucial for Tournament mode where a player's 3 matches span both pools of a Méga Poule!)
  const [poolPlayers, playerMatches] = await Promise.all([
    prisma.poolPlayer.findMany({
      where: { 
        userId: player.id,
        pool: { session: { status: 'TERMINEE' } }
      },
      orderBy: {
        pool: { session: { date: 'desc' } }
      },
      include: {
        pool: {
          include: {
            session: true
          }
        }
      }
    }),
    prisma.match.findMany({
      where: {
        pool: { session: { status: 'TERMINEE', isCounted: true } },
        OR: [
          { team1Player1Id: player.id },
          { team1Player2Id: player.id },
          { team2Player1Id: player.id },
          { team2Player2Id: player.id }
        ]
      },
      include: {
        pool: {
          select: { sessionId: true, level: true }
        },
        team1Player1: true,
        team1Player2: true,
        team2Player1: true,
        team2Player2: true
      }
    })
  ]);

  const matchesBySessionId = new Map<string, typeof playerMatches>();
  for (const m of playerMatches) {
    const sid = m.pool.sessionId;
    const list = matchesBySessionId.get(sid) || [];
    list.push(m);
    matchesBySessionId.set(sid, list);
  }

  const teammateStats = new Map<string, { user: Prisma.UserGetPayload<Record<string, never>>, totalPoints: number, matchesPlayed: number, winsTogether: number }>();
  const opponentStats = new Map<string, { user: Prisma.UserGetPayload<Record<string, never>>, lossesAgainst: number, matchesAgainst: number }>();

  let totalSessions = 0;
  let totalMatchesPlayed = 0;
  let wins = 0;
  let draws = 0;
  let losses = 0;
  let totalGamesWon = 0;
  let bestPoolReached = Infinity;

  const countedPoolPlayers = poolPlayers.filter(pp => pp.pool.session.isCounted);
  const currentSeasonPoolPlayers = activeSeason
    ? countedPoolPlayers.filter(pp => pp.pool.session.seasonId === activeSeason.id)
    : countedPoolPlayers;

  const histStats = player.historicalStats ? (typeof player.historicalStats === 'object' ? player.historicalStats : JSON.parse(player.historicalStats as string)) : {};
  totalSessions = currentSeasonPoolPlayers.length;

  for (const pp of currentSeasonPoolPlayers) {
    if (pp.pool.level < bestPoolReached) bestPoolReached = pp.pool.level;

    const sessionMatches = matchesBySessionId.get(pp.pool.sessionId) || [];
    for (const match of sessionMatches) {
      const isTeam1 = match.team1Player1Id === player.id || match.team1Player2Id === player.id;
      const isTeam2 = match.team2Player1Id === player.id || match.team2Player2Id === player.id;
      if (!isTeam1 && !isTeam2) continue;

      const myGames = isTeam1 ? match.team1Games : match.team2Games;
      const theirGames = isTeam1 ? match.team2Games : match.team1Games;
      if (myGames === null || theirGames === null) continue;
      if (myGames === 0 && theirGames === 0) continue;

      totalMatchesPlayed++;
      totalGamesWon += myGames;
      let pointsEarnedInMatch = myGames;

      if (myGames > theirGames) {
         wins++;
         pointsEarnedInMatch += 30;
      } else if (myGames === theirGames) {
         draws++;
         pointsEarnedInMatch += 20;
      } else {
         losses++;
         pointsEarnedInMatch += 10;
      }

      // Teammate Tracking
      const myTeammateUser = isTeam1 
          ? (match.team1Player1Id === player.id ? match.team1Player2 : match.team1Player1)
          : (match.team2Player1Id === player.id ? match.team2Player2 : match.team2Player1);
      
      if (myTeammateUser) {
          const existingT = teammateStats.get(myTeammateUser.id) || { user: myTeammateUser, totalPoints: 0, matchesPlayed: 0, winsTogether: 0 };
          existingT.matchesPlayed++;
          existingT.totalPoints += pointsEarnedInMatch;
          if (myGames > theirGames) existingT.winsTogether++;
          teammateStats.set(myTeammateUser.id, existingT);
      }

      // Opponents Tracking
      const opponents = isTeam1 ? [match.team2Player1, match.team2Player2] : [match.team1Player1, match.team1Player2];
      for (const opp of opponents) {
          if (!opp) continue;
          const existingO = opponentStats.get(opp.id) || { user: opp, lossesAgainst: 0, matchesAgainst: 0 };
          existingO.matchesAgainst++;
          if (myGames < theirGames) {
              existingO.lossesAgainst++;
          }
          opponentStats.set(opp.id, existingO);
      }
    }
  }

  const winRate = totalMatchesPlayed > 0 ? Math.round((wins / totalMatchesPlayed) * 100) : 0;
  
  // Determine the season we are plotting
  const latestSeasonId = activeSeason?.id || (countedPoolPlayers.length > 0 ? countedPoolPlayers[0].pool.session.seasonId : null);
  const latestSeasonName = activeSeason?.name || allSessions.find(s => s.seasonId === latestSeasonId)?.season?.name || "Saison 2026-2027";

  let ghostAverage = 0;
  
  if (latestSeasonName === 'Saison 2026-2027') {
      const finalLastSeason = histStats['Saison 2025-2026_Final'];
      if (finalLastSeason) {
          ghostAverage = Number(finalLastSeason.averagePoints) || 0;
      } else {
          ghostAverage = Number(histStats['Saison 2025-2026']) || 0;
      }
  } else if (latestSeasonName === 'Saison 2025-2026') {
      ghostAverage = Number(histStats['Saison 2025-2026']) || Number(histStats['2025-2026']) || 0;
  } else {
      const keys = Object.keys(histStats).sort();
      if (keys.length > 0) {
         const lastStat = histStats[keys[keys.length - 1]];
         ghostAverage = typeof lastStat === 'object' && lastStat !== null ? Number(lastStat.averagePoints) || 0 : Number(lastStat) || 0;
      }
  }

  const cleanHist = new Map<string, number>();
  if (typeof player.historicalStats === 'object' && player.historicalStats !== null && !Array.isArray(player.historicalStats)) {
    Object.entries(player.historicalStats as Record<string, any>).forEach(([key, val]) => {
      if (key.includes('_Final')) return;
      const cleanKey = key.replace(/^Saison\s+/i, '');
      const pts = typeof val === 'object' && val !== null ? val.averagePoints : val;
      if (pts && !isNaN(Number(pts))) {
        cleanHist.set(cleanKey, Number(pts));
      }
    });
  }

  const chartData: {name: string, average: number}[] = [];
  if (ghostAverage > 0) {
    chartData.push({
      name: "Saison prec.",
      average: ghostAverage
    });
  }

  const chronologicalPools = [...currentSeasonPoolPlayers].reverse();
  let cumulativeSessionPoints = 0;
  let realMatches = 0;

  for (const pp of chronologicalPools) {
    let sessionPoints = 0;
    let validMatches = 0;
    const sessionMatches = matchesBySessionId.get(pp.pool.sessionId) || [];
    for (const match of sessionMatches) {
      const isTeam1 = match.team1Player1Id === player.id || match.team1Player2Id === player.id;
      const isTeam2 = match.team2Player1Id === player.id || match.team2Player2Id === player.id;
      if (!isTeam1 && !isTeam2) continue;

      const myGames = isTeam1 ? match.team1Games : match.team2Games;
      const theirGames = isTeam1 ? match.team2Games : match.team1Games;
      if (myGames === null || theirGames === null) continue;
      if (myGames === 0 && theirGames === 0) continue; // Match annulé (forfait/blessure)

      validMatches++;
      sessionPoints += myGames;
      if (myGames > theirGames) {
         sessionPoints += 30;
      } else if (myGames === theirGames) {
         sessionPoints += 20;
      } else {
         sessionPoints += 10;
      }
    }
    
    if (validMatches === 0) continue;

    cumulativeSessionPoints += (sessionPoints / 3);
    realMatches += validMatches;
    const realSessions = realMatches / 3;
    
    let currentAverage = 0;
    if (realSessions < 4 && ghostAverage > 0) {
        currentAverage = (ghostAverage + cumulativeSessionPoints) / (1 + realSessions);
    } else {
        currentAverage = cumulativeSessionPoints / realSessions;
    }
    
    const dateStr = new Date(pp.pool.session.date).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' });
    chartData.push({
      name: dateStr,
      average: currentAverage
    });
  }

  // --- Historique du Classement (Ranking) ---
  const userStats = new Map();
  for (const u of allUsers) {
    userStats.set(u.id, { 
       id: u.id,
       currentPoints: u.points || 0, 
       currentMatches: u.totalMatches || 0,
       dbPoints: 0,
       dbMatches: 0
    });
  }

  for (const session of allSessions) {
     for (const pool of session.pools) {
        for (const match of pool.matches) {
           const team1Ids = [match.team1Player1Id, match.team1Player2Id].filter(Boolean);
           const team2Ids = [match.team2Player1Id, match.team2Player2Id].filter(Boolean);
           
           if (match.team1Games !== null && match.team2Games !== null && !(match.team1Games === 0 && match.team2Games === 0)) {
               for (const uid of team1Ids) {
                   const st = userStats.get(uid);
                   if (st) {
                       st.dbMatches++;
                       st.dbPoints += match.team1Games;
                       if (match.team1Games > match.team2Games) st.dbPoints += 30;
                       else if (match.team1Games === match.team2Games) st.dbPoints += 20;
                       else st.dbPoints += 10;
                   }
               }
               for (const uid of team2Ids) {
                   const st = userStats.get(uid);
                   if (st) {
                       st.dbMatches++;
                       st.dbPoints += match.team2Games;
                       if (match.team2Games > match.team1Games) st.dbPoints += 30;
                       else if (match.team2Games === match.team1Games) st.dbPoints += 20;
                       else st.dbPoints += 10;
                   }
               }
           }
        }
     }
  }

  for (const [uid, stats] of userStats.entries()) {
     // We compute the total DB points generated during the 2025-2026 season specifically
     // But wait, the loop above calculated dbPoints across ALL sessions.
     // Since all users have their true Final stats saved for 2025-2026, and since the app's first season was 2025-2026,
     // their "Base Imported Stats" (before any app session) = Final 2025-2026 Stats - 2025-2026 DB matches.
     // To make this robust, let's look up their Final stats.
      const u = allUsers.find(x => x.id === uid);
      const hist = u?.historicalStats ? (typeof u.historicalStats === 'string' ? JSON.parse(u.historicalStats) : u.historicalStats) : {};
      
      if (latestSeasonName === 'Saison 2026-2027') {
          stats.startPoints = 0;
          stats.startSessions = 0;
          stats.ghostAverage = Number(hist['Saison 2025-2026_Final']?.averagePoints) || Number(hist['Saison 2025-2026']) || 0;
      } else {
          const final2526 = hist['Saison 2025-2026_Final'];
          if (final2526) {
              let dbPoints2526 = 0;
              let dbMatches2526 = 0;
              for (const session of allSessions) {
                  if (session.season?.name !== 'Saison 2025-2026') continue;
                  for (const pool of session.pools) {
                      for (const match of pool.matches) {
                          const isTeam1 = match.team1Player1Id === uid || match.team1Player2Id === uid;
                          const isTeam2 = match.team2Player1Id === uid || match.team2Player2Id === uid;
                          if (isTeam1 || isTeam2) {
                              const myGames = isTeam1 ? match.team1Games : match.team2Games;
                              const theirGames = isTeam1 ? match.team2Games : match.team1Games;
                              if (myGames !== null && theirGames !== null) {
                                  dbMatches2526++;
                                  let pts = myGames;
                                  if (myGames > theirGames) pts += 30;
                                  else if (myGames === theirGames) pts += 20;
                                  else pts += 10;
                                  dbPoints2526 += (pts / 3);
                              }
                          }
                      }
                  }
              }
              stats.startPoints = Math.max(0, final2526.points - dbPoints2526);
              stats.startSessions = Math.max(0, final2526.sessionsCount - Math.floor(dbMatches2526 / 3));
              stats.ghostAverage = 0;
          } else {
              stats.startPoints = 0;
              stats.startSessions = 0;
              stats.ghostAverage = 0;
          }
      }
      
      stats.trackingPoints = stats.startPoints;
      stats.trackingSessions = stats.startSessions;
      stats.trackingAverage = stats.trackingSessions > 0 ? stats.trackingPoints / stats.trackingSessions : stats.ghostAverage;
  }

  const playerTotalSessions = Math.floor((player.totalMatches || 0) / 3);
  const dbSessionsCount = countedPoolPlayers.length;
  const historicalSessions = Math.max(0, playerTotalSessions - dbSessionsCount);

  const rankChartData: {name: string, rank: number}[] = [];
  
  if (historicalSessions > 0 || latestSeasonName === 'Saison 2026-2027') {
      // Pour le point de départ, on classe tous les joueurs qui ont un historique
      const activeUsersStart = Array.from(userStats.values()).filter(u => u.ghostAverage > 0);
      if (activeUsersStart.length > 0) {
          const sortedUsers = activeUsersStart.sort((a, b) => b.ghostAverage - a.ghostAverage);
          const startRank = sortedUsers.findIndex(u => u.id === player.id) + 1;
          if (startRank > 0) {
              rankChartData.push({
                 name: "Départ",
                 rank: startRank
              });
          }
      }
  }

  for (const session of allSessions) {
     if (session.season?.name !== latestSeasonName) continue;
     
     for (const pool of session.pools) {
        for (const match of pool.matches) {
           const team1Ids = [match.team1Player1Id, match.team1Player2Id].filter(Boolean);
           const team2Ids = [match.team2Player1Id, match.team2Player2Id].filter(Boolean);
           
           if (match.team1Games !== null && match.team2Games !== null && !(match.team1Games === 0 && match.team2Games === 0)) {
               for (const uid of team1Ids) {
                   const st = userStats.get(uid);
                   if (st) {
                       let pts = match.team1Games;
                       if (match.team1Games > match.team2Games) pts += 30;
                       else if (match.team1Games === match.team2Games) pts += 20;
                       else pts += 10;
                       st.trackingPoints += (pts / 3);
                       st.trackingSessions += (1 / 3);
                   }
               }
               for (const uid of team2Ids) {
                   const st = userStats.get(uid);
                   if (st) {
                       let pts = match.team2Games;
                       if (match.team2Games > match.team1Games) pts += 30;
                       else if (match.team2Games === match.team1Games) pts += 20;
                       else pts += 10;
                       st.trackingPoints += (pts / 3);
                       st.trackingSessions += (1 / 3);
                   }
               }
           }
        }
     }
     
     for (const st of userStats.values()) {
         if (st.trackingSessions > 0) {
             if (st.trackingSessions < 4 && st.ghostAverage > 0) {
                 st.trackingAverage = (st.ghostAverage + st.trackingPoints) / (1 + st.trackingSessions);
             } else {
                 st.trackingAverage = st.trackingPoints / st.trackingSessions;
             }
         } else {
             st.trackingAverage = st.ghostAverage;
         }
     }
     
     const activeUsers = Array.from(userStats.values()).filter(u => u.trackingSessions > 0);
     const sortedUsers = activeUsers.sort((a, b) => b.trackingAverage - a.trackingAverage);
     const rank = sortedUsers.findIndex(u => u.id === player.id) + 1;
     
     const playedInSession = session.pools.some(p => p.matches.some(m => m.team1Player1Id === player.id || m.team1Player2Id === player.id || m.team2Player1Id === player.id || m.team2Player2Id === player.id));
     
     if (playedInSession) {
        const dateStr = new Date(session.date).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' });
        rankChartData.push({
           name: dateStr,
           rank: rank
        });
     }
  }
  
  // Calculate Best Teammate (highest volume of wins together, tie broken by average points per match, then matches played)
  const bestTeammates = Array.from(teammateStats.values())
    .sort((a,b) => {
        if (b.winsTogether !== a.winsTogether) return b.winsTogether - a.winsTogether;
        const aAvg = a.totalPoints / a.matchesPlayed;
        const bAvg = b.totalPoints / b.matchesPlayed;
        if (bAvg !== aAvg) return bAvg - aAvg;
        return b.matchesPlayed - a.matchesPlayed;
    });
  const bestTeammate = bestTeammates[0];

  // Calculate Nemesis (highest absolute losses against, tie broken by highest loss rate, then matches played)
  const nemeses = Array.from(opponentStats.values())
    .filter(o => o.lossesAgainst > 0)
    .sort((a,b) => {
        if (b.lossesAgainst !== a.lossesAgainst) return b.lossesAgainst - a.lossesAgainst;
        const aLossRate = a.lossesAgainst / a.matchesAgainst;
        const bLossRate = b.lossesAgainst / b.matchesAgainst;
        if (bLossRate !== aLossRate) return bLossRate - aLossRate;
        return b.matchesAgainst - a.matchesAgainst;
    });
  const nemesis = nemeses[0];

  return (
    <div className="max-w-4xl mx-auto space-y-8 pb-20">
      <div className="mb-8">
        <BackButton />
        <div className="flex items-center gap-6 mt-4">
           <div className="relative shrink-0">
             <UserAvatar
               avatarUrl={player.avatarUrl}
               name={player.name}
               nickname={player.nickname}
               className="w-24 h-24 text-4xl font-black border-4 border-white shadow-md"
               fallbackClassName="bg-gradient-to-br from-blue-100 to-blue-200 text-emerald-800"
             />
             {(player.id === currentUser.id || ['PRESIDENT', 'ORGA', 'TRESORIER'].includes(currentUser.role)) && (
               <AvatarCameraBadge
                 targetUserId={player.id}
                 currentAvatarUrl={player.avatarUrl}
                 playerName={player.nickname || player.name}
               />
             )}
           </div>
           <div>
              <h1 className="text-4xl font-black text-club-green flex items-center gap-3">
                {(player.stars || 0) > 0 && <span className="text-yellow-400 drop-shadow-sm">{'⭐'.repeat(player.stars)}</span>}
                {player.name}
              </h1>
              {player.nickname && <p className="text-xl text-gray-400 italic font-medium mt-1">"{player.nickname}"</p>}
              <div className="flex flex-wrap gap-2 mt-3">
                 <span className="bg-orange-100 text-orange-800 font-bold px-3 py-1 rounded-full text-sm shadow-sm border border-orange-200 flex items-center gap-1">
                   {totalSessions} Sessions <span className="text-[11px] font-medium opacity-75">({latestSeasonName.replace(/^Saison\s+/i, '')})</span>
                 </span>
                 <span className="bg-slate-100 text-emerald-800 font-bold px-3 py-1 rounded-full text-sm shadow-sm border border-slate-200 flex items-center gap-1">
                   Actuelle : {(player.averagePoints || 0).toFixed(2).replace('.', ',')} pts
                   {(totalSessions < 4 && ghostAverage > 0) && (
                       <span title="Bouclier de classement actif (Moyenne lissée avec la saison précédente)" className="cursor-help">🛡️</span>
                   )}
                 </span>
                   {Array.from(cleanHist.entries()).map(([season, pts]) => (
                      <span key={season} className="bg-gray-50 border border-gray-200 text-gray-600 font-bold px-3 py-1 rounded-full text-sm flex items-center gap-1 shadow-sm" title={`Ancienne moyenne enregistrée pour ${season}`}>
                        <span className="text-xs opacity-50">📜</span> {season} : {pts.toFixed(2).replace('.', ',')} pts
                      </span>
                   ))}
                 <span className="bg-purple-50 text-purple-800 font-bold px-3 py-1 rounded-full text-sm shadow-sm border border-purple-200">
                    Membre depuis {new Date(player.createdAt).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}
                 </span>
                 {(player.yellowCards || 0) > 0 && (
                   <span className="bg-yellow-100 text-yellow-900 font-black px-3 py-1 rounded-full text-sm shadow-sm border border-yellow-300 inline-flex items-center gap-1.5">
                     <span className="w-2.5 h-3.5 rounded-[2px] bg-yellow-400 border border-yellow-600 inline-block" />
                     {player.yellowCards} {player.yellowCards > 1 ? 'cartons jaunes' : 'carton jaune'}
                   </span>
                 )}
                 {(player.redCards || 0) > 0 && (
                   <span className="bg-red-100 text-red-800 font-black px-3 py-1 rounded-full text-sm shadow-sm border border-red-300 inline-flex items-center gap-1.5">
                     <span className="w-2.5 h-3.5 rounded-[2px] bg-red-600 border border-red-800 inline-block" />
                     {player.redCards} {player.redCards > 1 ? 'cartons rouges' : 'carton rouge'}
                   </span>
                 )}
              </div>
           </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Win Rate */}
        <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm flex flex-col items-center justify-center text-center">
            <h3 className="text-gray-400 font-bold text-xs uppercase tracking-widest mb-2">
              Taux de Victoire - <span className="text-[10px] font-medium normal-case tracking-normal">{latestSeasonName}</span>
            </h3>
            <div className="text-4xl font-black text-gray-800 flex items-end gap-1">
              {winRate}<span className="text-xl text-gray-400">%</span>
            </div>
            <p className="text-xs text-gray-400 mt-2 font-medium">{wins}V - {draws}N - {losses}D</p>
        </div>
        
        {/* Best Rule Reached */}
        <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm flex flex-col items-center justify-center text-center">
            <h3 className="text-gray-400 font-bold text-xs uppercase tracking-widest mb-2">
              Meilleure Poule - <span className="text-[10px] font-medium normal-case tracking-normal">{latestSeasonName}</span>
            </h3>
            {bestPoolReached !== Infinity ? (
              <>
                <div className="text-4xl font-black text-club-green flex items-end gap-1">
                  #{bestPoolReached}
                </div>
                <p className="text-xs text-gray-400 mt-2 font-medium">Niveau le plus élevé atteint</p>
              </>
            ) : (
              <span className="text-gray-300 font-medium">N/A</span>
            )}
        </div>

        {/* Total Matches */}
        <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm flex flex-col items-center justify-center text-center">
            <h3 className="text-gray-400 font-bold text-xs uppercase tracking-widest mb-2">
              Matchs Joués - <span className="text-[10px] font-medium normal-case tracking-normal">{latestSeasonName}</span>
            </h3>
            <div className="text-4xl font-black text-gray-800">
              {totalMatchesPlayed}
            </div>
            <p className="text-xs text-gray-400 mt-2 font-medium">{totalGamesWon} jeux marqués</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6">
         {/* Best Teammate */}
         <div className="bg-gradient-to-br from-green-50 to-emerald-50 p-8 rounded-3xl border border-green-100/50 relative overflow-hidden">
            <div className="absolute top-4 right-4 text-5xl opacity-20">🤝</div>
            <h3 className="text-green-800 font-black text-xl mb-4">Meilleur Partenaire</h3>
            {bestTeammate ? (
              <div>
                <Link href={`/profile/${bestTeammate.user.id}`} className="text-2xl font-black text-green-700 hover:text-green-900 transition-colors">
                  {bestTeammate.user.nickname || bestTeammate.user.name}
                </Link>
                <p className="text-green-600 font-medium mt-2">
                  <strong className="text-green-800">{bestTeammate.winsTogether} {bestTeammate.winsTogether > 1 ? 'victoires' : 'victoire'}</strong> {bestTeammate.winsTogether > 1 ? 'remportées' : 'remportée'} ensemble !
                </p>
                <p className="text-xs text-green-500/80 mt-1 uppercase tracking-wider font-bold">Joué {bestTeammate.matchesPlayed} {bestTeammate.matchesPlayed > 1 ? 'matchs' : 'match'} en équipe</p>
              </div>
            ) : (
              <div className="text-gray-400 text-sm italic">Pas encore assez de matchs joués.</div>
            )}
         </div>

         {/* Nemesis */}
         <div className="bg-gradient-to-br from-red-50 to-rose-50 p-8 rounded-3xl border border-red-100/50 relative overflow-hidden">
            <div className="absolute top-4 right-4 text-5xl opacity-20">🧛‍♂️</div>
            <h3 className="text-red-800 font-black text-xl mb-4">La Bête Noire</h3>
            {nemesis ? (
              <div>
                <Link href={`/profile/${nemesis.user.id}`} className="text-2xl font-black text-red-700 hover:text-red-900 transition-colors">
                  {nemesis.user.nickname || nemesis.user.name}
                </Link>
                <p className="text-red-600 font-medium mt-2">
                  <strong className="text-red-800">{nemesis.lossesAgainst} {nemesis.lossesAgainst > 1 ? 'défaites' : 'défaite'}</strong> en face à face.
                </p>
                <p className="text-xs text-red-500/80 mt-1 uppercase tracking-wider font-bold">Joué contre {nemesis.matchesAgainst} fois</p>
              </div>
            ) : (
              <div className="text-gray-400 text-sm italic">Aucun adversaire imbattable pour le moment !</div>
            )}
         </div>
      </div>

      {chartData.length > 0 && (
        <div className="mt-12 grid grid-cols-1 lg:grid-cols-2 gap-6">
          <PlayerStatsChart data={chartData} />
          <PlayerRankChart data={rankChartData} />
        </div>
      )}

      <div className="mt-12">
        <h2 className="text-2xl font-bold text-gray-800 flex items-center gap-3 mb-6">
          <span className="text-3xl">🗂️</span> Archives du joueur
        </h2>
        {poolPlayers.length === 0 ? (
          <p className="text-gray-500 text-center py-10">Aucune session enregistrée.</p>
        ) : (
          <div className="space-y-4">
             {poolPlayers.map(pp => (
               <Link href={`/session/${pp.pool.sessionId}/results`} key={pp.poolId} className="bg-white border border-gray-100 p-5 rounded-2xl flex items-center justify-between hover:border-slate-300 hover:shadow-md transition-all group">
                  <div className="flex items-center gap-6">
                    <div className="bg-slate-50 text-emerald-800 font-black text-xl px-4 py-3 rounded-xl">
                      Poule #{pp.pool.level}
                    </div>
                    <div>
                      <div className="font-bold text-gray-900 text-lg capitalize">{new Date(pp.pool.session.date).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</div>
                      <div className="text-sm text-gray-500 font-medium flex items-center gap-1">Place {pp.seed} | <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M4 5h16M4 19h16M4 5v14M20 5v14M12 5v14M4 12h16"></path></svg> Terrain {pp.pool.courtNumber}</div>
                    </div>
                  </div>
                  <div className="text-orange-500 font-black text-2xl group-hover:scale-110 transition-transform">
                    👉
                  </div>
               </Link>
             ))}
          </div>
        )}
      </div>

    </div>
  );
}
