"use client";

import React, { useState, useMemo } from "react";
import BackButton from "@/components/BackButton";
import MatchTimer from "@/components/MatchTimer";
import WhatsAppShareButton from "@/components/WhatsAppShareButton";
import WhatsAppShareTextButton from "@/components/WhatsAppShareTextButton";
import UserAvatar from "@/components/UserAvatar";

export interface ClassicSimPlayer {
  id: string;
  name: string;
  nickname: string | null;
  avatarUrl: string | null;
  stars: number;
  averagePoints: number;
  points: number;
  totalMatches: number;
  tops: number;
  flops: number;
  lastCalculatedLevel: number | null;
  lastPoolLevel: number | null;
  playedLastSession: boolean;
  isExistingMember: boolean;
}

export interface ClassicSimSession {
  id: string;
  date: string;
  status: string;
  isTournament: boolean;
  courts: number;
  registrations: {
    userId: string;
    isReturningFromInjury: boolean;
    createdAt: string;
  }[];
  reservations: {
    id: string;
    clubName: string;
    name: string;
    startTime: string;
    defaultPoolLevel: number | null;
  }[];
}

interface RegEntry {
  userId: string;
  isReturningFromInjury: boolean;
  createdAt: string;
  priorityType?: number;
}

interface ClassicSimMatch {
  id: string;
  order: number;
  courtNumber: number;
  team1Label: string;
  team2Label: string;
  team1Players: [ClassicSimPlayer, ClassicSimPlayer];
  team2Players: [ClassicSimPlayer, ClassicSimPlayer];
}

interface ClassicSimPool {
  level: number;
  players: ClassicSimPlayer[];
  matches: ClassicSimMatch[];
}

function shortName(p: ClassicSimPlayer) {
  return p.nickname || p.name.split(" ")[0];
}

const RedMedicalCross = ({ size = "sm" }: { size?: "xs" | "sm" }) => (
  <svg
    className={`${size === "xs" ? "w-3 h-3" : "w-3.5 h-3.5"} text-red-600 inline-block shrink-0`}
    viewBox="0 0 24 24"
    fill="currentColor"
    aria-label="Retour blessure"
  >
    <path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6V3z" />
  </svg>
);

