import { getSessionUser } from "@/lib/auth";
import { Prisma } from "@prisma/client";
import prisma from "@/lib/prisma";
import { redirect } from "next/navigation";
import { manualRegisterForSession, manualUnregisterForSession, updatePoolSettings, swapRegistrationOrder } from "./actions";
import SubmitButton from "@/components/SubmitButton";
import BackButton from "@/components/BackButton";
import WhatsAppShareButton from "@/components/WhatsAppShareButton";
import WhatsAppShareTextButton from "@/components/WhatsAppShareTextButton";
import PoolCourtSelect from "@/components/PoolCourtSelect";
import { AdminSwapProvider, AdminSwappablePlayerRow, SwappablePoolInfo } from "@/components/AdminPoolSwap";
import PaymentCheckbox from "@/components/PaymentCheckbox";
import UserAvatar from "@/components/UserAvatar";
import {
  Calendar,
  Trophy,
  LayoutGrid,
  Users,
  ArrowRight,
  Edit3,
  ChevronUp,
  ChevronDown,
  Trash2,
  Info,
  AlertTriangle,
  Star,
  Crown,
  CheckCircle2,
  Clock,
  ArrowLeftRight,
  Handshake,
  Euro,
} from "lucide-react";

export default async function SessionDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  const p = await params;
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const [session, lastSession] = await Promise.all([
    prisma.session.findUnique({
      where: { id: p.id },
      include: {
        registrations: {
          include: { user: true },
          orderBy: { createdAt: 'asc' }
        },
        pools: {
          include: {
            players: {
              include: { user: true },
              orderBy: { seed: 'asc' }
            },
            matches: true,
            courtReservation: { include: { club: true } }
          },
          orderBy: { level: 'asc' }
        },
        reservations: {
          include: { club: true },
          orderBy: { startTime: 'asc' }
        }
      }
    }),
    prisma.session.findFirst({
      where: { status: 'TERMINEE' },
      orderBy: { date: 'desc' },
      include: { pools: { include: { players: true } } }
    })
  ]);

  if (!session) return <div className="text-center p-10 font-bold text-slate-500">Session introuvable</div>;

  const isBoard = ['PRESIDENT', 'ORGA', 'TRESORIER'].includes(user.role);
  const activeRegsRaw = session.registrations.filter(r => r.status !== 'DESINSCRIT');
  const unregisteredPaid = session.registrations.filter(r => r.status === 'DESINSCRIT');

  const totalPlaces = session.courts * 4;
  const registeredCount = activeRegsRaw.length;
  const placesLeft = Math.max(0, totalPlaces - registeredCount);
  const waitlistCount = Math.max(0, registeredCount - totalPlaces);

  let availableUsers: Prisma.UserGetPayload<Record<string, never>>[] = [];
  if (isBoard) {
    const registeredIds = activeRegsRaw.map(r => r.userId);
    const usersList = await prisma.user.findMany({
      where: { id: { notIn: registeredIds } }
    });
    availableUsers = usersList.sort((a, b) =>
      (a.nickname || a.name).toLowerCase().localeCompare((b.nickname || b.name).toLowerCase())
    );
  }

  const poulesCount = Math.floor(registeredCount / 4);
  const remplaCount = registeredCount % 4;
  const lastSessionUserIds = new Set<string>();
  if (lastSession) {
    lastSession.pools.forEach(pool => pool.players.forEach(pp => lastSessionUserIds.add(pp.userId)));
  }

  type RegistrationWithPriority = typeof session.registrations[0] & { priorityType?: number };
  const registrations = activeRegsRaw as RegistrationWithPriority[];

  registrations.forEach(reg => {
    const histStats = reg.user.historicalStats ? (typeof reg.user.historicalStats === 'object' ? reg.user.historicalStats : JSON.parse(reg.user.historicalStats as string)) : {};
    const hasHistory = Object.keys(histStats).length > 0;

    if (lastSessionUserIds.has(reg.userId)) {
      reg.priorityType = 1;
    } else if ((reg.user.totalMatches && reg.user.totalMatches > 0) || hasHistory) {
      reg.priorityType = 2;
    } else {
      reg.priorityType = 3;
    }
  });

  registrations.sort((a, b) => {
    if (a.priorityType !== b.priorityType) return (a.priorityType || 3) - (b.priorityType || 3);
    return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
  });

  const returningFromInjuryIds = new Set<string>(
    registrations.filter(r => r.isReturningFromInjury).map(r => r.userId)
  );

  const RedCrossIcon = ({ className = "w-4 h-4" }: { className?: string }) => (
    <svg
      className={`${className} text-red-600 inline-block shrink-0`}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-label="Retour blessure"
    >
      <path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6V3z" />
    </svg>
  );

  let listText = `🎾 Session du ${new Date(session.date).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}\n\n`;
  listText += `👥 ${registeredCount} inscrit(s)\n`;
  listText += `▶️ ${poulesCount} poule(s) + ${remplaCount} remplaçant(s)\n\n`;
  registrations.forEach((reg, idx: number) => {
    listText += `${idx + 1} - ${reg.user.nickname || reg.user.name}\n`;
  });

  const isTournoi = Boolean(session.isTournament);
  const rawFullDate = new Date(session.date).toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Europe/Paris'
  });
  const formattedFullDate = rawFullDate.charAt(0).toUpperCase() + rawFullDate.slice(1);

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-20">
      <BackButton fallback="/" />

      {/* Hero Header */}
      <section className={`${isTournoi ? 'hero-court-banner-tournoi' : 'hero-court-banner'} rounded-3xl p-6 sm:p-7 text-white shadow-lg`}>
        <div className="relative z-10 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            {isTournoi ? (
              <span className="inline-flex items-center gap-1.5 bg-[#E5A410] text-[#091628] text-[10px] font-extrabold px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                <Trophy size={11} />
                Mode Tournoi · Paires Fixes (Poules 2 par 2)
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 bg-white/10 text-[#C3E1F7] border border-white/15 text-[10px] font-extrabold px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                Détails Session APT
              </span>
            )}
            <span className="bg-white/10 border border-white/15 text-slate-200 text-[10px] font-extrabold px-2.5 py-0.5 rounded-full uppercase tracking-wider">
              {session.status.replace(/_/g, ' ')}
            </span>
          </div>

          <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-wide text-white leading-none">
            {isTournoi ? 'Session Tournoi' : 'Détails de la Session'}
          </h1>

          <p className="inline-flex items-center gap-2 text-sm sm:text-base font-bold text-[#C3E1F7]">
            <Calendar size={16} className="text-[#F06D16]" />
            <span>{formattedFullDate}</span>
          </p>
        </div>
      </section>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
        <div className="card-club p-4 rounded-2xl flex flex-col items-center text-center">
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-1">Terrains Ouverts</span>
          <span className="font-display text-4xl font-extrabold text-[#0E223D] tabular-nums leading-none">{session.courts}</span>
        </div>
        <div className="card-club p-4 rounded-2xl flex flex-col items-center text-center">
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-1">Places Totales</span>
          <span className="font-display text-4xl font-extrabold text-[#1467A3] tabular-nums leading-none">{totalPlaces}</span>
        </div>
        <div className="bg-[#FFF1E6] border border-[#FED7BA] p-4 rounded-2xl flex flex-col items-center text-center">
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#D95B09] mb-1">Inscrits</span>
          <span className="font-display text-4xl font-extrabold text-[#D95B09] tabular-nums leading-none">{registeredCount}</span>
        </div>
        {totalPlaces > 0 && (
          <div className={`${placesLeft > 0 ? 'bg-[#E6F7F0] border-emerald-200 text-[#0E8F5B]' : 'bg-[#FEECEB] border-red-200 text-[#DC2626]'} p-4 rounded-2xl border flex flex-col items-center text-center`}>
            <span className="text-[11px] font-extrabold uppercase tracking-wider mb-1">
              {placesLeft > 0 ? 'Places Dispos' : 'Remplaçants'}
            </span>
            <span className="font-display text-4xl font-extrabold tabular-nums leading-none">
              {placesLeft > 0 ? placesLeft : waitlistCount}
            </span>
          </div>
        )}
      </div>

      {session.status === 'POULES_EN_ATTENTE' && (
        <div className="bg-[#FEECEB] border-2 border-red-300 rounded-3xl p-6 sm:p-8 text-center text-[#DC2626] space-y-2">
          <div className="w-14 h-14 rounded-2xl bg-white border border-red-200 flex items-center justify-center mx-auto mb-2">
            <AlertTriangle size={28} />
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold uppercase">Nouvelles poules en attente</h2>
          <p className="font-bold text-sm text-red-800">Un ou plusieurs joueurs se sont désinscrits à la dernière minute.</p>
          <p className="text-red-700/80 text-xs sm:text-sm max-w-lg mx-auto">
            Les anciennes poules sont obsolètes. Elles seront recalculées par l&apos;équipe d&apos;organisation au plus vite.
          </p>
        </div>
      )}

      {(session.status === 'POULES_GENEREES' || session.status === 'TERMINEE') && session.pools && session.pools.length > 0 && (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold uppercase tracking-wide flex items-center gap-2.5 text-[#0E223D]">
              <Users size={24} className={isTournoi ? 'text-[#1467A3]' : 'text-[#D95B09]'} />
              <span>{isTournoi ? 'Composition des Poules (Tournoi)' : 'Composition des Poules'}</span>
            </h2>
            {isBoard && (
              <div data-html2canvas-ignore>
                <WhatsAppShareButton
                  elementIds={session.pools.map(pool => `capture-pool-${pool.id}`)}
                  text={`🎾 Les Poules de la session ${isTournoi ? '(Mode Tournoi) ' : ''}sont prêtes !${
                    registrations.filter(r => !session.pools.some(pool => pool.players.some(pp => pp.userId === r.userId))).length > 0
                      ? "\n\n❌ Ne peuvent pas jouer cette session : " + registrations.filter(r => !session.pools.some(pool => pool.players.some(pp => pp.userId === r.userId))).map(r => r.user.nickname || r.user.name).join(", ")
                      : ""
                  }`}
                  fileName="poules.png"
                />
              </div>
            )}
          </div>

          {(() => {
            const unselected = registrations.filter(r => !session.pools.some(pool => pool.players.some(pp => pp.userId === r.userId)));
            if (unselected.length > 0) {
              return (
                <div className="p-4 bg-[#FFF1E6] border border-[#FED7BA] rounded-2xl flex items-start gap-3 text-[#9A3412]">
                  <Info size={20} className="text-[#D95B09] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-extrabold text-sm">Ne peuvent pas jouer cette session (sur liste d&apos;attente) :</p>
                    <p className="text-sm mt-1 font-medium">{unselected.map(r => r.user.nickname || r.user.name).join(', ')}</p>
                  </div>
                </div>
              );
            }
            return null;
          })()}

          {(() => {
            const canSwapPlayers = isBoard && session.status === 'POULES_GENEREES';
            const swappablePools: SwappablePoolInfo[] = session.pools.map(pool => {
              const partnerLevel = pool.level % 2 === 1 ? pool.level + 1 : pool.level - 1;
              const partnerPool = isTournoi ? session.pools.find(pl => pl.level === partnerLevel) : undefined;
              const selfHasScores = pool.matches.some(m => m.team1Games !== null || m.team2Games !== null);
              const partnerHasScores = partnerPool
                ? partnerPool.matches.some(m => m.team1Games !== null || m.team2Games !== null)
                : false;
              const hasScores = selfHasScores || partnerHasScores;

              return {
                poolId: pool.id,
                level: pool.level,
                hasScores,
                players: pool.players.map(pt => ({
                  userId: pt.userId,
                  nickname: pt.user.nickname,
                  name: pt.user.name,
                  averagePoints: pt.user.averagePoints || 0,
                  lastCalculatedLevel: pt.user.lastCalculatedLevel ?? null,
                  stars: pt.user.stars || 0,
                  seed: pt.seed,
                  poolId: pool.id,
                  poolLevel: pool.level,
                  isReturningFromInjury: returningFromInjuryIds.has(pt.userId),
                  poolHasScores: hasScores
                }))
              };
            });

            // Affiche en 1er la poule du joueur connecté (et sa poule partenaire en mode Tournoi), puis l'ordre normal
            const userPool = session.pools.find(pool => pool.players.some(pt => pt.userId === user.id));
            let displayedPools = session.pools;
            if (userPool) {
              if (isTournoi) {
                const userPartnerLevel = userPool.level % 2 === 1 ? userPool.level + 1 : userPool.level - 1;
                const userPartnerPool = session.pools.find(pl => pl.level === userPartnerLevel);
                const priorityIds = new Set<string>([userPool.id, ...(userPartnerPool ? [userPartnerPool.id] : [])]);
                displayedPools = [
                  userPool,
                  ...(userPartnerPool ? [userPartnerPool] : []),
                  ...session.pools.filter(pl => !priorityIds.has(pl.id))
                ];
              } else {
                displayedPools = [
                  userPool,
                  ...session.pools.filter(pl => pl.id !== userPool.id)
                ];
              }
            }

            return (
              <AdminSwapProvider
                sessionId={session.id}
                isTournament={isTournoi}
                canSwap={canSwapPlayers}
                pools={swappablePools}
              >
                {canSwapPlayers && (
                  <p className="text-xs font-bold text-[#1467A3] bg-[#E6F3FC] border border-[#C3E1F7] rounded-xl px-3.5 py-2 inline-flex items-center gap-2" data-html2canvas-ignore>
                    <ArrowLeftRight size={14} className="shrink-0" />
                    <span>Astuce Admin : cliquez sur un joueur dans une poule pour échanger sa place avec un autre joueur.</span>
                  </p>
                )}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {displayedPools.map(pool => {
                    const isMyPool = pool.players.some(pt => pt.userId === user.id);
                    const pairBaseLevel = pool.level % 2 === 1 ? pool.level : pool.level - 1;
                    const partnerLevel = pool.level % 2 === 1 ? pool.level + 1 : pool.level - 1;
                    const partnerPool = isTournoi ? session.pools.find(pl => pl.level === partnerLevel) : undefined;
                    const isPairedTournament = Boolean(isTournoi && partnerPool);

                    const allMatchesFinished = isPairedTournament
                      ? (pool.matches?.length === 3 && partnerPool?.matches?.length === 3 &&
                         pool.matches.every(m => m.team1Games !== null && m.team2Games !== null) &&
                         partnerPool.matches.every(m => m.team1Games !== null && m.team2Games !== null))
                      : (pool.matches && pool.matches.length === 3 && pool.matches.every(m => m.team1Games !== null && m.team2Games !== null));

                    return (
                      <div
                        key={pool.id}
                        id={`capture-pool-${pool.id}`}
                        className={`bg-white rounded-3xl border shadow-sm overflow-hidden ${
                          isMyPool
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
                        } px-5 py-3.5 flex flex-wrap justify-between items-center text-white gap-2`}>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-display font-extrabold text-xl uppercase tracking-wide">Poule #{pool.level}</h3>
                            {isMyPool && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-extrabold bg-[#F06D16] text-white px-2.5 py-0.5 rounded-full uppercase tracking-wider" data-html2canvas-ignore>
                                <Star size={10} className="fill-white" />
                                <span>Ma poule</span>
                              </span>
                            )}
                            {isPairedTournament && (
                              <span className="text-[11px] font-bold bg-white/15 text-[#C3E1F7] px-2.5 py-0.5 rounded-full border border-white/15">
                                Méga Poule {Math.ceil(pool.level / 2)} (P{pairBaseLevel} &amp; P{pairBaseLevel + 1})
                              </span>
                            )}
                            {!isBoard && (
                              pool.courtReservation ? (
                                <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-white/15 border border-white/15 flex items-center gap-1">
                                  <LayoutGrid size={12} />
                                  <span>{pool.courtReservation.club.name} · Court {pool.courtReservation.name}</span>
                                </span>
                              ) : (
                                <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-white/15 border border-white/15 flex items-center gap-1">
                                  <LayoutGrid size={12} />
                                  <span>Court {pool.courtNumber}</span>
                                </span>
                              )
                            )}
                          </div>
                          {isBoard ? (
                            <form action={updatePoolSettings.bind(null, pool.id, session.id)} className="flex items-center gap-2 p-1 rounded-xl bg-white/10 flex-wrap">
                              <PoolCourtSelect
                                currentReservationId={pool.courtReservationId}
                                reservations={session.reservations}
                              />
                            </form>
                          ) : (
                            <span className="text-xs font-extrabold text-[#FDE5A0] inline-flex items-center gap-1 tabular-nums">
                              <Clock size={13} />
                              <span>{pool.courtReservation ? pool.courtReservation.startTime : 'Horaire à définir'}</span>
                            </span>
                          )}
                        </div>

                        <div className="p-4 flex flex-col gap-2.5">
                          {pool.players.map((pt, idx) => {
                            let partnerInfo: { teamNumber: number; partnerName: string } | null = null;
                            if (isPairedTournament && partnerPool) {
                              const isOddPool = pool.level % 2 === 1;
                              const teamOffset = Math.floor((pairBaseLevel - 1) / 2) * 4;
                              const teamNum = teamOffset + (isOddPool ? idx + 1 : 4 - idx);
                              const partnerIdx = 3 - idx;
                              const partnerPlayer = partnerPool.players[partnerIdx];
                              if (partnerPlayer) {
                                partnerInfo = {
                                  teamNumber: teamNum,
                                  partnerName: partnerPlayer.user.nickname || partnerPlayer.user.name.split(' ')[0]
                                };
                              }
                            }

                            const isMe = pt.userId === user.id;

                            return (
                              <AdminSwappablePlayerRow
                                key={pt.userId}
                                userId={pt.userId}
                                className={`flex items-center gap-3 p-2.5 rounded-2xl border ${
                                  isMe
                                    ? 'border-[#FED7BA] bg-[#FFF1E6]'
                                    : isTournoi
                                      ? 'border-[#C3E1F7]/70 bg-[#E6F3FC]/35'
                                      : 'border-slate-200/80 bg-[#F8FAFC]'
                                }`}
                              >
                                <div className={`w-7 h-7 rounded-lg font-extrabold flex items-center justify-center shrink-0 text-xs tabular-nums ${
                                  isMe
                                    ? 'bg-[#D95B09] text-white'
                                    : isTournoi
                                      ? 'bg-[#1467A3] text-white'
                                      : 'bg-[#0E223D] text-white'
                                }`}>
                                  {pt.seed}
                                </div>
                                <UserAvatar
                                  avatarUrl={pt.user.avatarUrl}
                                  name={pt.user.name}
                                  nickname={pt.user.nickname}
                                  className="w-8 h-8 text-xs border border-slate-200 shrink-0"
                                  fallbackClassName="bg-[#0E223D] text-white"
                                />
                                <div className="flex-1 min-w-0 flex flex-col">
                                  <div className="flex items-baseline gap-1.5 flex-wrap">
                                    <span className={`font-extrabold text-sm sm:text-base flex items-center gap-1 ${isMe ? 'text-[#D95B09]' : 'text-[#0E223D]'}`}>
                                      {returningFromInjuryIds.has(pt.userId) && (
                                        <span title="Retour blessure" className="inline-flex items-center">
                                          <RedCrossIcon className="w-4 h-4" />
                                        </span>
                                      )}
                                      {(pt.user.stars || 0) > 0 && (
                                        <span className="inline-flex items-center gap-0.5 text-[#E5A410]">
                                          {Array.from({ length: pt.user.stars }).map((_, sIdx) => (
                                            <Star key={sIdx} size={12} className="fill-[#E5A410] text-[#E5A410]" />
                                          ))}
                                        </span>
                                      )}
                                      <span>{pt.user.nickname || pt.user.name}</span>
                                    </span>
                                    {pt.user.nickname && <span className="text-xs font-medium text-slate-500">{pt.user.name}</span>}
                                    {isBoard && (
                                      <span className="text-xs font-bold text-[#1467A3]" data-html2canvas-ignore title="Niveau théorique">
                                        (Niv. {pt.user.lastCalculatedLevel ?? '-'})
                                      </span>
                                    )}
                                  </div>
                                  {partnerInfo && (
                                    <span className="text-[11px] font-bold text-[#1467A3] mt-0.5 inline-flex items-center gap-1">
                                      <Handshake size={11} />
                                      <span>Équipe {partnerInfo.teamNumber} avec {partnerInfo.partnerName}</span>
                                    </span>
                                  )}
                                </div>
                                <div className="text-xs font-extrabold px-2.5 py-1 rounded-lg text-[#1467A3] bg-white border border-slate-200 tabular-nums shrink-0">
                                  {(pt.user.averagePoints || 0).toFixed(2).replace('.', ',')} pts
                                </div>
                              </AdminSwappablePlayerRow>
                            );
                          })}

                          {allMatchesFinished ? (
                            <div className="mt-2 flex flex-col gap-2">
                              <a
                                href={`/session/${session.id}/results`}
                                className="flex items-center justify-center gap-2 text-sm font-extrabold py-2.5 rounded-xl transition-colors border text-[#0E8F5B] bg-[#E6F7F0] hover:bg-emerald-100 border-emerald-200"
                              >
                                <CheckCircle2 size={16} />
                                <span>Voir les résultats définitifs</span>
                                <ArrowRight size={15} />
                              </a>
                              {(isBoard || pool.players[0]?.userId === user.id || (partnerPool && partnerPool.players[0]?.userId === user.id)) && (
                                <a
                                  href={`/pool/${pool.id}`}
                                  className="inline-flex items-center justify-center gap-1.5 text-xs font-bold text-[#D95B09] hover:text-[#B84A05] bg-white py-2 rounded-xl transition-colors border border-[#FED7BA] shadow-xs"
                                >
                                  <Edit3 size={13} />
                                  <span>Modifier les scores</span>
                                </a>
                              )}
                            </div>
                          ) : (
                            <a
                              href={`/pool/${pool.id}`}
                              className={`mt-2 inline-flex items-center justify-center gap-2 text-sm font-extrabold py-2.5 px-4 rounded-xl transition-colors border ${
                                isTournoi
                                  ? 'text-[#1467A3] hover:text-white bg-[#E6F3FC] hover:bg-[#1467A3] border-[#C3E1F7]'
                                  : 'text-[#D95B09] hover:text-white bg-[#FFF1E6] hover:bg-[#D95B09] border-[#FED7BA]'
                              }`}
                            >
                              <span>
                                {isPairedTournament
                                  ? `Voir la Méga Poule (P${pairBaseLevel} & P${pairBaseLevel + 1}) et les matchs`
                                  : 'Voir la poule et les matchs'}
                              </span>
                              <ArrowRight size={15} />
                            </a>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </AdminSwapProvider>
            );
          })()}
        </div>
      )}

      {/* Admin manual registration */}
      {isBoard && (
        <div className="bg-[#FFF1E6] p-5 sm:p-6 rounded-3xl border border-[#FED7BA]">
          <h3 className="font-display text-xl font-extrabold uppercase tracking-wide text-[#0E223D] mb-3 flex items-center gap-2">
            <Crown size={18} className="text-[#D95B09]" />
            <span>Gestion des inscriptions (Admin)</span>
          </h3>
          <form action={manualRegisterForSession.bind(null, session.id)} className="flex flex-col gap-3 w-full md:w-3/4">
            <label
              htmlFor="boardInjury"
              className="flex items-center gap-2.5 bg-white px-3.5 py-2 rounded-xl border border-[#FED7BA] w-fit cursor-pointer"
            >
              <input type="checkbox" id="boardInjury" name="isReturningFromInjury" value="true" className="w-4 h-4 accent-[#D95B09] rounded cursor-pointer" />
              <span className="text-[#0E223D] text-xs sm:text-sm font-bold">Retour blessure</span>
            </label>
            <div className="flex flex-col sm:flex-row gap-2.5 w-full">
              <select name="userId" required className="flex-1 p-2.5 rounded-xl border border-[#FED7BA] bg-white text-sm font-medium text-[#0E223D] focus:outline-none focus:border-[#D95B09]">
                <option value="">-- Sélectionner un joueur --</option>
                {availableUsers.map(u => (
                  <option key={u.id} value={u.id}>
                    {u.nickname ? `${u.nickname} (${u.name})` : u.name}
                  </option>
                ))}
              </select>
              <SubmitButton pendingText="Inscription..." className="bg-[#D95B09] hover:bg-[#B84A05] text-white font-extrabold py-2.5 px-6 rounded-xl text-sm transition-colors whitespace-nowrap shadow-sm cursor-pointer">
                Inscrire
              </SubmitButton>
            </div>
          </form>
        </div>
      )}

      {/* Liste des inscrits */}
      <div id="capture-players-list" className="card-club rounded-3xl overflow-hidden">
        <div className="bg-[#F8FAFC] px-5 sm:px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-[#0E223D] flex items-center gap-3 flex-wrap">
              <span>Liste des Inscrits ({registeredCount})</span>
              {isTournoi && isBoard && (() => {
                const paidActiveCount = registrations.filter(r => r.hasPaid).length;
                const paidUnregCount = unregisteredPaid.filter(r => r.hasPaid).length;
                return (
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold font-sans normal-case bg-[#E6F7F0] text-[#0E8F5B] border border-emerald-200 px-3 py-1 rounded-full tabular-nums" data-html2canvas-ignore>
                    <Euro size={13} />
                    <span>Payés : {paidActiveCount} / {registeredCount}</span>
                    {paidUnregCount > 0 && (
                      <span className="text-[#DC2626] ml-1">
                        (+ {paidUnregCount} désinscrit{paidUnregCount > 1 ? 's' : ''})
                      </span>
                    )}
                  </span>
                );
              })()}
            </h2>
            <p className="text-xs text-slate-500 font-medium mt-0.5">
              L&apos;ordre prioritaire sera appliqué lors de la fermeture des inscriptions par le Board
            </p>
          </div>
          {isBoard && (
            <div data-html2canvas-ignore>
              <WhatsAppShareTextButton
                textToShare={listText}
                label="Partager sur le Groupe APT"
              />
            </div>
          )}
        </div>

        {isTournoi && isBoard && (
          <div className="bg-[#E6F3FC] px-4 py-2.5 border-b border-[#C3E1F7] flex items-center gap-4 text-[11px] font-extrabold uppercase tracking-wider text-[#0E223D]" data-html2canvas-ignore>
            <div className="w-8 text-center shrink-0">#</div>
            <div className="flex-1">Joueur</div>
            <div className="w-20 sm:w-28 text-center shrink-0">Payé</div>
            {session.status !== 'TERMINEE' && (
              <div className="w-28 sm:w-32 text-right shrink-0">Actions</div>
            )}
          </div>
        )}

        <div className="divide-y divide-slate-100">
          {registrations.map((reg, idx: number) => {
            const isCurrentUser = reg.userId === user.id;
            let priorityStyles = '';
            let priorityBadge = null;

            if (reg.priorityType === 1) {
              priorityStyles = isCurrentUser ? 'bg-[#FFF1E6]/80 border-l-4 border-[#0E8F5B]' : 'bg-[#E6F7F0]/35 border-l-4 border-[#0E8F5B]';
              priorityBadge = <span className="text-[10px] uppercase font-extrabold bg-[#E6F7F0] text-[#0E8F5B] px-2 py-0.5 rounded-md border border-emerald-200">Session Précédente</span>;
            } else if (reg.priorityType === 2) {
              priorityStyles = isCurrentUser ? 'bg-[#FFF1E6]/80 border-l-4 border-[#1C82C9]' : 'bg-[#E6F3FC]/35 border-l-4 border-[#1C82C9]';
              priorityBadge = <span className="text-[10px] uppercase font-extrabold bg-[#E6F3FC] text-[#1467A3] px-2 py-0.5 rounded-md border border-[#C3E1F7]">Inscrit</span>;
            } else {
              priorityStyles = isCurrentUser ? 'bg-[#FFF1E6]/80 border-l-4 border-purple-500' : 'bg-purple-50/40 border-l-4 border-purple-500';
              priorityBadge = <span className="text-[10px] uppercase font-extrabold bg-purple-100 text-purple-800 px-2 py-0.5 rounded-md border border-purple-200">Nouveau</span>;
            }

            return (
              <div key={reg.id} className={`flex items-center gap-3 sm:gap-4 p-4 ${priorityStyles}`}>
                <div className="shrink-0 w-7 sm:w-8 text-center font-display text-lg font-extrabold text-slate-400 tabular-nums">
                  {idx + 1}
                </div>
                <UserAvatar
                  avatarUrl={reg.user.avatarUrl}
                  name={reg.user.name}
                  nickname={reg.user.nickname}
                  className="w-10 h-10 text-sm border border-slate-200 shrink-0"
                  fallbackClassName="bg-[#0E223D] text-white"
                />
                <div className="flex-1 min-w-0">
                  <div className="font-bold text-[#0E223D] flex items-center gap-2 flex-wrap">
                    <span className="text-base sm:text-lg font-extrabold flex items-center gap-1">
                      {reg.isReturningFromInjury && (
                        <span title="Retour blessure" className="inline-flex items-center">
                          <RedCrossIcon className="w-4 h-4" />
                        </span>
                      )}
                      {(reg.user.stars || 0) > 0 && (
                        <span className="inline-flex items-center gap-0.5 text-[#E5A410]">
                          {Array.from({ length: reg.user.stars }).map((_, sIdx) => (
                            <Star key={sIdx} size={13} className="fill-[#E5A410] text-[#E5A410]" />
                          ))}
                        </span>
                      )}
                      <span>{reg.user.nickname || reg.user.name}</span>
                    </span>
                    {reg.user.nickname && <span className="text-xs sm:text-sm font-medium text-slate-500">{reg.user.name}</span>}
                    {isBoard && (
                      <span className="text-xs font-bold text-[#1467A3]" data-html2canvas-ignore title="Niveau théorique">
                        (Niv. {reg.user.lastCalculatedLevel ?? '-'})
                      </span>
                    )}
                    {priorityBadge}
                    {isCurrentUser && <span className="text-[10px] uppercase font-extrabold bg-[#F06D16] text-white px-2 py-0.5 rounded-full">Vous</span>}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5 flex gap-2 items-center flex-wrap">
                    <span>
                      Inscrit le {new Date(reg.createdAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' }).replace(':', 'h')}
                    </span>
                    {reg.isReturningFromInjury && (
                      <span className="text-[#DC2626] font-bold inline-flex items-center gap-1 bg-[#FEECEB] px-1.5 py-0.5 rounded border border-red-200">
                        <RedCrossIcon className="w-3 h-3" /> Blessure
                      </span>
                    )}
                  </div>
                </div>
                {isTournoi && isBoard && (
                  <div className="w-20 sm:w-28 flex justify-center shrink-0" data-html2canvas-ignore>
                    <PaymentCheckbox
                      sessionId={session.id}
                      registrationId={reg.id}
                      initialHasPaid={reg.hasPaid}
                      playerName={reg.user.nickname || reg.user.name}
                    />
                  </div>
                )}
                {isBoard && session.status !== 'TERMINEE' && (
                  <div className={`flex items-center justify-end gap-1.5 ${isTournoi ? 'w-28 sm:w-32 shrink-0' : ''}`}>
                    {idx > 0 && registrations[idx - 1].priorityType === reg.priorityType && (
                      <form action={swapRegistrationOrder.bind(null, session.id)}>
                        <input type="hidden" name="userId" value={reg.userId} />
                        <input type="hidden" name="direction" value="up" />
                        <SubmitButton pendingText="..." className="text-[#0E223D] bg-white border border-slate-200 hover:bg-[#0E223D] hover:text-white p-1.5 rounded-lg transition-colors flex items-center justify-center shadow-xs cursor-pointer" title="Monter ce joueur">
                          <ChevronUp size={18} />
                        </SubmitButton>
                      </form>
                    )}
                    {idx < registrations.length - 1 && registrations[idx + 1].priorityType === reg.priorityType && (
                      <form action={swapRegistrationOrder.bind(null, session.id)}>
                        <input type="hidden" name="userId" value={reg.userId} />
                        <input type="hidden" name="direction" value="down" />
                        <SubmitButton pendingText="..." className="text-[#0E223D] bg-white border border-slate-200 hover:bg-[#0E223D] hover:text-white p-1.5 rounded-lg transition-colors flex items-center justify-center shadow-xs cursor-pointer" title="Descendre ce joueur">
                          <ChevronDown size={18} />
                        </SubmitButton>
                      </form>
                    )}
                    <form action={manualUnregisterForSession.bind(null, session.id)}>
                      <input type="hidden" name="userId" value={reg.userId} />
                      <SubmitButton pendingText="..." className="text-[#DC2626] bg-[#FEECEB] border border-red-200 hover:bg-[#DC2626] hover:text-white p-1.5 ml-1 rounded-lg transition-colors flex items-center justify-center shadow-xs cursor-pointer" title="Désinscrire ce joueur">
                        <Trash2 size={17} />
                      </SubmitButton>
                    </form>
                  </div>
                )}
              </div>
            );
          })}

          {registeredCount === 0 && (
            <div className="p-8 text-center text-slate-500 font-medium">
              Aucun inscrit pour le moment.
            </div>
          )}

          {isBoard && unregisteredPaid.length > 0 && (
            <div className="bg-[#FEECEB]/40 border-t-2 border-red-200" data-html2canvas-ignore>
              <div className="px-6 py-2.5 bg-red-100/80 text-xs font-extrabold uppercase tracking-wider text-[#DC2626] flex items-center gap-2">
                <AlertTriangle size={14} />
                <span>Désinscrits (suivi paiement / remboursement)</span>
              </div>
              <div className="divide-y divide-red-100">
                {unregisteredPaid.map(reg => (
                  <div key={reg.id} className="flex items-center gap-4 p-4 border-l-4 border-[#DC2626] bg-[#FEECEB]/30">
                    <div className="shrink-0 w-8 text-center font-extrabold text-red-400">—</div>
                    <UserAvatar
                      avatarUrl={reg.user.avatarUrl}
                      name={reg.user.name}
                      nickname={reg.user.nickname}
                      className="w-10 h-10 text-sm border border-red-100 opacity-75 shrink-0"
                      fallbackClassName="bg-white text-[#DC2626] border border-red-100"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="font-bold text-slate-700 flex items-center gap-2 flex-wrap">
                        <span className="text-base sm:text-lg line-through decoration-red-400 text-slate-500">
                          {reg.user.nickname || reg.user.name}
                        </span>
                        {reg.user.nickname && <span className="text-xs sm:text-sm font-medium text-slate-400">{reg.user.name}</span>}
                        <span className="text-[10px] uppercase font-extrabold bg-red-100 text-[#DC2626] px-2 py-0.5 rounded-md border border-red-200">
                          Désinscrit
                        </span>
                      </div>
                      <div className="text-xs text-[#DC2626]/80 mt-0.5 font-medium">
                        {reg.hasPaid ? 'A payé avant sa désinscription (à rembourser)' : 'Remboursé — vous pouvez supprimer cette ligne'}
                      </div>
                    </div>
                    <div className="w-20 sm:w-28 flex justify-center shrink-0">
                      <PaymentCheckbox
                        sessionId={session.id}
                        registrationId={reg.id}
                        initialHasPaid={reg.hasPaid}
                        playerName={reg.user.nickname || reg.user.name}
                        isUnregistered={true}
                      />
                    </div>
                    {session.status !== 'TERMINEE' && (
                      <div className={`flex items-center justify-end gap-2 ${isTournoi ? 'w-28 sm:w-32 shrink-0' : ''}`}>
                        <form action={manualUnregisterForSession.bind(null, session.id)}>
                          <input type="hidden" name="userId" value={reg.userId} />
                          <SubmitButton pendingText="..." className="text-[#DC2626] bg-white border border-red-200 hover:bg-[#DC2626] hover:text-white p-1.5 rounded-lg transition-colors flex items-center justify-center shadow-xs cursor-pointer" title="Supprimer définitivement de la liste">
                            <Trash2 size={17} />
                          </SubmitButton>
                        </form>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
