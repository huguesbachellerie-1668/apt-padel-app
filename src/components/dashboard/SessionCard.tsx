import React from 'react';
import { registerForSession } from "@/app/actions";
import SubmitButton from "@/components/SubmitButton";
import UnregisterButtonWithWhatsApp from "@/components/UnregisterButtonWithWhatsApp";
import { Prisma } from '@prisma/client';

type SessionWithPools = Prisma.SessionGetPayload<{
  include: {
    pools: {
      include: {
        matches: true,
        courtReservation: { include: { club: true } }
      }
    },
    reservations: {
      include: { club: true }
    }
  }
}>;

type UserRegistration = Prisma.RegistrationGetPayload<Record<string, never>>;
type UserPoolPlayer = Prisma.PoolPlayerGetPayload<{
  include: {
    pool: {
      include: {
        courtReservation: { include: { club: true } };
        players: { include: { user: true } };
      }
    }
  }
}>;

interface SessionCardProps {
  activeSession: SessionWithPools;
  index: number;
  user: {
    id: string;
    nickname: string | null;
    name: string;
    role: string;
  };
  hasFinishedPool: boolean;
  allPoolsFinished: boolean;
  userRegistration: UserRegistration | null;
  userPoolPlayer: UserPoolPlayer | null;
  isUnregisterLocked: boolean;
}

const ArrowIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
    <path d="M5 12h14M13 5l7 7-7 7" />
  </svg>
);

