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

  // Donut SVG geometry (r = 44, circumference = 2 * PI * 44 ≈ 276.46 — exact maquette)
  const donutCircumference = 2 * Math.PI * 44;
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
    <div className="max-w-4xl mx-auto flex flex-col gap-[18px] pb-20">
      <BackButton />

      {/* CARTE PROFIL UNIFIÉE EXACT MAQUETTE */}
      <section className="session-hero-card">
        <div className="hero-court-banner p-6 text-white flex flex-wrap items-center justify-between gap-4">
          <div className="relative z-10 flex items-center gap-4">
            <div className="relative shrink-0">
              <UserAvatar
                avatarUrl={player.avatarUrl}
                name={player.name}
                nickname={player.nickname}
                className="w-[68px] h-[68px] text-2xl font-extrabold border-2 border-white/25 shadow-md"
                fallbackClassName="bg-gradient-to-br from-[#D95B09] to-[#E5A410] text-white"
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
              {player.role !== 'JOUEUR' && (
                <span className="pro-badge pro-badge-tournoi mb-1.5">
                  {player.role === 'ORGA' ? 'VICE-PRÉSIDENT' : player.role}
                </span>
              )}
              <div className="flex items-center gap-1.5 flex-wrap">
                <h1 className="font-display text-[30px] sm:text-[32px] font-extrabold uppercase tracking-[0.03em] leading-none text-white">
                  {(player.nickname || player.name).toUpperCase()}
                </h1>
                {(player.stars || 0) > 0 && (
                  <span className="inline-flex items-center gap-0.5 text-[#E5A410]">
                    {Array.from({ length: player.stars }).map((_, sIdx) => (
                      <Star key={sIdx} size={16} className="fill-[#E5A410] text-[#E5A410]" />
                    ))}
                  </span>
                )}
              </div>
              <div className="text-[13px] text-white/80 mt-0.5">
                {player.name} · Membre depuis {new Date(player.createdAt).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}
              </div>

              <div className="flex flex-wrap gap-1.5 mt-2.5">
                <span className="pro-badge tabular-nums" style={{ background: 'rgba(255,255,255,0.12)', color: '#fff', border: '1px solid rgba(255,255,255,0.18)' }}>
                  Actuelle : {(player.averagePoints || 0).toFixed(2).replace('.', ',')} pts
                  {(totalSessions < 4 && ghostAverage > 0) && (
                    <span title="Bouclier de classement actif (Moyenne lissée avec la saison précédente)" className="cursor-help text-[#FDE5A0] inline-flex ml-1">
                      <Shield size={12} />
                    </span>
                  )}
                </span>
                {Array.from(cleanHist.entries()).map(([season, pts]) => (
                  <span
                    key={season}
                    className="pro-badge tabular-nums"
                    style={{ background: 'rgba(255,255,255,0.08)', color: 'rgba(255,255,255,0.85)', border: '1px solid rgba(255,255,255,0.14)' }}
                    title={`Ancienne moyenne enregistrée pour ${season}`}
                  >
                    {season} : {pts.toFixed(2).replace('.', ',')} pts
                  </span>
                ))}
                {(player.yellowCards || 0) > 0 && (
                  <span className="pro-badge tabular-nums" style={{ background: 'rgba(250,204,21,0.22)', color: '#FEF08A', border: '1px solid rgba(250,204,21,0.45)' }}>
                    <span className="w-[8px] h-[11px] rounded-[2px] bg-[#FACC15] inline-block" />
                    {player.yellowCards} {player.yellowCards > 1 ? 'cartons jaunes' : 'carton jaune'}
                  </span>
                )}
                {(player.redCards || 0) > 0 && (
                  <span className="pro-badge tabular-nums" style={{ background: 'rgba(220,38,38,0.28)', color: '#FECACA', border: '1px solid rgba(248,113,113,0.5)' }}>
                    <span className="w-[8px] h-[11px] rounded-[2px] bg-[#EF4444] inline-block" />
                    {player.redCards} {player.redCards > 1 ? 'cartons rouges' : 'carton rouge'}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="relative z-10 text-right">
            <div className="text-[11px] font-extrabold tracking-[0.08em] uppercase text-[#93D5FF]">
              TAUX DE VICTOIRE <span className="text-[10px] opacity-80 normal-case font-semibold">- {latestSeasonName}</span>
            </div>
            <div className="font-display tabular-nums text-[44px] font-extrabold leading-none mt-1">
              {winRate}%
            </div>
          </div>
        </div>

        {/* Corps de la carte profil (Camembert + Meilleure Poule + Sessions + Partenaire/Bête Noire + Courbes) */}
        <div className="p-5 sm:p-[22px] flex flex-col gap-[18px]">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {/* Camembert Bilan matchs */}
            <div className="flex flex-col gap-2">
              <div className="text-[11.5px] font-extrabold uppercase tracking-[0.08em] text-[#7F91AA] tabular-nums">
                Bilan matchs ({totalMatchesPlayed} joués · {totalGamesWon} jeux)
              </div>
              <div className="flex items-center gap-4 bg-[#F8FAFC] border border-[#E2E8F0] rounded-[16px] p-3.5 sm:px-4 flex-1">
                <div className="relative w-[108px] h-[108px] shrink-0">
                  <svg viewBox="0 0 120 120" className="w-[108px] h-[108px] -rotate-90">
                    <circle cx="60" cy="60" r="44" fill="none" stroke="#E2E8F0" strokeWidth="18" />
                    {totalMatchesPlayed > 0 && (
                      <>
                        {winArc > 0 && (
                          <circle cx="60" cy="60" r="44" fill="none" stroke="#0E8F5B" strokeWidth="18" strokeDasharray={`${winArc} ${donutCircumference}`} strokeDashoffset={0} />
                        )}
                        {drawArc > 0 && (
                          <circle cx="60" cy="60" r="44" fill="none" stroke="#E5A410" strokeWidth="18" strokeDasharray={`${drawArc} ${donutCircumference}`} strokeDashoffset={-winArc} />
                        )}
                        {lossArc > 0 && (
                          <circle cx="60" cy="60" r="44" fill="none" stroke="#DC2626" strokeWidth="18" strokeDasharray={`${lossArc} ${donutCircumference}`} strokeDashoffset={-(winArc + drawArc)} />
                        )}
                      </>
                    )}
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="font-display tabular-nums text-[24px] font-extrabold text-[#0E223D] leading-none">{winRate}%</span>
                    <span className="text-[9.5px] font-bold uppercase text-[#7F91AA] mt-0.5">Victoires</span>
                  </div>
                </div>

                <div className="flex-1 flex flex-col gap-2 text-[12.5px] tabular-nums">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-bold text-[#0E223D]">
                      <span className="w-2.5 h-2.5 rounded-[3px] bg-[#0E8F5B] inline-block" />Victoires
                    </span>
                    <span className="font-extrabold text-[#0E8F5B]">{wins} · {winRate}%</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-bold text-[#0E223D]">
                      <span className="w-2.5 h-2.5 rounded-[3px] bg-[#E5A410] inline-block" />Nuls
                    </span>
                    <span className="font-extrabold text-[#B47B05]">{draws} · {drawRate}%</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-bold text-[#0E223D]">
                      <span className="w-2.5 h-2.5 rounded-[3px] bg-[#DC2626] inline-block" />Défaites
                    </span>
                    <span className="font-extrabold text-[#DC2626]">{losses} · {lossRate}%</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Meilleure Poule + Sessions jouées */}
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-[16px] p-4 flex flex-col justify-center items-center text-center">
                <span className="text-[10.5px] font-extrabold uppercase tracking-[0.06em] text-[#7F91AA]">Meilleure Poule</span>
                <span className="text-[10px] text-[#7F91AA] mb-1">{latestSeasonName}</span>
                {bestPoolReached !== Infinity ? (
                  <>
                    <span className="font-display tabular-nums text-[42px] font-extrabold text-[#1467A3] leading-none">#{bestPoolReached}</span>
                    <span className="text-[11px] text-[#4E607A] mt-1">Niveau max atteint</span>
                  </>
                ) : (
                  <span className="text-slate-300 font-bold text-2xl">N/A</span>
                )}
              </div>

              <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-[16px] p-4 flex flex-col justify-center items-center text-center">
                <span className="text-[10.5px] font-extrabold uppercase tracking-[0.06em] text-[#7F91AA]">Sessions jouées</span>
                <span className="text-[10px] text-[#7F91AA] mb-1">{latestSeasonName}</span>
                <span className="font-display tabular-nums text-[42px] font-extrabold text-[#0E223D] leading-none">{totalSessions}</span>
                <span className="text-[11px] text-[#4E607A] mt-1 tabular-nums">{player.tops} TOP · {player.flops} FLOP</span>
              </div>
            </div>
          </div>

          {/* MEILLEUR PARTENAIRE & LA BÊTE NOIRE */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <div
              className="rounded-[18px] p-[18px] border flex items-center justify-between gap-3.5"
              style={{ background: 'linear-gradient(135deg, #F2FBF7 0%, #E6F7F0 100%)', borderColor: '#BCE9D6' }}
            >
              <div>
                <div className="text-[11px] font-extrabold uppercase tracking-[0.08em] text-[#0E8F5B] flex items-center gap-1.5">
                  <Handshake size={14} />
                  Meilleur Partenaire
                </div>
                {bestTeammate ? (
                  <>
                    <Link href={`/profile/${bestTeammate.user.id}`} className="font-display text-[30px] font-extrabold text-[#0A5C3B] hover:underline leading-[1.1] mt-1 block uppercase">
                      {bestTeammate.user.nickname || bestTeammate.user.name}
                    </Link>
                    <div className="text-[13px] font-bold text-[#147850] mt-0.5 tabular-nums">
                      {bestTeammate.winsTogether} {bestTeammate.winsTogether > 1 ? 'victoires remportées' : 'victoire remportée'} ensemble
                    </div>
                    <div className="text-[11px] font-semibold text-[#1E9665] mt-0.5 tabular-nums">
                      {bestTeammate.matchesPlayed} {bestTeammate.matchesPlayed > 1 ? 'matchs joués' : 'match joué'} en équipe
                    </div>
                  </>
                ) : (
                  <div className="text-slate-500 text-sm italic mt-2">Pas encore assez de matchs joués.</div>
                )}
              </div>
              {bestTeammate && (
                <UserAvatar
                  avatarUrl={bestTeammate.user.avatarUrl}
                  name={bestTeammate.user.name}
                  nickname={bestTeammate.user.nickname}
                  className="w-[52px] h-[52px] text-base shrink-0"
                  fallbackClassName="bg-[#0E8F5B] text-white"
                />
              )}
            </div>

            <div
              className="rounded-[18px] p-[18px] border flex items-center justify-between gap-3.5"
              style={{ background: 'linear-gradient(135deg, #FFF7F7 0%, #FEECEB 100%)', borderColor: '#FECACA' }}
            >
              <div>
                <div className="text-[11px] font-extrabold uppercase tracking-[0.08em] text-[#DC2626] flex items-center gap-1.5">
                  <Swords size={14} />
                  La Bête Noire
                </div>
                {nemesis ? (
                  <>
                    <Link href={`/profile/${nemesis.user.id}`} className="font-display text-[30px] font-extrabold text-[#991B1B] hover:underline leading-[1.1] mt-1 block uppercase">
                      {nemesis.user.nickname || nemesis.user.name}
                    </Link>
                    <div className="text-[13px] font-bold text-[#B91C1C] mt-0.5 tabular-nums">
                      {nemesis.lossesAgainst} {nemesis.lossesAgainst > 1 ? 'défaites' : 'défaite'} en face à face
                    </div>
                    <div className="text-[11px] font-semibold text-[#DC2626] mt-0.5 tabular-nums">
                      Joué contre {nemesis.matchesAgainst} fois
                    </div>
                  </>
                ) : (
                  <div className="text-slate-500 text-sm italic mt-2">Aucun adversaire imbattable pour le moment !</div>
                )}
              </div>
              {nemesis && (
                <UserAvatar
                  avatarUrl={nemesis.user.avatarUrl}
                  name={nemesis.user.name}
                  nickname={nemesis.user.nickname}
                  className="w-[52px] h-[52px] text-base shrink-0"
                  fallbackClassName="bg-[#DC2626] text-white"
                />
              )}
            </div>
          </div>

          {/* Evolution Charts */}
          {chartData.length > 0 && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
              <PlayerStatsChart data={chartData} />
              <PlayerRankChart data={rankChartData} />
            </div>
          )}
        </div>
      </section>

      {/* Archives du joueur */}
      <section className="pro-card p-5 sm:p-[22px] flex flex-col gap-3">
        <div className="flex justify-between items-center gap-2.5 flex-wrap">
          <div>
            <div className="section-eyebrow">Historique individuel</div>
            <h2 className="font-display text-[26px] font-extrabold text-[#0E223D] uppercase leading-tight">
              Archives du joueur
            </h2>
          </div>
          <span className="pro-badge pro-badge-neutral tabular-nums">
            {poolPlayers.length} session{poolPlayers.length > 1 ? 's' : ''} enregistrée{poolPlayers.length > 1 ? 's' : ''}
          </span>
        </div>

        {poolPlayers.length === 0 ? (
          <p className="text-slate-500 text-center py-6 text-sm font-medium">Aucune session enregistrée.</p>
        ) : (
          <div className="flex flex-col gap-2.5">
            {poolPlayers.map(pp => {
              const rawDate = new Date(pp.pool.session.date).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
              const formattedDate = rawDate.charAt(0).toUpperCase() + rawDate.slice(1);
              return (
                <Link
                  href={`/session/${pp.pool.sessionId}/results`}
                  key={pp.poolId}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-[16px] border border-[#E2E8F0] bg-[#F8FAFC] hover:bg-white hover:border-[#C3E1F7] transition-all no-underline"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="font-display bg-[#0E223D] text-white text-[20px] font-extrabold px-3.5 py-2 rounded-[12px] min-w-[86px] text-center tabular-nums shrink-0">
                      POULE #{pp.pool.level}
                    </div>
                    <div className="min-w-0">
                      <div className="text-[14.5px] font-extrabold text-[#0E223D] flex items-center gap-2 flex-wrap">
                        <span>{formattedDate}</span>
                        {pp.pool.session.isTournament && (
                          <span className="pro-badge pro-badge-court" style={{ fontSize: '10px', padding: '2px 7px' }}>
                            Tournoi
                          </span>
                        )}
                      </div>
                      <div className="text-[12px] text-[#4E607A] mt-0.5 tabular-nums">
                        Place #{pp.seed} · Court n° {pp.pool.courtNumber}
                      </div>
                    </div>
                  </div>
                  <ArrowRight size={17} className="text-[#D95B09] shrink-0" />
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
