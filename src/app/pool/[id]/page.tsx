import { getSessionUser } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { redirect } from "next/navigation";

import BackButton from "@/components/BackButton";
import MatchTimer from "@/components/MatchTimer";
import PoolScoreForm from "@/components/PoolScoreForm";
import UserAvatar from "@/components/UserAvatar";
import {
  LayoutGrid,
  MapPin,
  Clock,
  Users,
  Crown,
  Swords,
  Handshake,
  Trophy,
  Calendar,
} from "lucide-react";

export default async function PoolPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const pool = await prisma.pool.findUnique({
    where: { id },
    include: {
      session: true,
      players: {
        orderBy: { seed: 'asc' },
        include: { user: true }
      },
      courtReservation: {
        include: { club: true }
      },
      matches: {
        orderBy: { order: 'asc' },
        include: {
          team1Player1: true,
          team1Player2: true,
          team2Player1: true,
          team2Player2: true
        }
      }
    }
  });

  if (!pool) return <div className="text-center py-20 text-slate-500 font-bold">Poule introuvable.</div>;

  const partnerLevel = pool.level % 2 === 1 ? pool.level + 1 : pool.level - 1;
  const partnerPool = pool.session.isTournament
    ? await prisma.pool.findFirst({
        where: { sessionId: pool.sessionId, level: partnerLevel },
        include: {
          session: true,
          players: {
            orderBy: { seed: 'asc' },
            include: { user: true }
          },
          courtReservation: {
            include: { club: true }
          },
          matches: {
            orderBy: { order: 'asc' },
            include: {
              team1Player1: true,
              team1Player2: true,
              team2Player1: true,
              team2Player2: true
            }
          }
        }
      })
    : null;

  const isPairedTournament = Boolean(pool.session.isTournament && partnerPool);
  const poolA = isPairedTournament && partnerPool ? (pool.level < partnerPool.level ? pool : partnerPool) : pool;
  const poolB = isPairedTournament && partnerPool ? (pool.level < partnerPool.level ? partnerPool : pool) : null;

  const settings = await prisma.settings.findUnique({ where: { id: 'global' } });
  const matchDuration = settings?.matchDuration || 25;

  const isSeed1 = pool.players[0]?.userId === user.id || (partnerPool ? partnerPool.players[0]?.userId === user.id : false);
  const isBoard = ['PRESIDENT', 'ORGA', 'TRESORIER'].includes(user.role);
  const canEditScores = isSeed1 || isBoard;

  const nextSession = await prisma.session.findFirst({
    where: {
      date: { gt: pool.session.date },
      status: { in: ['PREVUE', 'INSCRIPTIONS_OUVERTES'] }
    },
    orderBy: { date: 'asc' },
    select: { id: true, date: true }
  });

  // Fixed teams for paired tournament (numérotées en cumulé 1..20)
  const teamOffset = Math.floor((poolA.level - 1) / 2) * 4;
  const fixedTeams = isPairedTournament && poolB && poolA.players.length === 4 && poolB.players.length === 4
    ? [
        { num: teamOffset + 1, pA: poolA.players[0], pB: poolB.players[3] },
        { num: teamOffset + 2, pA: poolA.players[1], pB: poolB.players[2] },
        { num: teamOffset + 3, pA: poolA.players[2], pB: poolB.players[1] },
        { num: teamOffset + 4, pA: poolA.players[3], pB: poolB.players[0] },
      ]
    : [];

  const isTournoi = Boolean(pool.session.isTournament);

  return (
    <div className="space-y-6 max-w-4xl mx-auto pb-10">
      <BackButton />

      {/* Hero Header */}
      <section className={`${isTournoi ? 'hero-court-banner-tournoi' : 'hero-court-banner'} rounded-3xl p-6 sm:p-7 text-white shadow-lg`}>
        <div className="relative z-10 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {isTournoi ? (
              <span className="inline-flex items-center gap-1.5 bg-[#E5A410] text-[#091628] text-[10px] font-extrabold px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                <Trophy size={11} />
                Mode Tournoi · Méga Poule {Math.ceil(poolA.level / 2)}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 bg-white/10 text-[#C3E1F7] border border-white/15 text-[10px] font-extrabold px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                Feuille de poule
              </span>
            )}
            <span className="inline-flex items-center gap-1.5 bg-white/10 text-slate-200 border border-white/15 text-[11px] font-bold px-2.5 py-0.5 rounded-full">
              <Calendar size={12} className="text-[#F06D16]" />
              <span>Session du {new Date(pool.session.date).toLocaleDateString('fr-FR')}</span>
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-wide text-white leading-none">
              {isPairedTournament && poolB ? `Poules #${poolA.level} & #${poolB.level}` : `Poule #${pool.level}`}
            </h1>

            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 bg-white/15 border border-white/20 text-white px-3.5 py-1.5 rounded-xl text-sm font-extrabold">
                <LayoutGrid size={15} className="text-[#F06D16]" />
                {isPairedTournament && poolB
                  ? `Courts ${poolA.courtReservation ? poolA.courtReservation.name : poolA.courtNumber} & ${poolB.courtReservation ? poolB.courtReservation.name : poolB.courtNumber}`
                  : `Court n° ${pool.courtReservation ? pool.courtReservation.name : pool.courtNumber}`}
              </span>

              {pool.courtReservation ? (
                <>
                  <span className="inline-flex items-center gap-1.5 bg-white/10 border border-white/15 text-[#C3E1F7] px-3 py-1.5 rounded-xl text-xs sm:text-sm font-bold">
                    <MapPin size={14} />
                    <span>{pool.courtReservation.club.name} ({pool.courtReservation.club.city})</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 bg-[#E5A410] text-[#091628] px-3 py-1.5 rounded-xl text-xs sm:text-sm font-extrabold tabular-nums">
                    <Clock size={14} />
                    <span>{pool.courtReservation.startTime}</span>
                  </span>
                </>
              ) : pool.startTime && (
                <span className="inline-flex items-center gap-1.5 bg-[#E5A410] text-[#091628] px-3 py-1.5 rounded-xl text-xs sm:text-sm font-extrabold tabular-nums">
                  <Clock size={14} />
                  <span>{pool.startTime}</span>
                </span>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Roster Cards */}
      {isPairedTournament && poolB ? (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {[poolA, poolB].map((currentPool, pIdx) => (
              <div key={currentPool.id} className="card-club rounded-3xl p-5 sm:p-6">
                <h2 className="font-display text-xl font-extrabold uppercase tracking-wide text-[#0E223D] mb-4 flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <Users size={18} className="text-[#1467A3]" />
                    <span>Joueurs Poule #{currentPool.level}</span>
                  </span>
                  <span className="text-xs font-extrabold bg-[#E6F3FC] text-[#1467A3] px-2.5 py-1 rounded-lg border border-[#C3E1F7] font-sans normal-case">
                    Court n° {currentPool.courtReservation ? currentPool.courtReservation.name : currentPool.courtNumber}
                  </span>
                </h2>
                <ul className="space-y-2.5">
                  {currentPool.players.map((p, idx) => {
                    const teamNum = teamOffset + (pIdx === 0 ? idx + 1 : 4 - idx);
                    const isMe = p.userId === user.id;
                    return (
                      <li
                        key={p.userId}
                        className={`flex justify-between items-center p-3 rounded-2xl border ${
                          isMe ? 'bg-[#FFF1E6] border-[#FED7BA]' : 'bg-[#F8FAFC] border-slate-200/80'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className={`w-6 h-6 rounded-lg flex items-center justify-center text-xs font-extrabold shrink-0 tabular-nums ${
                            isMe ? 'bg-[#D95B09] text-white' : 'bg-[#1467A3] text-white'
                          }`}>
                            {p.seed}
                          </span>
                          <UserAvatar
                            avatarUrl={p.user.avatarUrl}
                            name={p.user.name}
                            nickname={p.user.nickname}
                            className="w-9 h-9 text-xs border border-slate-200 shrink-0"
                            fallbackClassName="bg-[#0E223D] text-white"
                          />
                          <div className="flex flex-col min-w-0">
                            <span className={`truncate text-sm font-extrabold ${isMe ? 'text-[#D95B09]' : 'text-[#0E223D]'}`}>
                              {p.user.nickname || p.user.name.split(' ')[0]} {isMe && "(Vous)"}
                            </span>
                            <span className="text-[11px] font-bold text-[#1467A3] inline-flex items-center gap-1">
                              <Handshake size={11} />
                              <span>Équipe {teamNum}</span>
                            </span>
                          </div>
                        </div>
                        <span className="text-[#1467A3] text-xs font-extrabold bg-white border border-[#C3E1F7] px-2.5 py-1 rounded-lg tabular-nums shrink-0">
                          {p.user.averagePoints.toFixed(2).replace('.', ',')} pts
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>

          {fixedTeams.length === 4 && (
            <div className="bg-[#E6F3FC] rounded-3xl border border-[#C3E1F7] p-5 sm:p-6">
              <h3 className="font-display text-lg font-extrabold text-[#0E223D] uppercase tracking-wide mb-3 flex items-center gap-2">
                <Handshake size={18} className="text-[#1467A3]" />
                <span>Les 4 Équipes Fixes (Poules #{poolA.level} & #{poolB.level})</span>
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                {fixedTeams.map(ft => (
                  <div key={ft.num} className="bg-white rounded-2xl p-3.5 border border-[#C3E1F7] shadow-xs flex flex-col justify-between gap-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-extrabold bg-[#1467A3] text-white px-2.5 py-0.5 rounded-full">
                        Équipe {ft.num}
                      </span>
                      <span className="text-[10px] font-bold text-slate-500 tabular-nums">
                        #{ft.pA.seed} P{poolA.level} + #{ft.pB.seed} P{poolB.level}
                      </span>
                    </div>
                    <div className="font-extrabold text-sm text-[#0E223D]">
                      {ft.pA.user.nickname || ft.pA.user.name.split(' ')[0]} <span className="text-[#1C82C9]">&amp;</span> {ft.pB.user.nickname || ft.pB.user.name.split(' ')[0]}
                    </div>
                  </div>
                ))}
              </div>
              {isSeed1 && (
                <div className="mt-4 p-3.5 bg-white text-[#0E223D] text-xs font-bold rounded-xl border border-[#C3E1F7] flex items-center gap-2.5">
                  <Crown size={16} className="text-[#E5A410] shrink-0" />
                  <span>Vous êtes Joueur #1 d&apos;une des deux poules de la Méga Poule. Vous pouvez saisir et valider les scores des 3 rotations (6 matchs).</span>
                </div>
              )}
            </div>
          )}
        </>
      ) : (
        <div className="card-club rounded-3xl p-5 sm:p-6">
          <h2 className="font-display text-xl font-extrabold uppercase tracking-wide text-[#0E223D] mb-4 flex items-center gap-2">
            <Users size={18} className="text-[#1467A3]" />
            <span>Joueurs de la poule</span>
          </h2>
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {pool.players.map(p => {
              const isMe = p.userId === user.id;
              return (
                <li
                  key={p.userId}
                  className={`flex justify-between items-center p-3 rounded-2xl border ${
                    isMe ? 'bg-[#FFF1E6] border-[#FED7BA]' : 'bg-[#F8FAFC] border-slate-200/80'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className={`w-6 h-6 rounded-lg flex items-center justify-center text-xs font-extrabold shrink-0 tabular-nums ${
                      isMe ? 'bg-[#D95B09] text-white' : 'bg-[#0E223D] text-white'
                    }`}>
                      {p.seed}
                    </span>
                    <UserAvatar
                      avatarUrl={p.user.avatarUrl}
                      name={p.user.name}
                      nickname={p.user.nickname}
                      className="w-9 h-9 text-xs border border-slate-200 shrink-0"
                      fallbackClassName="bg-[#0E223D] text-white"
                    />
                    <span className={`truncate text-sm font-extrabold ${isMe ? 'text-[#D95B09]' : 'text-[#0E223D]'}`}>
                      {p.user.nickname || p.user.name.split(' ')[0]} {isMe && "(Vous)"}
                    </span>
                  </div>
                  <span className="text-[#1467A3] text-xs font-extrabold bg-white border border-slate-200 px-2.5 py-1 rounded-lg tabular-nums shrink-0">
                    {p.user.averagePoints.toFixed(2).replace('.', ',')} pts
                  </span>
                </li>
              );
            })}
          </ul>
          {isSeed1 && (
            <div className="mt-4 p-4 bg-[#FFF1E6] text-[#0E223D] text-xs sm:text-sm font-bold rounded-2xl border border-[#FED7BA] flex items-start gap-3">
              <Crown size={18} className="text-[#D95B09] shrink-0 mt-0.5" />
              <span>
                Vous êtes le <strong>Joueur #1</strong> de la poule. C&apos;est à vous de saisir et valider les scores des 3 matchs en fin de session.
              </span>
            </div>
          )}
        </div>
      )}

      <MatchTimer initialMinutes={matchDuration} />

      <section className="card-club rounded-3xl p-5 sm:p-7">
        <div className="flex items-center gap-2.5 mb-6 pb-4 border-b border-slate-200">
          <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${isTournoi ? 'bg-[#E6F3FC] text-[#1467A3]' : 'bg-[#FFF1E6] text-[#D95B09]'}`}>
            <Swords size={18} />
          </div>
          <div>
            <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-[#0E223D] leading-none">
              {isPairedTournament ? 'Matchs des 3 Rotations' : 'Feuille de Matchs'}
            </h2>
            <p className="text-xs font-semibold text-slate-500 mt-0.5">
              {isPairedTournament ? `${matchDuration} minutes par rotation` : `${matchDuration} minutes ou 1 set`}
            </p>
          </div>
        </div>
        <PoolScoreForm pool={pool} partnerPool={partnerPool} nextSession={nextSession} canEditScores={canEditScores} />
      </section>
    </div>
  );
}