export default function ClassicSimulator({
  players,
  sessions,
  currentUserId,
  matchDuration
}: {
  players: ClassicSimPlayer[];
  sessions: ClassicSimSession[];
  currentUserId: string;
  matchDuration: number;
}) {
  const initialSession =
    sessions.find(s => !s.isTournament && s.registrations.length >= 4) ||
    sessions.find(s => s.registrations.length >= 4) ||
    sessions[0];

  // 3 vues identiques aux vraies pages classiques :
  // 'session' = Détails Session (/session/[id])
  // 'pool'    = Feuille de Poule & Matchs (/pool/[id])
  // 'results' = Résultats de la Session (/session/[id]/results)
  const [activeView, setActiveView] = useState<"session" | "pool" | "results">("session");
  const [selectedPoolLevel, setSelectedPoolLevel] = useState<number>(1);

  const [courtsCount, setCourtsCount] = useState<number>(() =>
    initialSession && initialSession.courts >= 1 ? Math.min(12, initialSession.courts) : 6
  );

  const [registrations, setRegistrations] = useState<RegEntry[]>(() => {
    if (initialSession && initialSession.registrations.length >= 4) {
      return initialSession.registrations.map(r => ({
        userId: r.userId,
        isReturningFromInjury: r.isReturningFromInjury,
        createdAt: r.createdAt
      }));
    }
    const activePlayers = players.filter(p => p.totalMatches > 0 || p.averagePoints > 0).slice(0, 24);
    const baseTime = Date.now() - 3600 * 1000 * 24;
    return activePlayers.map((p, idx) => ({
      userId: p.id,
      isReturningFromInjury: false,
      createdAt: new Date(baseTime + idx * 60000).toISOString()
    }));
  });

  const [selectedSessionId, setSelectedSessionId] = useState<string>(initialSession?.id || "");
  const [poolReservations, setPoolReservations] = useState<Record<number, string>>({});
  const [scores, setScores] = useState<Record<string, { t1: string; t2: string }>>({});
  const [newRegUserId, setNewRegUserId] = useState<string>("");
  const [newRegInjury, setNewRegInjury] = useState<boolean>(false);

  const playerMap = useMemo(() => new Map(players.map(p => [p.id, p])), [players]);
  const currentSessionObj = sessions.find(s => s.id === selectedSessionId) || initialSession;

  function handleLoadSession(sessionId: string) {
    setSelectedSessionId(sessionId);
    const s = sessions.find(x => x.id === sessionId);
    if (!s) return;
    setCourtsCount(Math.min(12, Math.max(1, s.courts || 6)));
    setRegistrations(
      s.registrations.map(r => ({
        userId: r.userId,
        isReturningFromInjury: r.isReturningFromInjury,
        createdAt: r.createdAt
      }))
    );
    setScores({});
    setSelectedPoolLevel(1);
    setActiveView("session");
  }

  function handleQuickFill(count: number, courts: number) {
    setCourtsCount(courts);
    const pool = players.filter(p => p.totalMatches > 0 || p.averagePoints > 0);
    const chosen = (pool.length >= count ? pool : players).slice(0, count);
    const baseTime = Date.now() - 3600 * 1000 * 24;
    setRegistrations(
      chosen.map((p, idx) => ({
        userId: p.id,
        isReturningFromInjury: false,
        createdAt: new Date(baseTime + idx * 60000).toISOString()
      }))
    );
    setScores({});
    setSelectedPoolLevel(1);
    setActiveView("session");
  }

  function handleManualRegister(e: React.FormEvent) {
    e.preventDefault();
    if (!newRegUserId) return;
    if (registrations.some(r => r.userId === newRegUserId)) return;
    setRegistrations(prev => [
      ...prev,
      {
        userId: newRegUserId,
        isReturningFromInjury: newRegInjury,
        createdAt: new Date().toISOString()
      }
    ]);
    setNewRegUserId("");
    setNewRegInjury(false);
  }

  function handleToggleInjury(userId: string) {
    setRegistrations(prev =>
      prev.map(r =>
        r.userId === userId
          ? { ...r, isReturningFromInjury: !r.isReturningFromInjury }
          : r
      )
    );
  }

  function handleUnregister(userId: string) {
    setRegistrations(prev => prev.filter(r => r.userId !== userId));
  }

  function handleSwapOrder(idx: number, direction: "up" | "down", sortedList: RegEntry[]) {
    const targetIdx = direction === "up" ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= sortedList.length) return;
    const uA = sortedList[idx].userId;
    const uB = sortedList[targetIdx].userId;
    setRegistrations(prev => {
      const next = prev.map(r => ({ ...r }));
      const rA = next.find(r => r.userId === uA);
      const rB = next.find(r => r.userId === uB);
      if (rA && rB) {
        const tmp = rA.createdAt;
        rA.createdAt = rB.createdAt;
        rB.createdAt = tmp;
      }
      return next;
    });
  }

  // --- Algorithme EXACT de génération des poules classiques (miroir de generatePools dans admin/actions.ts) ---
  const classicData = useMemo(() => {
    const regsWithPriority: RegEntry[] = registrations.map(reg => {
      const p = playerMap.get(reg.userId);
      let priorityType = 3;
      if (p?.playedLastSession) priorityType = 1;
      else if (p?.isExistingMember) priorityType = 2;
      return { ...reg, priorityType };
    });

    regsWithPriority.sort((a, b) => {
      if (a.priorityType !== b.priorityType) return (a.priorityType || 3) - (b.priorityType || 3);
      return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    });

    const totalPossiblePools = Math.floor(regsWithPriority.length / 4);
    const actualPoolsCount = Math.min(totalPossiblePools, courtsCount);
    const maxPlayers = actualPoolsCount * 4;

    const selectedRegs = regsWithPriority.slice(0, maxPlayers);
    const unselectedRegs = regsWithPriority.slice(maxPlayers);

    const N = maxPlayers;
    const userToReg = new Map(selectedRegs.map(r => [r.userId, r]));

    const electedUsers = selectedRegs
      .map(r => playerMap.get(r.userId)!)
      .filter(Boolean)
      .sort((a, b) => b.averagePoints - a.averagePoints);

    const naturalLevelMap = new Map<string, number>();
    const naturalPoolMap = new Map<string, number>();
    electedUsers.forEach((u, i) => {
      naturalLevelMap.set(u.id, Math.ceil(((i + 1) * 10) / Math.max(1, N)));
      naturalPoolMap.set(u.id, Math.floor(i / 4) + 1);
    });

    const finalUsers = [...electedUsers];

    // Décalage initial retour de blessure (+1 poule)
    for (const u of [...finalUsers]) {
      const reg = userToReg.get(u.id);
      if (reg && reg.isReturningFromInjury) {
        const idx = finalUsers.findIndex(fu => fu.id === u.id);
        const target = Math.min(finalUsers.length - 1, idx + 4);
        const [rem] = finalUsers.splice(idx, 1);
        finalUsers.splice(target, 0, rem);
      }
    }

    // Plafonnement & glissement (< 8 poules via lastCalculatedLevel, >= 8 poules via lastPoolLevel)
    if (actualPoolsCount > 0 && actualPoolsCount < 8) {
      let hasMoved = true;
      let iterations = 0;
      const MAX_ITERATIONS = 100;
      const injuryOffset = Math.ceil(10 / actualPoolsCount);

      const getLevelBounds = (targetUser: ClassicSimPlayer) => {
        const dbLvl = targetUser.lastCalculatedLevel;
        const hasHistory = dbLvl !== null && dbLvl !== undefined && dbLvl !== 0;
        const isInj = Boolean(userToReg.get(targetUser.id)?.isReturningFromInjury);
        const injOff = isInj ? injuryOffset : 0;
        const baseMin = hasHistory ? Math.max(1, dbLvl - 3) : 1;
        const maxLvl = hasHistory ? Math.min(10, dbLvl + 3 + injOff) : 10;
        let minLvl = baseMin + injOff;
        if (isInj) {
          const natLvl = naturalLevelMap.get(targetUser.id) || 1;
          minLvl = Math.max(minLvl, natLvl + injOff);
        }
        // Règle 1 : plafonne toujours minLvl par maxLvl (+3 poules puis +1 blessure)
        minLvl = Math.min(minLvl, maxLvl);
        return { minLvl, maxLvl, hasHistory };
      };

      while (hasMoved && iterations < MAX_ITERATIONS) {
        hasMoved = false;
        iterations++;

        for (let i = 0; i < N; i++) {
          const u = finalUsers[i];
          const theoreticalLevel = Math.ceil(((i + 1) * 10) / N);
          const { minLvl: minLevelAllowed, maxLvl: maxLevelAllowed, hasHistory } = getLevelBounds(u);

          if (hasHistory) {
            if (theoreticalLevel < minLevelAllowed) {
              let target = -1;
              for (let j = i + 1; j < N; j++) {
                const { minLvl: minJ, maxLvl: maxJ } = getLevelBounds(finalUsers[j]);
                const newLevelForJ = Math.ceil(((i + 1) * 10) / N);
                if (minJ <= newLevelForJ && maxJ >= newLevelForJ) {
                  target = j;
                  break;
                }
              }
              if (target !== -1) {
                const [shiftedUser] = finalUsers.splice(target, 1);
                finalUsers.splice(i, 0, shiftedUser);
                hasMoved = true;
                break;
              }
            } else if (theoreticalLevel > maxLevelAllowed) {
              let target = -1;
              for (let j = i - 1; j >= 0; j--) {
                const { minLvl: minJ, maxLvl: maxJ } = getLevelBounds(finalUsers[j]);
                const newLevelForJ = Math.ceil(((i + 1) * 10) / N);
                if (minJ <= newLevelForJ && maxJ >= newLevelForJ) {
                  target = j;
                  break;
                }
              }
              if (target !== -1) {
                const [shiftedUser] = finalUsers.splice(target, 1);
                finalUsers.splice(i, 0, shiftedUser);
                hasMoved = true;
                break;
              }
            }
          }
        }
      }
    } else if (actualPoolsCount >= 8) {
      let hasMoved = true;
      let iterations = 0;
      const MAX_ITERATIONS = 100;

      const getPoolBounds = (targetUser: ClassicSimPlayer) => {
        const lp = targetUser.lastPoolLevel ?? undefined;
        const hasHistory = lp !== undefined;
        const isInj = Boolean(userToReg.get(targetUser.id)?.isReturningFromInjury);
        const injOff = isInj ? 1 : 0;
        const baseMin = hasHistory ? Math.max(1, lp - 3) : 1;
        const maxPool = hasHistory ? Math.min(actualPoolsCount, lp + 3 + injOff) : actualPoolsCount;
        let minPool = baseMin + injOff;
        if (isInj) {
          const natPool = naturalPoolMap.get(targetUser.id) || 1;
          minPool = Math.max(minPool, natPool + injOff);
        }
        minPool = Math.min(minPool, maxPool);
        return { minPool, maxPool, hasHistory };
      };

      while (hasMoved && iterations < MAX_ITERATIONS) {
        hasMoved = false;
        iterations++;

        for (let i = 0; i < N; i++) {
          const u = finalUsers[i];
          const currentPool = Math.floor(i / 4) + 1;
          const { minPool: minPoolAllowed, maxPool: maxPoolAllowed, hasHistory } = getPoolBounds(u);

          if (hasHistory) {
            if (currentPool < minPoolAllowed) {
              let target = -1;
              for (let j = i + 1; j < N; j++) {
                const { minPool: minJ, maxPool: maxJ } = getPoolBounds(finalUsers[j]);
                const newPoolForJ = Math.floor(i / 4) + 1;
                if (minJ <= newPoolForJ && maxJ >= newPoolForJ) {
                  target = j;
                  break;
                }
              }
              if (target !== -1) {
                const [shiftedUser] = finalUsers.splice(target, 1);
                finalUsers.splice(i, 0, shiftedUser);
                hasMoved = true;
                i--;
              }
            } else if (currentPool > maxPoolAllowed) {
              let target = -1;
              for (let j = i - 1; j >= 0; j--) {
                const { minPool: minJ, maxPool: maxJ } = getPoolBounds(finalUsers[j]);
                const newPoolForJ = Math.floor(i / 4) + 1;
                if (minJ <= newPoolForJ && maxJ >= newPoolForJ) {
                  target = j;
                  break;
                }
              }
              if (target !== -1) {
                const [shiftedUser] = finalUsers.splice(target, 1);
                finalUsers.splice(i, 0, shiftedUser);
                hasMoved = true;
                break;
              }
            }
          }
        }
      }
    }

    const pools: ClassicSimPool[] = [];
    const allMatches: ClassicSimMatch[] = [];

    for (let level = 1; level <= actualPoolsCount; level++) {
      const poolUsers = finalUsers.slice((level - 1) * 4, level * 4);
      poolUsers.sort((a, b) => b.averagePoints - a.averagePoints);

      const matches: ClassicSimMatch[] = [
        {
          id: `p${level}-m1`,
          order: 1,
          courtNumber: level,
          team1Label: "#1 & #4",
          team2Label: "#2 & #3",
          team1Players: [poolUsers[0], poolUsers[3]],
          team2Players: [poolUsers[1], poolUsers[2]]
        },
        {
          id: `p${level}-m2`,
          order: 2,
          courtNumber: level,
          team1Label: "#1 & #3",
          team2Label: "#2 & #4",
          team1Players: [poolUsers[0], poolUsers[2]],
          team2Players: [poolUsers[1], poolUsers[3]]
        },
        {
          id: `p${level}-m3`,
          order: 3,
          courtNumber: level,
          team1Label: "#1 & #2",
          team2Label: "#3 & #4",
          team1Players: [poolUsers[0], poolUsers[1]],
          team2Players: [poolUsers[2], poolUsers[3]]
        }
      ];

      pools.push({ level, players: poolUsers, matches });
      allMatches.push(...matches);
    }

    const returningInjuryIds = new Set(
      registrations.filter(r => r.isReturningFromInjury).map(r => r.userId)
    );

    return {
      regsWithPriority,
      unselectedRegs,
      actualPoolsCount,
      pools,
      allMatches,
      returningInjuryIds
    };
  }, [registrations, courtsCount, playerMap]);

  function handleRandomScores() {
    const sample: [number, number][] = [
      [6, 3],
      [6, 4],
      [5, 5],
      [4, 6],
      [2, 6],
      [6, 2],
      [5, 4],
      [4, 4],
      [3, 6]
    ];
    const next: Record<string, { t1: string; t2: string }> = {};
    classicData.allMatches.forEach((m, idx) => {
      const pick = sample[(idx * 7 + m.courtNumber * 3) % sample.length];
      next[m.id] = { t1: String(pick[0]), t2: String(pick[1]) };
    });
    setScores(next);
  }

  const totalPlaces = courtsCount * 4;
  const registeredCount = classicData.regsWithPriority.length;
  const placesLeft = Math.max(0, totalPlaces - registeredCount);
  const waitlistCount = Math.max(0, registeredCount - totalPlaces);

  const availableUsers = useMemo(() => {
    const regIds = new Set(registrations.map(r => r.userId));
    return players
      .filter(p => !regIds.has(p.id))
      .sort((a, b) =>
        (a.nickname || a.name).toLowerCase().localeCompare((b.nickname || b.name).toLowerCase())
      );
  }, [players, registrations]);

  const poulesCount = Math.floor(registeredCount / 4);
  const remplaCount = registeredCount % 4;
  const sessionDateObj = currentSessionObj ? new Date(currentSessionObj.date) : new Date();

  let listText = `🎾 Session du ${sessionDateObj.toLocaleDateString("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long"
  })}\n\n`;
  listText += `👥 ${registeredCount} inscrit(s)\n`;
  listText += `▶️ ${poulesCount} poule(s) + ${remplaCount} remplaçant(s)\n\n`;
  classicData.regsWithPriority.forEach((reg, idx) => {
    const p = playerMap.get(reg.userId);
    if (p) listText += `${idx + 1} - ${p.nickname || p.name}\n`;
  });

  // ============================================================================
  // VUE 2 : FEUILLE DE POULE & MATCHS (/pool/[id] en VERT CLUB)
  // ============================================================================
  if (activeView === "pool") {
    const pool =
      classicData.pools.find(p => p.level === selectedPoolLevel) || classicData.pools[0];

    if (!pool) {
      setActiveView("session");
      return null;
    }

    const allPoolMatchesFinished = pool.matches.every(m => {
      const sc = scores[m.id];
      return sc && sc.t1 !== "" && sc.t2 !== "";
    });

    return (
      <div className="space-y-6 max-w-4xl mx-auto pb-10">
        <div className="flex flex-wrap justify-between items-end mb-6 gap-4">
          <div>
            <button
              type="button"
              onClick={() => setActiveView("session")}
              className="inline-flex items-center gap-2 text-sm font-bold text-gray-500 hover:text-club-green mb-3 transition-colors cursor-pointer"
            >
              ← Retour aux détails de la session
            </button>
            <h1 className="text-3xl font-black text-club-green flex flex-wrap items-center gap-3">
              <span>🎾 Poule #{pool.level}</span>
              <span className="text-xl bg-emerald-50 text-club-green px-4 py-1.5 rounded-xl shadow-sm border border-emerald-200 flex items-center gap-2">
                <svg
                  className="w-6 h-6"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2.5"
                    d="M4 5h16M4 19h16M4 5v14M20 5v14M12 5v14M4 12h16"
                  ></path>
                </svg>
                Terrain {pool.level}
              </span>
            </h1>
            <p className="text-gray-500 mt-2 font-medium flex items-center gap-3 flex-wrap">
              <span>
                Simulation Session Classique du {sessionDateObj.toLocaleDateString("fr-FR")}
              </span>
              <span className="bg-emerald-100 text-club-green px-3 py-1 rounded-full text-sm font-bold border border-emerald-200 shadow-sm">
                🎾 3 matchs de {matchDuration} min (changement de partenaire)
              </span>
            </p>
          </div>

          {classicData.pools.length > 1 && (
            <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 p-2 rounded-2xl">
              <span className="text-xs font-bold text-club-green pl-1">Poule :</span>
              <select
                value={pool.level}
                onChange={e => setSelectedPoolLevel(parseInt(e.target.value, 10))}
                className="p-1.5 rounded-xl border border-emerald-200 bg-white text-xs font-bold text-emerald-900 focus:outline-none"
              >
                {classicData.pools.map(p => (
                  <option key={p.level} value={p.level}>
                    Poule #{p.level}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Joueurs de la Poule */}
        <div className="bg-white rounded-3xl shadow-sm border border-slate-200 p-6">
          <h2 className="text-xl font-bold text-club-green mb-4">
            👥 Joueurs — Poule #{pool.level}
          </h2>
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {pool.players.map((p, idx) => (
              <li
                key={p.id}
                className="flex justify-between items-center font-medium bg-gray-50 p-3 rounded-xl border border-gray-100 gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-6 h-6 bg-club-green text-white rounded-full flex items-center justify-center text-xs font-bold shrink-0">
                    {idx + 1}
                  </span>
                  <UserAvatar
                    avatarUrl={p.avatarUrl}
                    name={p.name}
                    nickname={p.nickname}
                    className="w-8 h-8 text-xs"
                  />
                  <div className="min-w-0 truncate">
                    <span
                      className={
                        p.id === currentUserId
                          ? "text-orange-600 font-black inline-flex items-center gap-1"
                          : "text-gray-800 font-bold inline-flex items-center gap-1"
                      }
                    >
                      {classicData.returningInjuryIds.has(p.id) && <RedMedicalCross />}
                      {shortName(p)} {p.id === currentUserId && "(Vous)"}
                    </span>
                  </div>
                </div>
                <span className="text-emerald-700 text-sm font-bold bg-emerald-50 border border-emerald-100 px-2.5 py-1 rounded-lg shrink-0">
                  {p.averagePoints.toFixed(2).replace(".", ",")} pts
                </span>
              </li>
            ))}
          </ul>
        </div>

        {/* Chronomètre officiel */}
        <MatchTimer initialMinutes={matchDuration} />

        {/* Feuille de Matchs */}
        <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-6 md:p-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 border-b pb-4">
            <h2 className="text-2xl font-bold text-gray-800">
              ⚔️ Matchs ({matchDuration} minutes ou 1 set)
            </h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleRandomScores}
                className="text-xs font-bold bg-emerald-50 hover:bg-emerald-100 text-club-green border border-emerald-200 px-3 py-2 rounded-xl transition-colors cursor-pointer"
              >
                🎲 Remplir scores test
              </button>
            </div>
          </div>

          <div className="space-y-8">
            {pool.matches.map(m => {
              const sc = scores[m.id] || { t1: "", t2: "" };
              const isDone = sc.t1 !== "" && sc.t2 !== "";
              return (
                <div
                  key={m.id}
                  className="border-2 border-gray-100 rounded-2xl overflow-hidden hover:border-orange-200 transition-colors"
                >
                  <div className="bg-gradient-to-r from-club-green to-emerald-800 px-5 py-3 font-bold text-white flex justify-between items-center">
                    <span>
                      Match {m.order} ({m.team1Label} vs {m.team2Label})
                    </span>
                    {isDone ? (
                      <span className="text-orange-300 text-sm">Terminé</span>
                    ) : (
                      <span className="text-emerald-200 text-sm">En attente</span>
                    )}
                  </div>
                  <div className="flex flex-col md:flex-row p-6 gap-6 items-center justify-between bg-white">
                    <div className="flex-1 text-center md:text-right">
                      <div className="font-black text-xl text-orange-900 bg-orange-50 px-4 py-2 rounded-xl inline-block border border-orange-200 shadow-sm">
                        {shortName(m.team1Players[0])}{" "}
                        <span className="text-gray-400">&</span>{" "}
                        {shortName(m.team1Players[1])}
                      </div>
                      <div className="text-xs font-bold text-orange-600 mt-1">
                        {m.team1Label}
                      </div>
                    </div>

                    <div className="flex items-center gap-4 bg-gray-50 p-4 rounded-2xl border border-gray-200">
                      <input
                        type="number"
                        min="0"
                        max="20"
                        placeholder="Jeux"
                        value={sc.t1}
                        onChange={e =>
                          setScores(prev => ({
                            ...prev,
                            [m.id]: { ...sc, t1: e.target.value }
                          }))
                        }
                        className="w-20 h-14 border-2 border-orange-300 rounded-xl text-center font-black text-2xl text-orange-600 focus:outline-none focus:ring-4 focus:ring-orange-200 bg-white"
                      />
                      <span className="font-black text-gray-400 text-2xl">-</span>
                      <input
                        type="number"
                        min="0"
                        max="20"
                        placeholder="Jeux"
                        value={sc.t2}
                        onChange={e =>
                          setScores(prev => ({
                            ...prev,
                            [m.id]: { ...sc, t2: e.target.value }
                          }))
                        }
                        className="w-20 h-14 border-2 border-green-300 rounded-xl text-center font-black text-2xl text-green-600 focus:outline-none focus:ring-4 focus:ring-green-200 bg-white"
                      />
                    </div>

                    <div className="flex-1 text-center md:text-left">
                      <div className="font-black text-xl text-green-900 bg-green-50 px-4 py-2 rounded-xl inline-block border border-green-100 shadow-sm">
                        {shortName(m.team2Players[0])}{" "}
                        <span className="text-gray-400">&</span>{" "}
                        {shortName(m.team2Players[1])}
                      </div>
                      <div className="text-xs font-bold text-green-700 mt-1">
                        {m.team2Label}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}

            <div className="text-center pt-8 border-t border-gray-200 flex flex-col sm:flex-row items-center justify-center gap-4">
              <button
                type="button"
                onClick={() => setActiveView("session")}
                className="bg-orange-500 hover:bg-orange-600 text-white font-black py-4 px-8 rounded-2xl shadow-lg transition-transform transform hover:scale-[1.02] text-base w-full sm:w-auto cursor-pointer"
              >
                💾 Revenir aux poules
              </button>
              {allPoolMatchesFinished && (
                <button
                  type="button"
                  onClick={() => setActiveView("results")}
                  className="bg-club-green hover:bg-emerald-700 text-white font-black py-4 px-8 rounded-2xl shadow-lg transition-transform transform hover:scale-[1.02] text-base w-full sm:w-auto cursor-pointer"
                >
                  ✅ Voir les résultats définitifs 👉
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ============================================================================
  // VUE 3 : RÉSULTATS DE LA SESSION (/session/[id]/results en VERT CLUB)
  // ============================================================================
  if (activeView === "results") {
    return (
      <div className="max-w-5xl mx-auto space-y-6 pb-20">
        <div className="flex flex-col md:flex-row justify-between md:items-end gap-4 mb-6">
          <div>
            <button
              type="button"
              onClick={() => setActiveView("session")}
              className="inline-flex items-center gap-2 text-sm font-bold text-gray-500 hover:text-club-green mb-3 transition-colors cursor-pointer"
            >
              ← Retour aux détails de la session
            </button>
            <h1 className="text-3xl font-black text-club-green flex items-center gap-3">
              <span className="text-4xl">🎾</span> Résultats de la Session (Simulation)
            </h1>
            <p className="text-gray-500 mt-2 font-medium capitalize">
              {sessionDateObj.toLocaleDateString("fr-FR", {
                weekday: "long",
                day: "numeric",
                month: "long",
                year: "numeric"
              })}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleRandomScores}
              className="bg-club-green hover:bg-emerald-700 text-white font-bold py-2 px-4 rounded-xl shadow-sm text-xs cursor-pointer"
            >
              🎲 Générer d&apos;autres scores test
            </button>
          </div>
        </div>

        <div className="space-y-8">
          {classicData.pools.map(pool => {
            const standings = pool.players.map(pl => {
              let sessionPoints = 0;
              let wins = 0;
              let draws = 0;
              let losses = 0;
              let gamesWon = 0;
              let validMatches = 0;

              for (const match of pool.matches) {
                const isTeam1 =
                  match.team1Players[0].id === pl.id ||
                  match.team1Players[1].id === pl.id;
                const isTeam2 =
                  match.team2Players[0].id === pl.id ||
                  match.team2Players[1].id === pl.id;
                if (!isTeam1 && !isTeam2) continue;

                const sc = scores[match.id];
                if (!sc || sc.t1 === "" || sc.t2 === "") continue;
                const g1 = parseInt(sc.t1, 10);
                const g2 = parseInt(sc.t2, 10);
                if (isNaN(g1) || isNaN(g2)) continue;
                if (g1 === 0 && g2 === 0) continue; // Match annulé (forfait/blessure)

                const myGames = isTeam1 ? g1 : g2;
                const theirGames = isTeam1 ? g2 : g1;

                validMatches++;
                sessionPoints += myGames;
                gamesWon += myGames;

                if (myGames > theirGames) {
                  sessionPoints += 30;
                  wins++;
                } else if (myGames === theirGames) {
                  sessionPoints += 20;
                  draws++;
                } else {
                  sessionPoints += 10;
                  losses++;
                }
              }

              const sessionAvg = validMatches > 0 ? sessionPoints / validMatches : 0;
              return {
                player: pl,
                wins,
                draws,
                losses,
                gamesWon,
                validMatches,
                sessionPoints,
                sessionAvg
              };
            });

            standings.sort((a, b) => b.sessionAvg - a.sessionAvg || b.sessionPoints - a.sessionPoints);

            const topPlayer = standings.find(
              s => s.validMatches === 3 && (s.wins === 3 || (s.wins === 2 && s.draws === 1))
            );
            const flopPlayer = [...standings].reverse().find(s => s.validMatches === 3 && s.losses === 3);

            return (
              <div
                key={pool.level}
                id={`capture-classic-results-pool-${pool.level}`}
                className="bg-white rounded-3xl shadow-sm border border-gray-200 overflow-hidden mb-8"
              >
                <div className="bg-club-green px-6 py-4 flex flex-col sm:flex-row justify-between sm:items-center gap-4 text-white">
                  <div className="flex items-center gap-4">
                    <h2 className="font-black text-xl">Poule #{pool.level}</h2>
                    <span className="bg-emerald-900/70 px-4 py-1 rounded-full text-sm font-bold border border-emerald-700 flex items-center gap-1">
                      <svg
                        className="w-4 h-4"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth="2.5"
                          d="M4 5h16M4 19h16M4 5v14M20 5v14M12 5v14M4 12h16"
                        ></path>
                      </svg>
                      Terrain {pool.level}
                    </span>
                  </div>
                </div>

                <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-8">
                  {/* Standings Table */}
                  <div>
                    <h3 className="font-bold text-gray-800 mb-4 flex items-center gap-2">
                      📊 Classement de la Poule
                    </h3>
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm text-left">
                        <thead className="bg-gray-50 text-gray-500 font-bold uppercase text-xs rounded-lg">
                          <tr>
                            <th className="px-4 py-3 rounded-l-xl">Joueur</th>
                            <th className="px-3 py-3 text-center">V</th>
                            <th className="px-3 py-3 text-center">N</th>
                            <th className="px-3 py-3 text-center">D</th>
                            <th className="px-3 py-3 text-center">Jeux</th>
                            <th className="px-3 py-3 text-center">Points</th>
                            <th className="px-4 py-3 text-right rounded-r-xl">Moy.</th>
                          </tr>
                        </thead>
                        <tbody>
                          {standings.map((s, idx) => (
                            <tr
                              key={s.player.id}
                              className="border-b border-gray-50 last:border-0 hover:bg-emerald-50/30 transition-colors"
                            >
                              <td className="px-4 py-3 font-bold text-gray-900 flex items-center gap-2">
                                <span
                                  className={`w-6 h-6 rounded-full flex items-center justify-center text-xs ${
                                    idx === 0
                                      ? "bg-emerald-100 text-club-green"
                                      : "bg-gray-100 text-gray-500"
                                  }`}
                                >
                                  {idx + 1}
                                </span>
                                <span className="flex items-center gap-1">
                                  {(s.player.stars || 0) > 0 && (
                                    <span className="text-yellow-400">
                                      {"⭐".repeat(s.player.stars)}
                                    </span>
                                  )}
                                  {shortName(s.player)}
                                </span>
                              </td>
                              <td className="px-3 py-3 text-center font-bold text-green-600">
                                {s.wins}
                              </td>
                              <td className="px-3 py-3 text-center font-bold text-yellow-600">
                                {s.draws}
                              </td>
                              <td className="px-3 py-3 text-center font-bold text-red-500">
                                {s.losses}
                              </td>
                              <td className="px-3 py-3 text-center text-gray-500 font-medium">
                                {s.gamesWon}
                              </td>
                              <td className="px-3 py-3 text-center font-bold text-slate-800">
                                +{s.sessionPoints}
                              </td>
                              <td className="px-4 py-3 text-right font-black text-club-green bg-emerald-50/30 rounded-r-xl">
                                {s.validMatches > 0 ? (
                                  <span>
                                    {s.sessionAvg.toFixed(2).replace(".", ",")}
                                    {s.validMatches < 3 && (
                                      <span className="text-[10px] font-bold text-gray-400 ml-1">
                                        ({s.validMatches}m)
                                      </span>
                                    )}
                                  </span>
                                ) : (
                                  "-"
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Matches List */}
                  <div>
                    <h3 className="font-bold text-gray-800 mb-4 flex items-center gap-2">
                      ⚔️ Scores finaux
                    </h3>
                    <div className="space-y-3">
                      {pool.matches.map(m => {
                        const sc = scores[m.id] || { t1: "0", t2: "0" };
                        const g1 = parseInt(sc.t1, 10) || 0;
                        const g2 = parseInt(sc.t2, 10) || 0;
                        return (
                          <div
                            key={m.id}
                            className="bg-gray-50 p-3 rounded-xl border border-gray-100 flex items-center justify-between text-sm"
                          >
                            <div className="flex-1 text-right font-medium text-gray-700">
                              <span className="text-[10px] text-emerald-700 font-bold block">
                                Match {m.order} ({m.team1Label})
                              </span>
                              {shortName(m.team1Players[0])} / {shortName(m.team1Players[1])}
                            </div>
                            <div className="px-4 font-black flex items-center gap-2 shrink-0">
                              <span
                                className={
                                  g1 > g2
                                    ? "text-green-500"
                                    : g1 < g2
                                    ? "text-red-500"
                                    : "text-orange-500"
                                }
                              >
                                {g1}
                              </span>
                              <span className="text-gray-300">-</span>
                              <span
                                className={
                                  g2 > g1
                                    ? "text-green-500"
                                    : g2 < g1
                                    ? "text-red-500"
                                    : "text-orange-500"
                                }
                              >
                                {g2}
                              </span>
                            </div>
                            <div className="flex-1 text-left font-medium text-gray-700">
                              <span className="text-[10px] text-orange-600 font-bold block">
                                {m.team2Label}
                              </span>
                              {shortName(m.team2Players[0])} / {shortName(m.team2Players[1])}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Top / Flop */}
                {(topPlayer || flopPlayer) && (
                  <div className="bg-emerald-50/50 px-6 py-4 border-t border-gray-100 flex flex-col sm:flex-row justify-between sm:items-center gap-4">
                    {topPlayer ? (
                      <div className="flex items-center gap-3 bg-white p-3 rounded-2xl shadow-sm border border-emerald-100 flex-1">
                        <span className="text-3xl">🏆</span>
                        <div>
                          <span className="font-bold text-gray-400 uppercase text-xs tracking-wider">
                            TOP
                          </span>
                          <br />
                          <span className="font-black text-gray-800 text-lg">
                            {shortName(topPlayer.player)}
                          </span>
                          <span className="text-green-600 font-bold ml-2">
                            (Moy: {topPlayer.sessionAvg.toFixed(2).replace(".", ",")})
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div className="flex-1"></div>
                    )}

                    {flopPlayer ? (
                      <div className="flex items-center gap-3 bg-white p-3 rounded-2xl shadow-sm border border-emerald-100 flex-1 justify-end text-right">
                        <div>
                          <span className="font-bold text-gray-400 uppercase text-xs tracking-wider">
                            FLOP
                          </span>
                          <br />
                          <span className="font-black text-gray-800 text-lg">
                            {shortName(flopPlayer.player)}
                          </span>
                          <span className="text-red-500 font-bold ml-2">
                            (Moy: {flopPlayer.sessionAvg.toFixed(2).replace(".", ",")})
                          </span>
                        </div>
                        <span className="text-3xl">💩</span>
                      </div>
                    ) : (
                      <div className="flex-1"></div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // ============================================================================
  // VUE 1 : DÉTAILS SESSION CLASSIQUE (Identique à /session/[id] en VERT CLUB)
  // ============================================================================
  let whatsappPoolsText = `🎾 *Les Poules de la Session sont prêtes !*\n`;
  for (const p of classicData.pools) {
    whatsappPoolsText += `\n🟢 *Poule #${p.level} (Terrain ${p.level})* :\n`;
    p.players.forEach((pl, idx) => {
      whatsappPoolsText += `  ${idx + 1}. ${shortName(pl)}\n`;
    });
  }
  if (classicData.unselectedRegs.length > 0) {
    whatsappPoolsText +=
      "\n❌ Ne peuvent pas jouer cette session : " +
      classicData.unselectedRegs
        .map(r => {
          const p = playerMap.get(r.userId);
          return p ? p.nickname || p.name : "";
        })
        .filter(Boolean)
        .join(", ");
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-20">
      {/* En-tête Atlantic Court Pro */}
      <BackButton fallback="/admin" />
      <section className="hero-court-banner rounded-3xl p-6 text-white shadow-lg space-y-4">
        <div className="relative z-10 flex flex-col md:flex-row justify-between md:items-end gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 bg-[#E5A410] text-[#091628] px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider mb-2">
              Mode Simulation · Aucune modification en base
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-wide text-white leading-none">
              Simulateur — Session Classique
            </h1>
            <p className="text-[#C3E1F7] mt-2 font-semibold text-sm capitalize">
              {sessionDateObj.toLocaleDateString("fr-FR", {
                weekday: "long",
                day: "numeric",
                month: "long",
                year: "numeric"
              })}
            </p>
          </div>
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-2 bg-white border border-slate-200 p-3 rounded-2xl shadow-xs">
          <select
            value={selectedSessionId}
            onChange={e => handleLoadSession(e.target.value)}
            className="p-1.5 rounded-xl border border-emerald-200 bg-white text-xs font-bold text-emerald-900 focus:outline-none"
            title="Charger une session existante"
          >
            {sessions.map(s => (
              <option key={s.id} value={s.id}>
                Session du {new Date(s.date).toLocaleDateString("fr-FR")} ({s.registrations.length}{" "}
                inscrits)
              </option>
            ))}
          </select>
          <select
            value={courtsCount}
            onChange={e => setCourtsCount(parseInt(e.target.value, 10))}
            className="p-1.5 rounded-xl border border-emerald-200 bg-white text-xs font-bold text-emerald-900 focus:outline-none"
            title="Nombre de terrains"
          >
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(n => (
              <option key={n} value={n}>
                {n} {n > 1 ? "terrains" : "terrain"} ({n * 4} pl.)
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => handleQuickFill(courtsCount * 4 + 2, courtsCount)}
            className="bg-white hover:bg-emerald-100 text-club-green border border-emerald-200 font-bold text-xs px-2.5 py-1.5 rounded-xl transition-colors cursor-pointer"
            title="Simuler une liste complète d'inscrits"
          >
            ⚡ Simuler inscrits
          </button>
          <button
            type="button"
            onClick={() => {
              handleRandomScores();
              setActiveView("results");
            }}
            className="bg-club-green hover:bg-emerald-800 text-white font-bold text-xs px-2.5 py-1.5 rounded-xl transition-colors cursor-pointer"
          >
            🎲 Tester Résultats
          </button>
        </div>

      {/* Les 4 compteurs identiques à Détails Session */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-emerald-50 p-4 rounded-2xl border border-emerald-200 flex flex-col items-center text-center">
          <span className="text-sm font-bold text-club-green mb-1">Terrains Ouverts</span>
          <span className="text-3xl font-black text-emerald-900">{courtsCount}</span>
        </div>
        <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 flex flex-col items-center text-center">
          <span className="text-sm font-bold text-slate-600 mb-1">Places Totales</span>
          <span className="text-3xl font-black text-slate-900">{totalPlaces}</span>
        </div>
        <div className="bg-orange-50 p-4 rounded-2xl border border-orange-100 flex flex-col items-center text-center">
          <span className="text-sm font-bold text-orange-600 mb-1">Inscrits</span>
          <span className="text-3xl font-black text-orange-900">{registeredCount}</span>
        </div>
        {totalPlaces > 0 && (
          <div
            className={`${
              placesLeft > 0
                ? "bg-green-50 border-green-100 text-green-900"
                : "bg-red-50 border-red-100 text-red-900"
            } p-4 rounded-2xl border flex flex-col items-center text-center`}
          >
            <span
              className={`text-sm font-bold mb-1 ${
                placesLeft > 0 ? "text-green-600" : "text-red-600"
              }`}
            >
              {placesLeft > 0 ? "Places Dispos" : "Remplaçants"}
            </span>
            <span className="text-3xl font-black">
              {placesLeft > 0 ? placesLeft : waitlistCount}
            </span>
          </div>
        )}
      </div>

      {/* Section Composition des Poules (grille 2 colonnes identique à Détails Session) */}
      {classicData.pools.length > 0 && (
        <div className="mt-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-6 gap-4">
            <h2 className="text-2xl font-black text-club-green flex items-center gap-3">
              <span className="text-3xl">🎾</span> Composition des Poules ({classicData.pools.length})
            </h2>
            <div data-html2canvas-ignore>
              <WhatsAppShareButton
                elementIds={classicData.pools.map(p => `capture-classic-pool-sim-${p.level}`)}
                text={whatsappPoolsText}
                fileName="poules-session-classique.png"
              />
            </div>
          </div>

          {classicData.unselectedRegs.length > 0 && (
            <div className="mb-6 p-4 bg-orange-50 border border-orange-200 rounded-xl flex items-center gap-3 text-orange-800 shadow-sm">
              <div className="text-2xl">ℹ️</div>
              <div>
                <p className="font-bold text-sm">
                  Ne peuvent pas jouer cette session (sur liste d&apos;attente) :
                </p>
                <p className="text-sm mt-1 font-medium">
                  {classicData.unselectedRegs
                    .map(r => {
                      const p = playerMap.get(r.userId);
                      return p ? p.nickname || p.name : "";
                    })
                    .filter(Boolean)
                    .join(", ")}
                </p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {classicData.pools.map(pool => {
              const allMatchesFinished = pool.matches.every(m => {
                const sc = scores[m.id];
                return sc && sc.t1 !== "" && sc.t2 !== "";
              });

              const selectedResId = poolReservations[pool.level] || "";
              const reservationsList = currentSessionObj?.reservations || [];

              return (
                <div
                  key={pool.level}
                  id={`capture-classic-pool-sim-${pool.level}`}
                  className="bg-white rounded-2xl border border-emerald-200 shadow-sm overflow-hidden"
                >
                  {/* En-tête VERT CLUB */}
                  <div className="bg-club-green px-5 py-3 flex flex-wrap justify-between items-center text-white gap-2">
                    <div className="flex items-center gap-3">
                      <h3 className="font-bold text-lg">Poule #{pool.level}</h3>
                      <span className="text-xs font-bold bg-emerald-950/60 text-emerald-100 px-2.5 py-1 rounded-full border border-emerald-700">
                        Classique
                      </span>
                    </div>

                    <div className="flex items-center gap-2 bg-emerald-900/60 p-1.5 rounded-xl">
                      <select
                        value={selectedResId}
                        onChange={e =>
                          setPoolReservations(prev => ({
                            ...prev,
                            [pool.level]: e.target.value
                          }))
                        }
                        className="p-1.5 rounded-lg border border-emerald-700 text-xs font-bold text-white bg-emerald-950 focus:outline-none max-w-[170px]"
                      >
                        <option value="">-- Terrain {pool.level} --</option>
                        {reservationsList.map(res => (
                          <option key={res.id} value={res.id}>
                            {res.clubName} Terrain {res.name} ({res.startTime})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Liste des 4 joueurs de la poule */}
                  <div className="p-4 flex flex-col gap-3">
                    {pool.players.map((pt, idx) => {
                      const seed = idx + 1;
                      const isInjured = classicData.returningInjuryIds.has(pt.id);
                      return (
                        <div
                          key={pt.id}
                          className={`flex items-center gap-3 p-2 rounded-xl border ${
                            pt.id === currentUserId
                              ? "border-orange-400 bg-orange-50"
                              : "border-gray-100 bg-gray-50"
                          }`}
                        >
                          <div className="w-7 h-7 rounded-full bg-emerald-100 text-club-green font-bold flex items-center justify-center flex-shrink-0 text-xs">
                            {seed}
                          </div>
                          <UserAvatar
                            avatarUrl={pt.avatarUrl}
                            name={pt.name}
                            nickname={pt.nickname}
                            className="w-8 h-8 text-xs"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-baseline gap-1.5 flex-wrap">
                              <span className="font-bold text-gray-800 text-base flex items-center gap-1">
                                {isInjured && <RedMedicalCross />}
                                {(pt.stars || 0) > 0 && (
                                  <span className="text-yellow-400">
                                    {"⭐".repeat(pt.stars)}
                                  </span>
                                )}
                                {pt.nickname || pt.name}
                              </span>
                              {pt.nickname && (
                                <span className="text-xs font-medium text-gray-500">
                                  {pt.name}
                                </span>
                              )}
                              <span
                                data-html2canvas-ignore
                                className="text-xs font-bold text-indigo-600"
                                title="Niveau théorique (visible uniquement par les admins)"
                              >
                                (Niv. {pt.lastCalculatedLevel ?? "-"})
                              </span>
                            </div>
                          </div>
                          <div className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-100 px-2 py-1 rounded-lg shrink-0">
                            {(pt.averagePoints || 0).toFixed(2).replace(".", ",")} pts
                          </div>
                        </div>
                      );
                    })}

                    {allMatchesFinished ? (
                      <div className="mt-2 flex flex-col gap-2" data-html2canvas-ignore>
                        <button
                          type="button"
                          onClick={() => setActiveView("results")}
                          className="flex items-center justify-center gap-2 text-sm font-bold text-club-green bg-emerald-50 hover:bg-emerald-100 py-2.5 rounded-xl transition-colors border border-emerald-200 cursor-pointer"
                        >
                          ✅ Voir les résultats définitifs 👉
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedPoolLevel(pool.level);
                            setActiveView("pool");
                          }}
                          className="text-center text-xs font-bold text-emerald-700 hover:text-club-green bg-white py-1.5 rounded-xl transition-colors border border-emerald-100 shadow-sm cursor-pointer"
                        >
                          ✏️ Modifier les scores
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        data-html2canvas-ignore
                        onClick={() => {
                          setSelectedPoolLevel(pool.level);
                          setActiveView("pool");
                        }}
                        className="mt-2 text-center text-sm font-bold text-club-green hover:text-emerald-900 bg-emerald-50 hover:bg-emerald-100 py-2.5 rounded-xl transition-colors border border-emerald-200 cursor-pointer"
                      >
                        Voir la poule et les matchs 👉
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Bloc Gestion des inscriptions */}
      <div className="bg-emerald-50/60 p-5 rounded-2xl border border-emerald-100 mt-6 relative overflow-hidden">
        <div className="absolute right-0 top-0 opacity-10 text-8xl">👑</div>
        <h3 className="font-bold text-emerald-950 mb-3 relative z-10">
          Gestion des inscriptions (simulation)
        </h3>
        <form
          onSubmit={handleManualRegister}
          className="flex flex-col gap-2 relative z-10 w-full md:w-2/3"
        >
          <div className="flex items-center gap-2 bg-emerald-100 p-2 rounded-xl border border-emerald-200 w-fit">
            <input
              type="checkbox"
              id="classicSimBoardInjury"
              checked={newRegInjury}
              onChange={e => setNewRegInjury(e.target.checked)}
              className="w-4 h-4 text-club-green rounded focus:ring-emerald-500 cursor-pointer"
            />
            <label
              htmlFor="classicSimBoardInjury"
              className="text-emerald-950 text-sm font-bold cursor-pointer inline-flex items-center gap-1.5"
            >
              <RedMedicalCross size="xs" />
              Retour blessure
            </label>
          </div>
          <div className="flex gap-3 w-full">
            <select
              value={newRegUserId}
              onChange={e => setNewRegUserId(e.target.value)}
              required
              className="flex-1 p-2.5 rounded-xl border border-emerald-200 bg-white text-sm focus:outline-none"
            >
              <option value="">-- Sélectionner un joueur --</option>
              {availableUsers.map(u => (
                <option key={u.id} value={u.id}>
                  {u.nickname ? `${u.nickname} (${u.name})` : u.name} — {(u.averagePoints || 0).toFixed(2).replace(".", ",")} pts
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="bg-club-green hover:bg-emerald-800 text-white font-bold py-2.5 px-6 rounded-xl text-sm transition-colors whitespace-nowrap cursor-pointer"
            >
              Inscrire
            </button>
          </div>
        </form>
      </div>

      {/* Bloc Liste des Inscrits */}
      <div
        id="capture-classic-players-list"
        className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-sm mt-6"
      >
        <div className="bg-gray-50 px-6 py-4 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-bold text-gray-800 text-lg flex items-center justify-between">
              <span>Liste des Inscrits ({registeredCount})</span>
            </h2>
            <p className="text-xs text-gray-500 mt-1">
              L&apos;ordre prioritaire est recalculé en temps réel (cliquez sur la croix rouge pour simuler un retour de blessure)
            </p>
          </div>
          <div data-html2canvas-ignore>
            <WhatsAppShareTextButton
              textToShare={listText}
              label="Partager sur le Groupe APT"
            />
          </div>
        </div>

        <div className="divide-y divide-gray-100">
          {classicData.regsWithPriority.map((reg, idx) => {
            const p = playerMap.get(reg.userId);
            if (!p) return null;
            const isCurrentUser = reg.userId === currentUserId;
            let priorityStyles = "";
            let priorityBadge = null;

            if (reg.priorityType === 1) {
              priorityStyles = isCurrentUser
                ? "bg-orange-50/50 border-l-4 border-green-500"
                : "bg-green-50/40 border-l-4 border-green-500";
              priorityBadge = (
                <span className="text-[10px] uppercase font-bold bg-green-100 text-green-800 px-2 py-0.5 rounded-md border border-green-200">
                  Session Précédente
                </span>
              );
            } else if (reg.priorityType === 2) {
              priorityStyles = isCurrentUser
                ? "bg-orange-50/50 border-l-4 border-blue-500"
                : "bg-slate-50/40 border-l-4 border-blue-500";
              priorityBadge = (
                <span className="text-[10px] uppercase font-bold bg-slate-100 text-blue-800 px-2 py-0.5 rounded-md border border-slate-200">
                  Inscrit
                </span>
              );
            } else {
              priorityStyles = isCurrentUser
                ? "bg-orange-50/50 border-l-4 border-purple-500"
                : "bg-purple-50/40 border-l-4 border-purple-500";
              priorityBadge = (
                <span className="text-[10px] uppercase font-bold bg-purple-100 text-purple-800 px-2 py-0.5 rounded-md border border-purple-200">
                  Nouveau
                </span>
              );
            }

            return (
              <div
                key={reg.userId}
                className={`flex items-center gap-3 sm:gap-4 p-4 ${priorityStyles}`}
              >
                <div className="flex-shrink-0 w-7 text-center font-black text-gray-400">
                  {idx + 1}
                </div>
                <UserAvatar
                  avatarUrl={p.avatarUrl}
                  name={p.name}
                  nickname={p.nickname}
                  className="w-10 h-10 text-base"
                />
                <div className="flex-1 min-w-0">
                  <div className="font-bold text-gray-900 flex items-center gap-2 flex-wrap">
                    <span className="text-base sm:text-lg flex items-center gap-1">
                      {reg.isReturningFromInjury && <RedMedicalCross />}
                      {(p.stars || 0) > 0 && (
                        <span className="text-yellow-400">
                          {"⭐".repeat(p.stars)}
                        </span>
                      )}
                      {p.nickname || p.name}
                    </span>
                    {p.nickname && (
                      <span className="text-sm font-medium text-gray-500">
                        {p.name}
                      </span>
                    )}
                    <span className="text-xs font-bold text-indigo-600">
                      (Niv. {p.lastCalculatedLevel ?? "-"})
                    </span>
                    {priorityBadge}
                    {isCurrentUser && (
                      <span className="text-[10px] uppercase font-bold bg-orange-200 text-orange-800 px-2 py-0.5 rounded-full">
                        Vous
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-gray-500 mt-1 flex gap-2 items-center flex-wrap">
                    <span>
                      {(p.averagePoints || 0).toFixed(2).replace(".", ",")} pts
                    </span>
                    <span>•</span>
                    <span>
                      Inscrit le{" "}
                      {new Date(reg.createdAt)
                        .toLocaleDateString("fr-FR", {
                          day: "numeric",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                          timeZone: "Europe/Paris"
                        })
                        .replace(":", "h")}
                    </span>
                    {reg.isReturningFromInjury && (
                      <span className="text-red-600 font-bold inline-flex items-center gap-1 bg-red-50 px-1.5 py-0.5 rounded border border-red-200">
                        <RedMedicalCross size="xs" />
                        Blessure
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleToggleInjury(reg.userId)}
                    className={`p-2 rounded-lg border transition-colors flex items-center justify-center shadow-sm cursor-pointer ${
                      reg.isReturningFromInjury
                        ? "bg-red-100 border-red-300 text-red-700 hover:bg-red-200"
                        : "bg-white border-gray-200 text-gray-400 hover:text-red-600 hover:border-red-200"
                    }`}
                    title={
                      reg.isReturningFromInjury
                        ? "Retirer le statut Retour blessure"
                        : "Simuler un Retour blessure"
                    }
                  >
                    <RedMedicalCross />
                  </button>
                  {idx > 0 &&
                    classicData.regsWithPriority[idx - 1].priorityType ===
                      reg.priorityType && (
                      <button
                        type="button"
                        onClick={() =>
                          handleSwapOrder(idx, "up", classicData.regsWithPriority)
                        }
                        className="text-club-green bg-slate-50 border border-slate-200 hover:bg-club-green hover:text-white p-2 text-sm rounded-lg transition-colors flex items-center justify-center shadow-sm cursor-pointer"
                        title="Monter ce joueur"
                      >
                        <svg
                          className="w-4 h-4"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth="2.5"
                            d="M5 15l7-7 7 7"
                          ></path>
                        </svg>
                      </button>
                    )}
                  {idx < classicData.regsWithPriority.length - 1 &&
                    classicData.regsWithPriority[idx + 1].priorityType ===
                      reg.priorityType && (
                      <button
                        type="button"
                        onClick={() =>
                          handleSwapOrder(idx, "down", classicData.regsWithPriority)
                        }
                        className="text-club-green bg-slate-50 border border-slate-200 hover:bg-club-green hover:text-white p-2 text-sm rounded-lg transition-colors flex items-center justify-center shadow-sm cursor-pointer"
                        title="Descendre ce joueur"
                      >
                        <svg
                          className="w-4 h-4"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth="2.5"
                            d="M19 9l-7 7-7-7"
                          ></path>
                        </svg>
                      </button>
                    )}
                  <button
                    type="button"
                    onClick={() => handleUnregister(reg.userId)}
                    className="text-red-500 bg-red-50 border border-red-200 hover:bg-red-600 hover:text-white p-2 ml-1 text-sm rounded-lg transition-colors flex items-center justify-center shadow-sm cursor-pointer"
                    title="Désinscrire ce joueur"
                  >
                    <svg
                      className="w-4 h-4"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2.5"
                        d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                      ></path>
                    </svg>
                  </button>
                </div>
              </div>
            );
          })}

          {registeredCount === 0 && (
            <div className="p-8 text-center text-gray-500 font-medium">
              Aucun inscrit pour le moment.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
