import { getSessionUser } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { redirect } from "next/navigation";
import Link from "next/link";
import BackButton from "@/components/BackButton";
import UserAvatar from "@/components/UserAvatar";
import { AvatarCameraBadge } from "@/components/AvatarUploadControl";
import dynamic from "next/dynamic";
import { Prisma } from "@prisma/client";
import {
  Star,
  Shield,
  History,
  Handshake,
  Swords,
  Archive,
  ArrowRight,
  LayoutGrid,
  Trophy,
  Activity,
  Calendar,
} from "lucide-react";

const PlayerStatsChart = dynamic(() => import("@/components/PlayerStatsChart"));
const PlayerRankChart = dynamic(() => import("@/components/PlayerRankChart"));

export default async function PlayerProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const p = await params;
  const currentUser = await getSessionUser();
  if (!currentUser) redirect("/login");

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

  if (!player) return <div className="text-center p-10 font-bold text-slate-500">Joueur introuvable</div>;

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

  const teammateStats = new Map<string, { user: Prisma.UserGetPayload<Record<string, never>>; totalPoints: number; matchesPlayed: number; winsTogether: number }>();
  const opponentStats = new Map<string, { user: Prisma.UserGetPayload<Record<string, never>>; lossesAgainst: number; matchesAgainst: number }>();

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
  const drawRate = totalMatchesPlayed > 0 ? Math.round((draws / totalMatchesPlayed) * 100) : 0;
  const lossRate = totalMatchesPlayed > 0 ? Math.max(0, 100 - winRate - drawRate) : 0;

  // Donut SVG geometry (r = 36, circumference = 2 * PI * 36 ≈ 226.19)
  const donutCircumference = 2 * Math.PI * 36;
  const winArc = totalMatchesPlayed > 0 ? (wins / totalMatchesPlayed) * donutCircumference : 0;
  const drawArc = totalMatchesPlayed > 0 ? (draws / totalMatchesPlayed) * donutCircumference : 0;
  const lossArc = totalMatchesPlayed > 0 ? (losses / totalMatchesPlayed) * donutCircumference : 0;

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
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    Object.entries(player.historicalStats as Record<string, any>).forEach(([key, val]) => {
      if (key.includes('_Final')) return;
      const cleanKey = key.replace(/^Saison\s+/i, '');
      const pts = typeof val === 'object' && val !== null ? val.averagePoints : val;
      if (pts && !isNaN(Number(pts))) {
        cleanHist.set(cleanKey, Number(pts));
      }
    });
  }

  const chartData: { name: string; average: number }[] = [];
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
      if (myGames === 0 && theirGames === 0) continue;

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

  const rankChartData: { name: string; rank: number }[] = [];

  if (historicalSessions > 0 || latestSeasonName === 'Saison 2026-2027') {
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

  const bestTeammates = Array.from(teammateStats.values())
    .sort((a, b) => {
      if (b.winsTogether !== a.winsTogether) return b.winsTogether - a.winsTogether;
      const aAvg = a.totalPoints / a.matchesPlayed;
      const bAvg = b.totalPoints / b.matchesPlayed;
      if (bAvg !== aAvg) return bAvg - aAvg;
      return b.matchesPlayed - a.matchesPlayed;
    });
  const bestTeammate = bestTeammates[0];

  const nemeses = Array.from(opponentStats.values())
    .filter(o => o.lossesAgainst > 0)
    .sort((a, b) => {
      if (b.lossesAgainst !== a.lossesAgainst) return b.lossesAgainst - a.lossesAgainst;
      const aLossRate = a.lossesAgainst / a.matchesAgainst;
      const bLossRate = b.lossesAgainst / b.matchesAgainst;
      if (bLossRate !== aLossRate) return bLossRate - aLossRate;
      return b.matchesAgainst - a.matchesAgainst;
    });
  const nemesis = nemeses[0];

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-20">
      <BackButton />

      {/* Profile Hero Banner */}
      <section className="hero-court-banner rounded-3xl p-6 sm:p-7 text-white shadow-lg">
        <div className="relative z-10 flex flex-col sm:flex-row items-center sm:items-start gap-6">
          <div className="relative shrink-0">
            <UserAvatar
              avatarUrl={player.avatarUrl}
              name={player.name}
              nickname={player.nickname}
              className="w-24 h-24 text-4xl font-extrabold border-4 border-white/25 shadow-xl"
              fallbackClassName="bg-[#16335A] text-white"
            />
            {(player.id === currentUser.id || ['PRESIDENT', 'ORGA', 'TRESORIER'].includes(currentUser.role)) && (
              <AvatarCameraBadge
                targetUserId={player.id}
                currentAvatarUrl={player.avatarUrl}
                playerName={player.nickname || player.name}
              />
            )}
          </div>

          <div className="flex-1 text-center sm:text-left">
            <div className="flex items-center justify-center sm:justify-start gap-2 flex-wrap">
              {(player.stars || 0) > 0 && (
                <span className="inline-flex items-center gap-0.5 text-[#E5A410]">
                  {Array.from({ length: player.stars }).map((_, sIdx) => (
                    <Star key={sIdx} size={18} className="fill-[#E5A410] text-[#E5A410]" />
                  ))}
                </span>
              )}
              <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-wide text-white leading-none">
                {player.name}
              </h1>
            </div>
            {player.nickname && (
              <p className="text-base sm:text-lg text-[#C3E1F7] font-semibold mt-1">
                &laquo; {player.nickname} &raquo;
              </p>
            )}

            <div className="flex flex-wrap justify-center sm:justify-start gap-2 mt-4">
              <span className="bg-[#F06D16] text-white font-extrabold px-3 py-1 rounded-full text-xs shadow-xs inline-flex items-center gap-1 tabular-nums">
                {totalSessions} Sessions <span className="text-[11px] font-medium opacity-90">({latestSeasonName.replace(/^Saison\s+/i, '')})</span>
              </span>
              <span className="bg-white/15 border border-white/20 text-white font-extrabold px-3 py-1 rounded-full text-xs inline-flex items-center gap-1.5 tabular-nums">
                <span>Actuelle : {(player.averagePoints || 0).toFixed(2).replace('.', ',')} pts</span>
                {(totalSessions < 4 && ghostAverage > 0) && (
                  <span title="Bouclier de classement actif (Moyenne lissée avec la saison précédente)" className="cursor-help text-[#FDE5A0] inline-flex">
                    <Shield size={13} />
                  </span>
                )}
              </span>
              {Array.from(cleanHist.entries()).map(([season, pts]) => (
                <span
                  key={season}
                  className="bg-white/10 border border-white/15 text-slate-200 font-bold px-3 py-1 rounded-full text-xs inline-flex items-center gap-1.5 tabular-nums"
                  title={`Ancienne moyenne enregistrée pour ${season}`}
                >
                  <History size={12} className="text-[#C3E1F7]" />
                  <span>{season} : {pts.toFixed(2).replace('.', ',')} pts</span>
                </span>
              ))}
              <span className="bg-white/10 border border-white/15 text-[#C3E1F7] font-bold px-3 py-1 rounded-full text-xs inline-flex items-center gap-1.5">
                <Calendar size={12} />
                <span>Membre depuis {new Date(player.createdAt).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}</span>
              </span>

              {(player.yellowCards || 0) > 0 && (
                <span className="bg-[#FEF7E0] text-[#92400E] font-extrabold px-3 py-1 rounded-full text-xs border border-[#FDE5A0] inline-flex items-center gap-1.5 tabular-nums">
                  <span className="w-2.5 h-3.5 rounded-[2px] bg-[#E5A410] border border-[#B45309] inline-block" />
                  {player.yellowCards} {player.yellowCards > 1 ? 'cartons jaunes' : 'carton jaune'}
                </span>
              )}
              {(player.redCards || 0) > 0 && (
                <span className="bg-[#FEECEB] text-[#DC2626] font-extrabold px-3 py-1 rounded-full text-xs border border-red-200 inline-flex items-center gap-1.5 tabular-nums">
                  <span className="w-2.5 h-3.5 rounded-[2px] bg-[#DC2626] border border-red-800 inline-block" />
                  {player.redCards} {player.redCards > 1 ? 'cartons rouges' : 'carton rouge'}
                </span>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* KPI Cards + Camembert / Donut */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* Taux de Victoire + Camembert */}
        <div className="card-club p-5 sm:p-6 rounded-3xl flex flex-col items-center justify-between text-center gap-3">
          <h3 className="text-slate-500 font-extrabold text-xs uppercase tracking-wider">
            TAUX DE VICTOIRE - <span className="text-[10px] font-semibold normal-case tracking-normal text-slate-400">{latestSeasonName}</span>
          </h3>

          <div className="relative w-28 h-28 flex items-center justify-center">
            <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
              <circle cx="50" cy="50" r="36" fill="none" stroke="#E2E8F0" strokeWidth="12" />
              {totalMatchesPlayed > 0 && (
                <>
                  {winArc > 0 && (
                    <circle
                      cx="50"
                      cy="50"
                      r="36"
                      fill="none"
                      stroke="#0E8F5B"
                      strokeWidth="12"
                      strokeDasharray={`${winArc} ${donutCircumference}`}
                      strokeDashoffset={0}
                    />
                  )}
                  {drawArc > 0 && (
                    <circle
                      cx="50"
                      cy="50"
                      r="36"
                      fill="none"
                      stroke="#E5A410"
                      strokeWidth="12"
                      strokeDasharray={`${drawArc} ${donutCircumference}`}
                      strokeDashoffset={-winArc}
                    />
                  )}
                  {lossArc > 0 && (
                    <circle
                      cx="50"
                      cy="50"
                      r="36"
                      fill="none"
                      stroke="#DC2626"
                      strokeWidth="12"
                      strokeDasharray={`${lossArc} ${donutCircumference}`}
                      strokeDashoffset={-(winArc + drawArc)}
                    />
                  )}
                </>
              )}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-display text-3xl font-extrabold text-[#0E223D] tabular-nums leading-none">
                {winRate}%
              </span>
              <span className="text-[10px] font-bold text-slate-400 uppercase mt-0.5">Victoires</span>
            </div>
          </div>

          <div className="flex items-center justify-center gap-3 text-[11px] font-extrabold tabular-nums">
            <span className="inline-flex items-center gap-1 text-[#0E8F5B]">
              <span className="w-2 h-2 rounded-full bg-[#0E8F5B]" />
              {wins}V ({winRate}%)
            </span>
            <span className="inline-flex items-center gap-1 text-[#B45309]">
              <span className="w-2 h-2 rounded-full bg-[#E5A410]" />
              {draws}N ({drawRate}%)
            </span>
            <span className="inline-flex items-center gap-1 text-[#DC2626]">
              <span className="w-2 h-2 rounded-full bg-[#DC2626]" />
              {losses}D ({lossRate}%)
            </span>
          </div>
        </div>

        {/* Meilleure Poule */}
        <div className="card-club p-5 sm:p-6 rounded-3xl flex flex-col items-center justify-center text-center gap-2">
          <div className="w-10 h-10 rounded-xl bg-[#E6F3FC] text-[#1467A3] flex items-center justify-center mb-1">
            <Trophy size={20} />
          </div>
          <h3 className="text-slate-500 font-extrabold text-xs uppercase tracking-wider">
            MEILLEURE POULE - <span className="text-[10px] font-semibold normal-case tracking-normal text-slate-400">{latestSeasonName}</span>
          </h3>
          {bestPoolReached !== Infinity ? (
            <>
              <div className="font-display text-5xl font-extrabold text-[#1467A3] tabular-nums leading-none mt-1">
                #{bestPoolReached}
              </div>
              <p className="text-xs text-slate-500 font-medium">Niveau le plus élevé atteint</p>
            </>
          ) : (
            <span className="text-slate-300 font-bold text-2xl">N/A</span>
          )}
        </div>

        {/* Matchs Joués */}
        <div className="card-club p-5 sm:p-6 rounded-3xl flex flex-col items-center justify-center text-center gap-2">
          <div className="w-10 h-10 rounded-xl bg-[#FFF1E6] text-[#D95B09] flex items-center justify-center mb-1">
            <Activity size={20} />
          </div>
          <h3 className="text-slate-500 font-extrabold text-xs uppercase tracking-wider">
            MATCHS JOUÉS - <span className="text-[10px] font-semibold normal-case tracking-normal text-slate-400">{latestSeasonName}</span>
          </h3>
          <div className="font-display text-5xl font-extrabold text-[#0E223D] tabular-nums leading-none mt-1">
            {totalMatchesPlayed}
          </div>
          <p className="text-xs text-slate-500 font-medium tabular-nums">{totalGamesWon} jeux marqués</p>
        </div>
      </div>

      {/* Best Teammate & Nemesis */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="bg-[#E6F7F0] p-6 rounded-3xl border border-emerald-200 relative overflow-hidden">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-display text-xl font-extrabold uppercase tracking-wide text-[#0E8F5B]">
              Meilleur Partenaire
            </h3>
            <div className="w-10 h-10 rounded-xl bg-white border border-emerald-200 text-[#0E8F5B] flex items-center justify-center">
              <Handshake size={20} />
            </div>
          </div>
          {bestTeammate ? (
            <div>
              <Link href={`/profile/${bestTeammate.user.id}`} className="font-display text-3xl font-extrabold text-[#0E223D] hover:text-[#0E8F5B] transition-colors">
                {bestTeammate.user.nickname || bestTeammate.user.name}
              </Link>
              <p className="text-emerald-900 font-medium text-sm mt-2">
                <strong className="text-[#0E8F5B] font-extrabold tabular-nums">
                  {bestTeammate.winsTogether} {bestTeammate.winsTogether > 1 ? 'victoires' : 'victoire'}
                </strong>{' '}
                {bestTeammate.winsTogether > 1 ? 'remportées' : 'remportée'} ensemble !
              </p>
              <p className="text-[11px] text-[#0E8F5B]/80 mt-1 uppercase tracking-wider font-extrabold tabular-nums">
                Joué {bestTeammate.matchesPlayed} {bestTeammate.matchesPlayed > 1 ? 'matchs' : 'match'} en équipe
              </p>
            </div>
          ) : (
            <div className="text-slate-500 text-sm italic">Pas encore assez de matchs joués.</div>
          )}
        </div>

        <div className="bg-[#FEECEB] p-6 rounded-3xl border border-red-200 relative overflow-hidden">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-display text-xl font-extrabold uppercase tracking-wide text-[#DC2626]">
              La Bête Noire
            </h3>
            <div className="w-10 h-10 rounded-xl bg-white border border-red-200 text-[#DC2626] flex items-center justify-center">
              <Swords size={20} />
            </div>
          </div>
          {nemesis ? (
            <div>
              <Link href={`/profile/${nemesis.user.id}`} className="font-display text-3xl font-extrabold text-[#0E223D] hover:text-[#DC2626] transition-colors">
                {nemesis.user.nickname || nemesis.user.name}
              </Link>
              <p className="text-red-900 font-medium text-sm mt-2">
                <strong className="text-[#DC2626] font-extrabold tabular-nums">
                  {nemesis.lossesAgainst} {nemesis.lossesAgainst > 1 ? 'défaites' : 'défaite'}
                </strong>{' '}
                en face à face.
              </p>
              <p className="text-[11px] text-[#DC2626]/80 mt-1 uppercase tracking-wider font-extrabold tabular-nums">
                Joué contre {nemesis.matchesAgainst} fois
              </p>
            </div>
          ) : (
            <div className="text-slate-500 text-sm italic">Aucun adversaire imbattable pour le moment !</div>
          )}
        </div>
      </div>

      {/* Evolution Charts */}
      {chartData.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <PlayerStatsChart data={chartData} />
          <PlayerRankChart data={rankChartData} />
        </div>
      )}

      {/* Player Archives */}
      <div className="space-y-4 pt-2">
        <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-[#0E223D] flex items-center gap-2.5">
          <Archive size={22} className="text-[#1467A3]" />
          <span>Archives du joueur</span>
        </h2>
        {poolPlayers.length === 0 ? (
          <div className="card-club rounded-3xl p-8 text-center text-slate-500 font-medium">
            Aucune session enregistrée.
          </div>
        ) : (
          <div className="space-y-3">
            {poolPlayers.map(pp => {
              const rawDate = new Date(pp.pool.session.date).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
              const formattedDate = rawDate.charAt(0).toUpperCase() + rawDate.slice(1);
              return (
                <Link
                  href={`/session/${pp.pool.sessionId}/results`}
                  key={pp.poolId}
                  className="card-club p-4 sm:p-5 rounded-2xl flex items-center justify-between gap-4 hover:border-[#C3E1F7] hover:shadow-md transition-all group"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <div className="bg-[#0E223D] text-white font-display font-extrabold text-xl px-4 py-2.5 rounded-xl shrink-0 tabular-nums">
                      Poule #{pp.pool.level}
                    </div>
                    <div className="min-w-0">
                      <div className="font-extrabold text-[#0E223D] text-sm sm:text-base truncate">
                        {formattedDate}
                      </div>
                      <div className="text-xs text-slate-500 font-semibold flex items-center gap-2 mt-0.5 tabular-nums">
                        <span>Place {pp.seed}</span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1">
                          <LayoutGrid size={12} className="text-[#1467A3]" />
                          Court n° {pp.pool.courtNumber}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="w-9 h-9 rounded-xl bg-[#F3F6FA] group-hover:bg-[#D95B09] text-slate-500 group-hover:text-white flex items-center justify-center transition-colors shrink-0">
                    <ArrowRight size={17} />
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