export default function SessionCard({
  activeSession,
  index,
  user,
  allPoolsFinished,
  userRegistration,
  userPoolPlayer,
  isUnregisterLocked
}: SessionCardProps) {
  const sessionDateObj = new Date(activeSession.date);
  const todayObj = new Date();
  const isToday = sessionDateObj.toDateString() === todayObj.toDateString();
  const isPast = sessionDateObj < todayObj && !isToday;

  let sessionTitle = isToday ? "Session Aujourd'hui" : (index === 0 ? "Prochaine Session" : "Session Suivante");
  if (isPast) sessionTitle = "Dernière Session jouée";

  const rawDatePart = new Date(activeSession.date).toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long'
  });
  const datePart = rawDatePart.charAt(0).toUpperCase() + rawDatePart.slice(1);

  const earliestResTime = activeSession.reservations && activeSession.reservations.length > 0
    ? [...activeSession.reservations].map(r => r.startTime).filter(Boolean).sort()[0]
    : null;
  const timePart = earliestResTime
    ? earliestResTime.replace(':', 'h')
    : new Date(activeSession.date).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }).replace(':', 'h');

  const clubNamesFromRes = (activeSession.reservations || [])
    .map(r => r.club?.name)
    .filter((name): name is string => Boolean(name));
  const clubNamesFromPools = (activeSession.pools || [])
    .map(p => p.courtReservation?.club?.name)
    .filter((name): name is string => Boolean(name));
  const sessionClubNames = Array.from(new Set([...clubNamesFromRes, ...clubNamesFromPools]));

  const isTournoi = Boolean(activeSession.isTournament);
  const useHeroBanner = index === 0 || activeSession.status === 'POULES_GENEREES';

  const statusLabel =
    activeSession.status === 'POULES_GENEREES'
      ? 'Poules générées'
      : activeSession.status === 'INSCRIPTIONS_OUVERTES'
        ? 'Inscriptions ouvertes'
        : activeSession.status === 'POULES_EN_ATTENTE'
          ? 'Poules en attente'
          : 'Prévue';

  const sortedPools = [...(activeSession.pools || [])].sort((a, b) => a.level - b.level);
  const poolsProgress = sortedPools.map(pool => ({
    id: pool.id,
    level: pool.level,
    isDone: pool.matches.length === 3 && pool.matches.every(m => m.team1Games !== null && m.team2Games !== null)
  }));
  const doneCount = poolsProgress.filter(p => p.isDone).length;

  return (
    <section className={useHeroBanner ? 'session-hero-card' : 'pro-card overflow-hidden'}>
      {/* EN-TÊTE SESSION */}
      {useHeroBanner ? (
        <div className={`${isTournoi ? 'hero-court-banner-tournoi' : 'hero-court-banner'} text-white px-5 sm:px-6 pt-6 pb-[22px]`}>
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-2.5 mb-3.5">
            <div>
              <div className="flex items-center gap-2 flex-wrap mb-1.5">
                <span
                  className={`pro-badge ${
                    activeSession.status === 'POULES_GENEREES' || activeSession.status === 'INSCRIPTIONS_OUVERTES'
                      ? 'pro-badge-live-dark'
                      : activeSession.status === 'POULES_EN_ATTENTE'
                        ? 'pro-badge-danger'
                        : ''
                  }`}
                  style={
                    activeSession.status === 'PREVUE'
                      ? { background: 'rgba(255,255,255,0.12)', color: 'rgba(255,255,255,0.85)', border: '1px solid rgba(255,255,255,0.18)' }
                      : undefined
                  }
                >
                  {(activeSession.status === 'POULES_GENEREES' || activeSession.status === 'INSCRIPTIONS_OUVERTES') && (
                    <span className="pulse-dot" />
                  )}
                  {statusLabel}
                </span>
                {isTournoi && (
                  <span className="pro-badge pro-badge-tournoi">
                    Mode Tournoi · Paires fixes
                  </span>
                )}
              </div>
              <h2 className="font-display text-[26px] sm:text-[32px] font-extrabold uppercase tracking-[0.03em] leading-none text-white">
                {sessionTitle}
              </h2>
            </div>
          </div>

          {/* 3 lignes : Date / Lieu / Heure */}
          <div className="relative z-10 inline-flex flex-col gap-1 bg-white/8 border border-white/14 backdrop-blur-sm rounded-[14px] px-4 py-3">
            <div className="flex items-center gap-2 text-[16px] font-extrabold text-white">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <rect x="3" y="4" width="18" height="18" rx="2" />
                <path d="M16 2v4M8 2v4M3 10h18" />
              </svg>
              <span>{datePart}</span>
            </div>
            {sessionClubNames.length > 0 && (
              <div className="flex items-center gap-2 text-[14px] font-bold text-[#93D5FF]">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
                  <circle cx="12" cy="10" r="3" />
                </svg>
                <span>{sessionClubNames.join(' / ')}</span>
              </div>
            )}
            <div className="flex items-center gap-2 text-[14px] font-semibold text-white/82">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <circle cx="12" cy="12" r="10" />
                <path d="M12 6v6l4 2" />
              </svg>
              <span>À partir de {timePart}</span>
            </div>
          </div>
        </div>
      ) : (
        <div className="px-5 sm:px-[22px] pt-5 pb-3 flex flex-wrap justify-between items-start gap-3">
          <div className="flex flex-col gap-1">
            <div className="section-eyebrow">
              {sessionTitle}
              {isTournoi && ' · Mode Tournoi'}
            </div>
            <div className="flex flex-col gap-1 mt-1">
              <div className="flex items-center gap-2 font-display text-[24px] font-extrabold text-[#0E223D] uppercase leading-tight">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#0E223D" strokeWidth="2.2">
                  <rect x="3" y="4" width="18" height="18" rx="2" />
                  <path d="M16 2v4M8 2v4M3 10h18" />
                </svg>
                <span>{datePart}</span>
              </div>
              {sessionClubNames.length > 0 && (
                <div className="flex items-center gap-2 text-[13.5px] font-bold text-[#1467A3]">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
                    <circle cx="12" cy="10" r="3" />
                  </svg>
                  <span>{sessionClubNames.join(' / ')}</span>
                </div>
              )}
              <div className="flex items-center gap-2 text-[13px] font-semibold text-[#4E607A]">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <circle cx="12" cy="12" r="10" />
                  <path d="M12 6v6l4 2" />
                </svg>
                <span>À partir de {timePart}</span>
              </div>
            </div>
          </div>

          <span
            className={`pro-badge ${
              activeSession.status === 'INSCRIPTIONS_OUVERTES'
                ? 'pro-badge-live'
                : activeSession.status === 'POULES_EN_ATTENTE'
                  ? 'pro-badge-danger'
                  : 'pro-badge-neutral'
            }`}
          >
            {activeSession.status === 'INSCRIPTIONS_OUVERTES' && <span className="pulse-dot" />}
            {statusLabel}
          </span>
        </div>
      )}

      {/* CORPS DE LA CARTE */}
      {activeSession.status === 'POULES_GENEREES' ? (
        <>
          {!isToday && (
            <div className="px-5 sm:px-6 pt-4">
              {userPoolPlayer ? (
                <div className="bg-[#E6F7F0] text-[#0A5C3B] px-4 py-3 rounded-[14px] border border-[#BCE9D6] text-sm font-bold flex items-center justify-between gap-3">
                  <span>Vous êtes inscrit(e)</span>
                  <UnregisterButtonWithWhatsApp
                    sessionId={activeSession.id}
                    sessionDate={new Date(activeSession.date).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}
                    userName={user.nickname || user.name.split(' ')[0]}
                    className="pro-btn pro-btn-ghost-danger pro-btn-sm"
                  >
                    Me désinscrire
                  </UnregisterButtonWithWhatsApp>
                </div>
              ) : userRegistration ? (
                <div className="bg-[#FEF7E0] text-[#9A6700] px-4 py-3 rounded-[14px] border border-[#FDE5A0] text-sm font-bold flex items-center justify-between gap-3">
                  <span>Vous êtes sur liste d&apos;attente.</span>
                  <UnregisterButtonWithWhatsApp
                    sessionId={activeSession.id}
                    sessionDate={new Date(activeSession.date).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}
                    userName={user.nickname || user.name.split(' ')[0]}
                    className="pro-btn pro-btn-ghost-danger pro-btn-sm"
                  >
                    Me désinscrire
                  </UnregisterButtonWithWhatsApp>
                </div>
              ) : (
                <div className="bg-[#FEECEB] text-[#DC2626] px-4 py-3 rounded-[14px] border border-[#FECACA] text-sm font-bold">
                  Non inscrit(e)
                </div>
              )}
            </div>
          )}

          <div className="p-4 sm:p-6 grid grid-cols-1 md:grid-cols-[1.15fr_0.85fr] gap-[18px]">
            {/* Sous-bloc : Ma Poule */}
            <div className="sub-panel my-pool-panel">
              <div>
                <div className="flex items-center justify-between gap-2.5 mb-2.5">
                  <span className="text-[12px] font-extrabold uppercase tracking-[0.09em] text-[#1467A3] flex items-center gap-1.5">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3">
                      <circle cx="12" cy="12" r="9" />
                      <path d="M18.3 5.7a9 9 0 0 1-12.6 12.6M5.7 5.7a9 9 0 0 0 12.6 12.6" />
                    </svg>
                    Ma Poule
                  </span>
                  {userPoolPlayer && (
                    <span className={`pro-badge ${isTournoi ? 'pro-badge-court' : 'pro-badge-pala'}`}>
                      {isTournoi ? `Méga Poule ${Math.ceil(userPoolPlayer.pool.level / 2)}` : `Tête de série #${userPoolPlayer.seed}`}
                    </span>
                  )}
                </div>

                {userPoolPlayer ? (
                  <>
                    <div className="font-display text-[42px] font-extrabold text-[#0E223D] leading-[0.95] tracking-[0.01em] uppercase">
                      POULE #{userPoolPlayer.pool.level}
                    </div>

                    {userPoolPlayer.pool.courtReservation && (
                      <div className="grid grid-cols-2 gap-2.5 mt-3">
                        <div className="info-pill">
                          <span className="text-[10.5px] font-bold uppercase tracking-[0.07em] text-[#7F91AA]">Court n°</span>
                          <span className="font-display text-[24px] font-extrabold text-[#0E223D] leading-[1.1] tabular-nums">
                            {userPoolPlayer.pool.courtReservation.name}
                          </span>
                        </div>
                        <div className="info-pill">
                          <span className="text-[10.5px] font-bold uppercase tracking-[0.07em] text-[#7F91AA]">Horaire</span>
                          <span className="font-display text-[24px] font-extrabold text-[#0E223D] leading-[1.1] flex items-center gap-1.5 tabular-nums">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#1467A3" strokeWidth="2.4">
                              <circle cx="12" cy="12" r="10" />
                              <path d="M12 6v6l4 2" />
                            </svg>
                            {userPoolPlayer.pool.courtReservation.startTime}
                          </span>
                        </div>
                      </div>
                    )}

                    {userPoolPlayer.pool.players && userPoolPlayer.pool.players.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-2.5">
                        {userPoolPlayer.pool.players.map(pl => {
                          const isMe = pl.userId === user.id;
                          const label = pl.user.nickname || pl.user.name.split(' ')[0];
                          const initials = label.slice(0, 2).toUpperCase();
                          return (
                            <span
                              key={pl.userId}
                              className={`inline-flex items-center gap-1.5 rounded-full py-[3px] pr-2.5 pl-1 text-[12px] border ${
                                isMe
                                  ? 'bg-[#FFF1E6] border-[#FED7BA] text-[#D95B09] font-bold'
                                  : 'bg-white border-[#E2E8F0] text-[#0F1D32] font-semibold'
                              }`}
                            >
                              <span
                                className="w-5 h-5 rounded-full text-white text-[9px] font-extrabold inline-flex items-center justify-center shrink-0"
                                style={{ background: isMe ? 'var(--pala-600)' : 'var(--navy-800)' }}
                              >
                                {initials}
                              </span>
                              {label}
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </>
                ) : (
                  <div className="bg-white p-4 border border-[#E2E8F0] rounded-[14px] text-sm font-medium text-[#4E607A] text-center mt-2">
                    Reposez-vous bien. Revenez la semaine prochaine pour jouer sur les terrains !
                  </div>
                )}
              </div>

              <div className="flex flex-col gap-[9px]">
                {userPoolPlayer && (
                  <a
                    href={`/pool/${userPoolPlayer.poolId}`}
                    className={`pro-btn w-full ${isTournoi ? 'pro-btn-court' : 'pro-btn-primary'}`}
                  >
                    <span>Voir Ma Poule {isTournoi ? '(Méga Poule)' : ''}</span>
                    <ArrowIcon />
                  </a>
                )}
                <a
                  href={`/session/${activeSession.id}`}
                  className={`pro-btn w-full ${userPoolPlayer ? 'pro-btn-outline' : (isTournoi ? 'pro-btn-court' : 'pro-btn-navy')}`}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <circle cx="11" cy="11" r="8" />
                    <path d="m21 21-4.3-4.3" />
                  </svg>
                  <span>Voir la Session</span>
                </a>
              </div>
            </div>

            {/* Sous-bloc : Résultats */}
            <div className="sub-panel">
              <div>
                <div className="flex items-center justify-between gap-2.5 mb-3.5">
                  <span className="text-[12px] font-extrabold uppercase tracking-[0.09em] text-[#0E223D] flex items-center gap-1.5">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#E5A410" strokeWidth="2.3">
                      <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6M18 9h1.5a2.5 2.5 0 0 0 0-5H18M4 22h16M18 2H6v7a6 6 0 0 0 12 0V2Z" />
                    </svg>
                    Résultats
                  </span>
                  <span className="pro-badge pro-badge-gold">En direct</span>
                </div>

                {poolsProgress.length > 0 && (
                  <div className="bg-white border border-[#E2E8F0] rounded-[16px] p-4">
                    <div className="flex justify-between items-baseline mb-2.5">
                      <span className="text-[13px] font-extrabold text-[#0E223D]">Scores renseignés</span>
                      <span className="font-display text-[22px] font-extrabold text-[#1467A3] tabular-nums">
                        {doneCount} / {poolsProgress.length}
                      </span>
                    </div>
                    <div
                      className="grid gap-[5px]"
                      style={{ gridTemplateColumns: `repeat(${poolsProgress.length}, 1fr)` }}
                    >
                      {poolsProgress.map(p => (
                        <div
                          key={p.id}
                          title={`Poule #${p.level} : ${p.isDone ? 'Scores renseignés' : 'En attente'}`}
                          className="flex flex-col items-center gap-[5px] min-w-0"
                        >
                          <span
                            className="w-full h-[7px] rounded-full transition-colors"
                            style={{
                              background: p.isDone
                                ? isTournoi
                                  ? 'linear-gradient(90deg, #1C82C9, #1467A3)'
                                  : 'linear-gradient(90deg, #129A63, #0E8F5B)'
                                : '#E2E8F0'
                            }}
                          />
                          <span
                            className="text-[10px] font-extrabold tabular-nums leading-none"
                            style={{ color: p.isDone ? (isTournoi ? '#1467A3' : '#0E8F5B') : '#94A3B8' }}
                          >
                            P{p.level}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {allPoolsFinished ? (
                <a href={`/session/${activeSession.id}/results`} className="pro-btn pro-btn-gold w-full">
                  <span>Consulter les résultats</span>
                  <ArrowIcon />
                </a>
              ) : (
                <div className="bg-[#F1F5F9] text-center font-bold py-3 px-4 rounded-[13px] text-[#7F91AA] cursor-not-allowed border border-[#E2E8F0] text-[13px]">
                  Résultats disponibles à la fin de toutes les poules
                </div>
              )}
            </div>
          </div>
        </>
      ) : (
        <div className="p-5 sm:p-6 flex flex-col gap-3">
          {activeSession.status === 'INSCRIPTIONS_OUVERTES' && !isToday && (
            userRegistration ? (
              <div className="bg-[#E6F7F0] border border-[#BCE9D6] rounded-[16px] p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-[12px] bg-[#0E8F5B] text-white flex items-center justify-center shrink-0">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8">
                      <path d="M20 6 9 17l-5-5" />
                    </svg>
                  </div>
                  <div className="text-[14px] font-extrabold text-[#0A5C3B]">
                    Vous êtes inscrit(e) sur la liste
                  </div>
                </div>
                <UnregisterButtonWithWhatsApp
                  sessionId={activeSession.id}
                  sessionDate={new Date(activeSession.date).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}
                  userName={user.nickname || user.name.split(' ')[0]}
                  isLocked={isUnregisterLocked}
                  className="pro-btn pro-btn-ghost-danger pro-btn-sm"
                >
                  Me désinscrire
                </UnregisterButtonWithWhatsApp>
              </div>
            ) : (
              <form action={registerForSession.bind(null, activeSession.id)} className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-[16px] p-4 flex flex-col gap-3">
                <label htmlFor={`injury-${activeSession.id}`} className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    id={`injury-${activeSession.id}`}
                    name="isReturningFromInjury"
                    value="true"
                    className="mt-[3px] w-[18px] h-[18px] accent-[#F06D16] shrink-0"
                  />
                  <span className="text-[13px] font-bold text-[#0E223D]">
                    Signaler un retour de blessure
                    <span className="block text-[11.5px] font-medium text-[#4E607A] mt-0.5">
                      Vous descendrez automatiquement d&apos;une poule calculée pour ce dimanche.
                    </span>
                  </span>
                </label>
                <SubmitButton pendingText="Inscription..." className="pro-btn pro-btn-primary w-full">
                  <span>M&apos;inscrire pour ce dimanche</span>
                  <ArrowIcon />
                </SubmitButton>
              </form>
            )
          )}

          {activeSession.status === 'POULES_EN_ATTENTE' && (
            <div className="bg-[#FEECEB] border border-[#FECACA] rounded-[16px] p-4 text-center text-[#DC2626] space-y-1">
              <div className="font-display text-xl font-extrabold uppercase">Nouvelles poules en attente</div>
              <p className="text-xs font-bold">Un ou plusieurs joueurs se sont désinscrits à la dernière minute. Recalcul en cours par le Board.</p>
            </div>
          )}

          {activeSession.status === 'PREVUE' && (
            <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-[14px] p-4 text-center text-sm font-bold text-[#4E607A]">
              L&apos;ouverture des inscriptions approche !
            </div>
          )}

          <a
            href={`/session/${activeSession.id}`}
            className={`pro-btn w-full ${isTournoi ? 'pro-btn-court' : 'pro-btn-outline'}`}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>
            <span>Voir la Session {isTournoi ? '(Mode Tournoi)' : ''}</span>
          </a>
        </div>
      )}
    </section>
  );
}
