import React from 'react';
import { registerForSession } from "@/app/actions";
import SubmitButton from "@/components/SubmitButton";
import UnregisterButtonWithWhatsApp from "@/components/UnregisterButtonWithWhatsApp";
import { Prisma } from '@prisma/client';
import {
  Calendar,
  MapPin,
  Clock,
  Trophy,
  Users,
  ArrowRight,
  Search,
  CheckCircle2,
  AlertTriangle,
  Ban,
  Hourglass,
  Lock,
  UserPlus,
  LayoutGrid,
} from 'lucide-react';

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

  const sessionClubNames = Array.from(
    new Set(
      (activeSession.reservations || [])
        .map(r => r.club?.name)
        .filter((name): name is string => Boolean(name))
    )
  );

  const isTournoi = Boolean(activeSession.isTournament);

  return (
    <section className="card-club rounded-3xl overflow-hidden">
      {/* Match Day Ticket Banner */}
      <div className={`${isTournoi ? 'hero-court-banner-tournoi' : 'hero-court-banner'} px-5 sm:px-7 py-5 sm:py-6 text-white`}>
        <div className="relative z-10 flex flex-wrap items-start justify-between gap-3 mb-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              {isTournoi ? (
                <span className="inline-flex items-center gap-1.5 bg-[#E5A410] text-[#091628] text-[10px] font-extrabold px-2.5 py-0.5 rounded-full uppercase tracking-wider shadow-sm">
                  <Trophy size={11} />
                  Mode Tournoi · Paires Fixes
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 bg-white/10 text-[#C3E1F7] border border-white/15 text-[10px] font-extrabold px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                  Session Officielle APT
                </span>
              )}
              {activeSession.status !== 'POULES_GENEREES' && (
                <span className={`px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider rounded-full ${
                  activeSession.status === 'INSCRIPTIONS_OUVERTES'
                    ? 'bg-[#0E8F5B] text-white'
                    : activeSession.status === 'POULES_EN_ATTENTE'
                      ? 'bg-[#DC2626] text-white animate-pulse'
                      : 'bg-white/15 text-slate-200 border border-white/20'
                }`}>
                  {activeSession.status.replace(/_/g, ' ')}
                </span>
              )}
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold uppercase tracking-wide text-white leading-tight">
              {sessionTitle}
            </h2>
          </div>
        </div>

        {/* 3-line Date / Lieu / Heure Stack */}
        <div className="relative z-10 inline-flex flex-col gap-1.5 bg-white/10 backdrop-blur-sm border border-white/15 rounded-2xl px-4 py-3 text-sm sm:text-base font-bold text-white">
          <div className="flex items-center gap-2.5">
            <Calendar size={16} className="text-[#F06D16] shrink-0" />
            <span>{datePart}</span>
          </div>
          {sessionClubNames.length > 0 && (
            <div className="flex items-center gap-2.5">
              <MapPin size={16} className="text-[#C3E1F7] shrink-0" />
              <span>{sessionClubNames.join(' / ')}</span>
            </div>
          )}
          <div className="flex items-center gap-2.5">
            <Clock size={16} className="text-[#E5A410] shrink-0" />
            <span>À partir de {timePart}</span>
          </div>
        </div>
      </div>

      {/* Card Body */}
      <div className="p-5 sm:p-6 bg-white space-y-5">
        {/* Inscriptions Ouvertes */}
        {activeSession.status === 'INSCRIPTIONS_OUVERTES' && !isToday && (
          userRegistration ? (
            <div className="bg-[#E6F7F0] border border-emerald-200 p-5 rounded-2xl text-center">
              <p className="font-extrabold text-[#0E8F5B] flex items-center justify-center gap-2 mb-4 text-base sm:text-lg">
                <CheckCircle2 size={22} className="shrink-0" />
                <span>Vous êtes bien inscrit(e) sur la liste !</span>
              </p>
              <UnregisterButtonWithWhatsApp
                sessionId={activeSession.id}
                sessionDate={new Date(activeSession.date).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}
                userName={user.nickname || user.name.split(' ')[0]}
                isLocked={isUnregisterLocked}
                className={`text-sm border py-2.5 px-6 rounded-xl transition-colors shadow-sm font-bold cursor-pointer ${
                  isUnregisterLocked
                    ? 'border-[#FED7BA] text-[#D95B09] hover:bg-[#FFF1E6] bg-[#FFF1E6]/70 flex items-center justify-center gap-2 mx-auto'
                    : 'border-red-200 text-[#DC2626] hover:bg-[#FEECEB] bg-white'
                }`}
              >
                {isUnregisterLocked ? (
                  <>
                    <span className="mr-1">Me désinscrire</span>
                    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51a12.8 12.8 0 0 0-.57-.01c-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z" />
                    </svg>
                  </>
                ) : (
                  "Me désinscrire"
                )}
              </UnregisterButtonWithWhatsApp>
            </div>
          ) : (
            <form action={registerForSession.bind(null, activeSession.id)} className="bg-[#F8FAFC] p-5 rounded-2xl border border-slate-200 space-y-4">
              <label
                htmlFor={`injury-${activeSession.id}`}
                className="flex items-start gap-3 text-left bg-white p-3.5 rounded-xl border border-slate-200 cursor-pointer hover:border-[#C3E1F7] transition-colors"
              >
                <input
                  type="checkbox"
                  id={`injury-${activeSession.id}`}
                  name="isReturningFromInjury"
                  value="true"
                  className="w-5 h-5 mt-0.5 accent-[#D95B09] rounded border-slate-300 cursor-pointer shrink-0"
                />
                <span className="text-[#0E223D] text-sm font-bold leading-snug">
                  Signaler un &laquo; retour de blessure &raquo;
                  <span className="text-[11px] text-slate-500 font-medium block mt-0.5">
                    Vous descendrez d&apos;une poule calculée pour cette session.
                  </span>
                </span>
              </label>
              <SubmitButton
                pendingText="Inscription en cours..."
                className="w-full bg-[#D95B09] hover:bg-[#B84A05] text-white font-extrabold py-3.5 px-5 rounded-xl transition-all shadow-md flex justify-center items-center gap-2 text-base cursor-pointer"
              >
                <UserPlus size={20} />
                <span>M&apos;inscrire pour ce dimanche</span>
              </SubmitButton>
            </form>
          )
        )}

        {/* Statut inscription quand poules générées/en attente avant le jour J */}
        {(activeSession.status === 'POULES_GENEREES' || activeSession.status === 'POULES_EN_ATTENTE') && !isToday && (
          userPoolPlayer ? (
            <div className="bg-[#E6F7F0] text-[#0E8F5B] px-4 py-3 rounded-2xl border border-emerald-200 text-sm font-bold flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <CheckCircle2 size={18} />
                <span>Inscrit sur cette session</span>
              </div>
              <UnregisterButtonWithWhatsApp
                sessionId={activeSession.id}
                sessionDate={new Date(activeSession.date).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}
                userName={user.nickname || user.name.split(' ')[0]}
                className="text-xs border border-red-200 text-[#DC2626] bg-white hover:bg-[#FEECEB] py-1.5 px-3 rounded-lg font-bold transition-colors cursor-pointer"
              >
                Me désinscrire
              </UnregisterButtonWithWhatsApp>
            </div>
          ) : userRegistration ? (
            <div className="bg-[#FEF7E0] text-[#92400E] px-4 py-3 rounded-2xl border border-[#FDE5A0] text-sm font-bold flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Hourglass size={18} />
                <span>Vous êtes sur liste d&apos;attente.</span>
              </div>
              <UnregisterButtonWithWhatsApp
                sessionId={activeSession.id}
                sessionDate={new Date(activeSession.date).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}
                userName={user.nickname || user.name.split(' ')[0]}
                className="text-xs border border-red-200 text-[#DC2626] bg-white hover:bg-[#FEECEB] py-1.5 px-3 rounded-lg font-bold transition-colors cursor-pointer"
              >
                Me désinscrire
              </UnregisterButtonWithWhatsApp>
            </div>
          ) : (
            <div className="bg-[#FEECEB] text-[#DC2626] px-4 py-3 rounded-2xl border border-red-200 text-sm font-bold flex items-center gap-2">
              <Ban size={18} />
              <span>Non inscrit sur cette session</span>
            </div>
          )
        )}

        {activeSession.status === 'PREVUE' && (
          <div className="bg-[#E6F3FC] text-[#0E223D] p-4 rounded-2xl border border-[#C3E1F7] text-sm font-bold text-center">
            L&apos;ouverture des inscriptions approche !
          </div>
        )}

        {activeSession.status !== 'POULES_GENEREES' && (
          <a
            href={`/session/${activeSession.id}`}
            className={`w-full inline-flex items-center justify-center gap-2 text-base font-extrabold text-white shadow-md py-3.5 px-5 rounded-xl transition-all ${
              isTournoi
                ? 'bg-[#1467A3] hover:bg-[#0E4F80]'
                : 'bg-[#0E223D] hover:bg-[#16335A]'
            }`}
          >
            <Search size={18} />
            <span>Voir la Session {isTournoi ? '(Mode Tournoi)' : ''}</span>
            <ArrowRight size={18} />
          </a>
        )}

        {/* Blocs Ma Poule & Résultats intégrés dans le bloc de la Session */}
        {activeSession.status === 'POULES_GENEREES' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">

            {/* Sous-bloc : Ma Poule */}
            <div className={`${
              isTournoi
                ? 'bg-[#E6F3FC]/60 border-[#C3E1F7]'
                : 'bg-[#F8FAFC] border-slate-200'
            } border rounded-2xl p-5 text-[#0E223D] flex flex-col justify-between gap-4`}>
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className={`font-display text-xl font-extrabold uppercase tracking-wide flex items-center gap-2 ${
                    isTournoi ? 'text-[#1467A3]' : 'text-[#0E223D]'
                  }`}>
                    <Users size={20} className={isTournoi ? 'text-[#1467A3]' : 'text-[#D95B09]'} />
                    <span>Ma Poule</span>
                  </h3>
                  {userPoolPlayer && (
                    <span className={`font-display text-2xl font-extrabold uppercase px-3 py-0.5 rounded-xl ${
                      isTournoi
                        ? 'bg-[#1467A3] text-white'
                        : 'bg-[#0E223D] text-white'
                    }`}>
                      Poule #{userPoolPlayer.pool.level}
                    </span>
                  )}
                </div>

                {userPoolPlayer ? (
                  <div className="space-y-3">
                    {userPoolPlayer.pool.courtReservation && (
                      <div className="grid grid-cols-2 gap-2.5">
                        <div className="bg-white px-3.5 py-2.5 rounded-xl border border-slate-200 shadow-xs flex items-center justify-center gap-1.5 text-sm sm:text-base font-extrabold text-[#0E223D]">
                          <LayoutGrid size={15} className="text-[#1467A3] shrink-0" />
                          <span className="text-slate-500 font-bold text-xs">Court n°</span>
                          <span className="tabular-nums">{userPoolPlayer.pool.courtReservation.name}</span>
                        </div>
                        <div className="bg-white px-3.5 py-2.5 rounded-xl border border-slate-200 shadow-xs flex items-center justify-center gap-1.5 text-sm sm:text-base font-extrabold text-[#0E223D] tabular-nums">
                          <Clock size={15} className="text-[#D95B09] shrink-0" />
                          <span>{userPoolPlayer.pool.courtReservation.startTime}</span>
                        </div>
                      </div>
                    )}

                    {/* Mini chips joueurs de la poule */}
                    {userPoolPlayer.pool.players && userPoolPlayer.pool.players.length > 0 && (
                      <div className="grid grid-cols-2 gap-2">
                        {userPoolPlayer.pool.players.map((pl) => {
                          const isMe = pl.userId === user.id;
                          return (
                            <div
                              key={pl.userId}
                              className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-2 truncate ${
                                isMe
                                  ? 'bg-[#FFF1E6] border-[#FED7BA] text-[#D95B09]'
                                  : 'bg-white border-slate-200 text-slate-700'
                              }`}
                            >
                              <span className={`w-5 h-5 rounded-md text-[10px] font-extrabold flex items-center justify-center shrink-0 tabular-nums ${
                                isMe ? 'bg-[#D95B09] text-white' : 'bg-slate-100 text-slate-600'
                              }`}>
                                {pl.seed}
                              </span>
                              <span className="truncate">
                                {pl.user.nickname || pl.user.name.split(' ')[0]}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="bg-white p-5 border border-slate-200 rounded-2xl text-sm font-medium text-slate-500 text-center">
                    Reposez-vous bien. Revenez la semaine prochaine pour jouer sur les terrains !
                  </div>
                )}
              </div>

              {/* Actions Ma Poule */}
              <div className="space-y-2.5 pt-1">
                {userPoolPlayer && (
                  <a
                    href={`/pool/${userPoolPlayer.poolId}`}
                    className={`w-full inline-flex items-center justify-center gap-2 text-white font-extrabold py-3.5 px-5 rounded-xl transition-all shadow-md text-sm sm:text-base ${
                      isTournoi
                        ? 'bg-[#1467A3] hover:bg-[#0E4F80]'
                        : 'bg-[#D95B09] hover:bg-[#B84A05]'
                    }`}
                  >
                    <span>Voir Ma Poule {isTournoi ? '(Méga Poule)' : ''}</span>
                    <ArrowRight size={18} />
                  </a>
                )}
                <a
                  href={`/session/${activeSession.id}`}
                  className={`w-full inline-flex items-center justify-center gap-2 text-sm font-extrabold py-3 px-5 rounded-xl border transition-all ${
                    userPoolPlayer
                      ? 'bg-white text-[#0E223D] border-slate-300 hover:bg-slate-100'
                      : isTournoi
                        ? 'bg-[#1467A3] hover:bg-[#0E4F80] text-white border-transparent shadow-md'
                        : 'bg-[#0E223D] hover:bg-[#16335A] text-white border-transparent shadow-md'
                  }`}
                >
                  <Search size={16} />
                  <span>Voir la Session {isTournoi ? '(Mode Tournoi)' : ''}</span>
                  <ArrowRight size={16} />
                </a>
              </div>
            </div>

            {/* Sous-bloc : Résultats */}
            {(() => {
              const sortedPools = [...(activeSession.pools || [])].sort((a, b) => a.level - b.level);
              const poolsProgress = sortedPools.map(pool => ({
                id: pool.id,
                level: pool.level,
                isDone: pool.matches.length === 3 && pool.matches.every(m => m.team1Games !== null && m.team2Games !== null)
              }));
              const doneCount = poolsProgress.filter(p => p.isDone).length;

              return (
                <div className="bg-[#F8FAFC] border border-slate-200 rounded-2xl p-5 text-[#0E223D] flex flex-col justify-between gap-4">
                  <div className="space-y-4">
                    <h3 className="font-display text-xl font-extrabold uppercase tracking-wide flex items-center gap-2 text-[#0E223D]">
                      <Trophy size={20} className="text-[#E5A410]" />
                      <span>Résultats</span>
                    </h3>

                    {poolsProgress.length > 0 && (
                      <div className="bg-white p-4 border border-slate-200 rounded-2xl flex flex-col gap-3">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
                            Scores renseignés
                          </span>
                          <span className={`font-display text-2xl font-extrabold tabular-nums leading-none ${
                            isTournoi ? 'text-[#1467A3]' : 'text-[#0E8F5B]'
                          }`}>
                            {doneCount} / {poolsProgress.length}
                          </span>
                        </div>
                        {/* Barre fine découpée en segments par poule */}
                        <div className="flex items-center gap-1.5 w-full">
                          {poolsProgress.map(p => (
                            <div
                              key={p.id}
                              title={`Poule #${p.level} : ${p.isDone ? 'Scores renseignés' : 'En attente'}`}
                              className="flex-1 flex flex-col items-center gap-1 min-w-0"
                            >
                              <div
                                className={`w-full h-2 rounded-full transition-colors ${
                                  p.isDone
                                    ? isTournoi
                                      ? 'bg-[#1C82C9]'
                                      : 'bg-[#0E8F5B]'
                                    : 'bg-slate-200'
                                }`}
                              />
                              <span
                                className={`text-[10px] font-bold tabular-nums leading-none ${
                                  p.isDone
                                    ? isTournoi
                                      ? 'text-[#1467A3]'
                                      : 'text-[#0E8F5B]'
                                    : 'text-slate-400'
                                }`}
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
                    <a
                      href={`/session/${activeSession.id}/results`}
                      className="w-full inline-flex items-center justify-center gap-2 font-extrabold py-3.5 px-5 rounded-xl transition-all shadow-md bg-[#E5A410] hover:bg-[#D0930C] text-[#091628] text-sm sm:text-base"
                    >
                      <Trophy size={18} />
                      <span>Consulter les résultats définitifs</span>
                    </a>
                  ) : (
                    <div className="bg-slate-100 text-center font-bold py-3.5 px-4 rounded-xl text-slate-500 cursor-not-allowed border border-slate-200 text-xs sm:text-sm flex items-center justify-center gap-2">
                      <Lock size={15} className="shrink-0" />
                      <span>Résultats disponibles à la fin de toutes les poules</span>
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        )}

        {/* Obsolete Pools Message */}
        {activeSession.status === 'POULES_EN_ATTENTE' && (
          <div className="bg-[#FEECEB] border border-red-200 rounded-2xl p-6 text-center text-[#DC2626] space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-white border border-red-200 flex items-center justify-center mx-auto mb-2">
              <AlertTriangle size={24} className="text-[#DC2626]" />
            </div>
            <h3 className="font-display text-2xl font-extrabold uppercase">Nouvelles poules en attente</h3>
            <p className="font-bold text-sm text-red-800">Un ou plusieurs joueurs se sont désinscrits à la dernière minute.</p>
            <p className="text-red-700/80 text-xs sm:text-sm max-w-lg mx-auto">
              Les anciennes poules sont devenues obsolètes et seront recalculées par l&apos;équipe d&apos;organisation au plus vite.
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
