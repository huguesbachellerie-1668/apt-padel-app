import { getSessionUser } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { redirect } from "next/navigation";
import {
  createSeason,
  archiveSeason,
  createSession,
  updateSessionStatus,
  generatePools,
  finishSessionAndCalculatePoints,
  reopenSession,
  deleteSession,
  updateSessionCourtsAction,
  updateGlobalSettings,
  createCourtReservation,
  deleteCourtReservation,
  updateReservationDefaultLevel,
  toggleSessionTournamentAction
} from "./actions";
import SubmitButton from "@/components/SubmitButton";
import DeleteSessionButton from "./DeleteSessionButton";
import CreateSessionToggle from "./CreateSessionToggle";
import {
  Settings,
  Users,
  MapPin,
  Megaphone,
  Shuffle,
  Trophy,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Calendar,
  Save,
  RotateCcw,
  Flag,
  ChevronDown,
  LayoutGrid,
  ClipboardList,
  Archive,
  Trash2,
  Plus,
  Inbox,
} from "lucide-react";

export default async function AdminDashboard({ searchParams }: { searchParams: Promise<{ success?: string }> }) {
  const resolvedSearchParams = await searchParams;
  const user = await getSessionUser();
  if (!user || user.role === 'JOUEUR') redirect("/");

  const activeSeason = await prisma.season.findFirst({ where: { isActive: true } });
  const sessions = activeSeason ? await prisma.session.findMany({
    where: { seasonId: activeSeason.id },
    orderBy: { date: 'desc' },
    include: {
      activityLogs: {
        orderBy: { createdAt: 'desc' }
      },
      reservations: {
        include: { club: true },
        orderBy: { id: 'asc' }
      }
    }
  }) : [];

  const activeSessions = sessions.filter(s => s.status !== 'TERMINEE');
  const closedSessions = sessions.filter(s => s.status === 'TERMINEE');

  const [settings, allClubs] = await Promise.all([
    prisma.settings.findUnique({ where: { id: 'global' } }),
    prisma.club.findMany({ orderBy: { name: 'asc' } })
  ]);
  const matchDuration = settings?.matchDuration || 25;

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-12">
      {resolvedSearchParams?.success === 'archived' && (
        <div className="bg-[#E6F7F0] border border-emerald-200 p-4 rounded-2xl flex items-start gap-3">
          <CheckCircle2 size={20} className="text-[#0E8F5B] shrink-0 mt-0.5" />
          <div>
            <p className="text-sm text-[#0E8F5B] font-extrabold">
              Le classement de la saison en cours a été archivé avec succès !
            </p>
            <p className="text-xs text-emerald-900/80 mt-0.5 font-medium">
              Le meilleur joueur (plus de 30 matchs) a reçu une étoile. Vous pouvez maintenant démarrer la nouvelle saison pour remettre les compteurs à zéro.
            </p>
          </div>
        </div>
      )}

      {/* Hero Banner */}
      <section className="hero-court-banner rounded-3xl p-6 sm:p-7 text-white shadow-lg">
        <div className="relative z-10 flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 bg-[#D95B09] text-white text-[10px] font-extrabold px-2.5 py-0.5 rounded-full uppercase tracking-wider">
              <Settings size={11} />
              <span>Espace Board APT</span>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-wide text-white leading-none">
              Administration Board
            </h1>
            <p className="text-sm text-[#C3E1F7] font-medium">
              Pilotage centralisé des sessions, joueurs, clubs, communication et simulateurs
            </p>
          </div>
          {activeSeason && (
            <div className="bg-white/10 border border-white/15 rounded-2xl px-4 py-2.5 text-right">
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#C3E1F7]">Saison Active</p>
              <p className="font-display text-xl font-extrabold text-white leading-tight">{activeSeason.name}</p>
              <p className="text-[11px] text-slate-300 font-semibold tabular-nums">
                {sessions.length} session{sessions.length > 1 ? 's' : ''} · Démarrée le {activeSeason.startDate.toLocaleDateString('fr-FR')}
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Admin Shortcuts Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
        <a href="/admin/joueurs" className="card-club p-4 rounded-2xl hover:border-[#1C82C9] hover:shadow-md transition-all flex flex-col justify-between gap-3 group">
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-[#E6F3FC] text-[#1467A3] flex items-center justify-center">
              <Users size={19} />
            </div>
            <ArrowRight size={16} className="text-slate-300 group-hover:text-[#1467A3] group-hover:translate-x-0.5 transition-all" />
          </div>
          <div>
            <h2 className="font-extrabold text-[#0E223D] text-base">Joueurs</h2>
            <p className="text-xs text-slate-500 mt-0.5">Membres, rôles, cartons &amp; stats</p>
          </div>
        </a>

        <a href="/admin/clubs" className="card-club p-4 rounded-2xl hover:border-[#1C82C9] hover:shadow-md transition-all flex flex-col justify-between gap-3 group">
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-[#E6F3FC] text-[#1467A3] flex items-center justify-center">
              <MapPin size={19} />
            </div>
            <ArrowRight size={16} className="text-slate-300 group-hover:text-[#1467A3] group-hover:translate-x-0.5 transition-all" />
          </div>
          <div>
            <h2 className="font-extrabold text-[#0E223D] text-base">Clubs de Padel</h2>
            <p className="text-xs text-slate-500 mt-0.5">Lieux de réservation récurrents</p>
          </div>
        </a>

        <a href="/admin/communication" className="card-club p-4 rounded-2xl hover:border-[#F06D16] hover:shadow-md transition-all flex flex-col justify-between gap-3 group">
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-[#FFF1E6] text-[#D95B09] flex items-center justify-center">
              <Megaphone size={19} />
            </div>
            <ArrowRight size={16} className="text-slate-300 group-hover:text-[#D95B09] group-hover:translate-x-0.5 transition-all" />
          </div>
          <div>
            <h2 className="font-extrabold text-[#0E223D] text-base">Communication</h2>
            <p className="text-xs text-slate-500 mt-0.5">News, sponsors &amp; boutique</p>
          </div>
        </a>

        <a href="/admin/simulateur" className="card-club p-4 rounded-2xl hover:border-[#0E8F5B] hover:shadow-md transition-all flex flex-col justify-between gap-3 group">
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-[#E6F7F0] text-[#0E8F5B] flex items-center justify-center">
              <Shuffle size={19} />
            </div>
            <ArrowRight size={16} className="text-slate-300 group-hover:text-[#0E8F5B] group-hover:translate-x-0.5 transition-all" />
          </div>
          <div>
            <h2 className="font-extrabold text-[#0E223D] text-base">Simu. Classique</h2>
            <p className="text-xs text-slate-500 mt-0.5">Tester les poules sans modifier</p>
          </div>
        </a>

        <a href="/admin/tournoi" className="card-club p-4 rounded-2xl hover:border-[#1467A3] hover:shadow-md transition-all flex flex-col justify-between gap-3 group">
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-[#FEF7E0] text-[#B45309] flex items-center justify-center">
              <Trophy size={19} />
            </div>
            <ArrowRight size={16} className="text-slate-300 group-hover:text-[#B45309] group-hover:translate-x-0.5 transition-all" />
          </div>
          <div>
            <h2 className="font-extrabold text-[#0E223D] text-base">Simu. Tournoi</h2>
            <p className="text-xs text-slate-500 mt-0.5">Méga Poules &amp; paires fixes</p>
          </div>
        </a>
      </div>

      {!activeSeason ? (
        <div className="card-club p-8 rounded-3xl border-2 border-[#F06D16] text-center max-w-2xl mx-auto">
          <div className="w-14 h-14 rounded-2xl bg-[#FFF1E6] text-[#D95B09] flex items-center justify-center mx-auto mb-4">
            <Trophy size={28} />
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold uppercase text-[#0E223D] mb-2">
            Lancement d&apos;une nouvelle saison
          </h2>
          <p className="text-slate-500 text-sm mb-6">
            Pour organiser des matchs, vous devez d&apos;abord initialiser une saison active (ex : Saison 2026-2027).
          </p>
          <form action={createSeason} className="flex flex-col gap-3.5 max-w-md mx-auto">
            <input
              name="name"
              type="text"
              placeholder="Ex: Saison 2026-2027"
              className="border border-slate-300 p-3 rounded-xl font-bold text-[#0E223D] focus:border-[#D95B09] focus:outline-none"
              required
            />
            <SubmitButton
              pendingText="Démarrage..."
              className="bg-[#D95B09] hover:bg-[#B84A05] text-white px-6 py-3 rounded-xl font-extrabold shadow-md transition-colors cursor-pointer"
            >
              Démarrer la saison
            </SubmitButton>
          </form>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Sessions Management */}
          <div className="card-club p-5 sm:p-7 rounded-3xl">
            <CreateSessionToggle seasonId={activeSeason.id} createSessionAction={createSession} />

            <div className="space-y-4">
              {activeSessions.map(session => {
                const rawDateStr = new Date(session.date).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
                const dateStr = rawDateStr.charAt(0).toUpperCase() + rawDateStr.slice(1);
                const earliestResTime = session.reservations && session.reservations.length > 0
                  ? [...session.reservations].map(r => r.startTime).filter(Boolean).sort()[0]
                  : null;
                const timeStr = earliestResTime
                  ? earliestResTime.replace(':', 'h')
                  : new Date(session.date).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }).replace(':', 'h');

                return (
                  <div
                    key={session.id}
                    className={`border-2 rounded-2xl p-5 flex flex-col w-full transition-all ${
                      session.status === 'PREVUE'
                        ? 'border-slate-200 bg-[#F8FAFC]'
                        : session.status === 'INSCRIPTIONS_OUVERTES'
                          ? session.isTournament
                            ? 'border-[#1C82C9] bg-[#E6F3FC]/40 shadow-sm'
                            : 'border-[#0E8F5B] bg-[#E6F7F0]/40 shadow-sm'
                          : session.status === 'POULES_GENEREES'
                            ? 'border-[#F06D16] bg-[#FFF1E6]/40 shadow-sm'
                            : session.status === 'POULES_EN_ATTENTE'
                              ? 'border-[#DC2626] bg-[#FEECEB]/60 shadow-sm'
                              : 'border-slate-200'
                    }`}
                  >
                    {/* Ligne du haut : Infos & Boutons d'action */}
                    <div className="flex flex-col lg:flex-row gap-4 justify-between lg:items-center w-full">
                      <div className="space-y-3">
                        <div className="font-display text-2xl font-extrabold uppercase tracking-wide text-[#0E223D] flex flex-wrap items-center gap-2.5">
                          <span>{dateStr} · {timeStr}</span>
                          {session.isTournament && (
                            <span className="font-sans bg-[#1467A3] text-white text-[10px] font-extrabold px-2.5 py-1 rounded-full uppercase tracking-wider inline-flex items-center gap-1">
                              <Trophy size={11} />
                              <span>Tournoi (Paires Fixes)</span>
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="text-xs text-slate-500 font-bold uppercase tracking-wider">Statut :</span>
                          <a
                            href={`/session/${session.id}`}
                            className={`px-4 py-2.5 text-xs sm:text-sm font-extrabold rounded-xl shadow-xs transition-all inline-flex items-center gap-1.5 ${
                              session.status === 'PREVUE'
                                ? 'bg-slate-200 text-slate-700 hover:bg-slate-300'
                                : session.status === 'INSCRIPTIONS_OUVERTES'
                                  ? 'bg-[#0E8F5B] text-white hover:bg-[#0B7349]'
                                  : session.status === 'POULES_GENEREES'
                                    ? 'bg-[#D95B09] text-white hover:bg-[#B84A05]'
                                    : session.status === 'POULES_EN_ATTENTE'
                                      ? 'bg-[#DC2626] text-white animate-pulse'
                                      : 'bg-[#0E223D] text-white'
                            }`}
                          >
                            <span>{session.status.replace(/_/g, ' ')}</span>
                            <ExternalLink size={14} />
                          </a>

                          {(session.status === 'PREVUE' || session.status === 'INSCRIPTIONS_OUVERTES') && (
                            <form action={toggleSessionTournamentAction.bind(null, session.id, !session.isTournament)}>
                              <SubmitButton
                                pendingText="..."
                                className={`px-4 py-2.5 text-xs sm:text-sm font-extrabold rounded-xl shadow-xs border transition-all inline-flex items-center gap-1.5 cursor-pointer ${
                                  session.isTournament
                                    ? 'bg-white text-[#0E223D] border-slate-300 hover:bg-slate-100'
                                    : 'bg-[#1467A3] text-white border-[#1467A3] hover:bg-[#0E4F80]'
                                }`}
                              >
                                <Trophy size={14} />
                                <span>{session.isTournament ? 'Passer en Session Classique' : 'Passer en Mode Tournoi'}</span>
                              </SubmitButton>
                            </form>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2 w-full lg:w-auto items-stretch">
                        {session.status === 'PREVUE' && (
                          <form action={updateSessionStatus.bind(null, session.id, 'INSCRIPTIONS_OUVERTES')} className="w-full sm:w-auto">
                            <SubmitButton pendingText="Ouverture..." className="w-full bg-[#0E8F5B] hover:bg-[#0B7349] text-white px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold shadow-xs transition-colors cursor-pointer">
                              Ouvrir Inscriptions
                            </SubmitButton>
                          </form>
                        )}

                        {session.status === 'INSCRIPTIONS_OUVERTES' && (
                          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                            <form action={updateSessionCourtsAction} className="flex items-center gap-2 bg-white p-1.5 rounded-xl border border-slate-200">
                              <input type="hidden" name="sessionId" value={session.id} />
                              <span className="text-[11px] font-extrabold text-slate-500 pl-2 uppercase">Terrains</span>
                              <input
                                name="courts"
                                type="number"
                                min="1"
                                max="20"
                                defaultValue={session.courts > 0 ? session.courts : 1}
                                className="w-16 p-1.5 border border-slate-200 rounded-lg text-sm font-extrabold text-center text-[#0E223D] tabular-nums"
                              />
                              <SubmitButton pendingText="..." className="bg-[#0E223D] hover:bg-[#16335A] text-white px-3 py-1.5 rounded-lg text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer">
                                <Save size={13} />
                                <span>OK</span>
                              </SubmitButton>
                            </form>

                            <form action={generatePools} className="flex-1 sm:flex-none">
                              <input type="hidden" name="sessionId" value={session.id} />
                              <input type="hidden" name="courtsCount" value={session.courts > 0 ? session.courts : 1} />
                              <SubmitButton pendingText="Génération..." className="w-full bg-[#D95B09] hover:bg-[#B84A05] text-white px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold shadow-xs transition-colors whitespace-nowrap inline-flex items-center justify-center gap-1.5 cursor-pointer">
                                <Shuffle size={15} />
                                <span>Générer les Poules</span>
                              </SubmitButton>
                            </form>
                          </div>
                        )}

                        {session.status === 'POULES_GENEREES' && (
                          <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto items-stretch sm:items-end">
                            <form action={reopenSession.bind(null, session.id)}>
                              <SubmitButton pendingText="Annulation..." className="w-full bg-white hover:bg-[#FEECEB] text-[#DC2626] border border-red-200 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer">
                                <RotateCcw size={14} />
                                <span>Annuler les Poules</span>
                              </SubmitButton>
                            </form>
                            <form action={finishSessionAndCalculatePoints.bind(null, session.id)} className="flex flex-col gap-1.5">
                              <label className="flex items-center gap-2 cursor-pointer bg-white px-2.5 py-1.5 rounded-lg border border-slate-200">
                                <input type="checkbox" name="countPoints" value="true" defaultChecked className="w-3.5 h-3.5 accent-[#0E223D]" />
                                <span className="text-[10px] font-bold text-slate-700 leading-tight">Comptabiliser au classement</span>
                              </label>
                              <SubmitButton pendingText="Fermeture..." className="w-full bg-[#0E223D] hover:bg-[#16335A] text-white px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold shadow-xs transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer">
                                <Flag size={14} />
                                <span>Terminer session</span>
                              </SubmitButton>
                            </form>
                          </div>
                        )}

                        {session.status === 'POULES_EN_ATTENTE' && (
                          <form action={generatePools} className="w-full sm:w-auto">
                            <input type="hidden" name="sessionId" value={session.id} />
                            <input type="hidden" name="courtsCount" value={session.courts > 0 ? session.courts : 1} />
                            <SubmitButton pendingText="Recalcul..." className="w-full bg-[#DC2626] hover:bg-red-700 text-white px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold shadow-xs transition-colors whitespace-nowrap inline-flex items-center justify-center gap-1.5 cursor-pointer">
                              <Shuffle size={15} />
                              <span>Recalculer les Poules</span>
                            </SubmitButton>
                          </form>
                        )}

                        <form action={deleteSession.bind(null, session.id)} className="w-full sm:w-auto">
                          <DeleteSessionButton />
                        </form>
                      </div>
                    </div>

                    {/* Accordéon Terrains assignés & Ajout terrain */}
                    <div className="w-full mt-5 pt-4 border-t border-slate-200/70">
                      <details className="group">
                        <summary className="flex cursor-pointer items-center justify-between font-bold text-xs sm:text-sm text-[#0E223D] bg-white hover:bg-[#E6F3FC]/60 border border-slate-200 px-4 py-2.5 rounded-xl transition-colors select-none list-none [&::-webkit-details-marker]:hidden">
                          <span className="inline-flex items-center gap-2">
                            <LayoutGrid size={15} className="text-[#1467A3]" />
                            <span>Terrains assignés &amp; Poules par défaut ({session.reservations?.length || 0})</span>
                          </span>
                          <ChevronDown size={17} className="text-slate-400 transition-transform group-open:rotate-180" />
                        </summary>
                        <div className="mt-3 space-y-3">
                          {session.reservations && session.reservations.length > 0 && (
                            <div className="flex flex-col gap-2">
                              {session.reservations.map(res => (
                                <div key={res.id} className="flex flex-col sm:flex-row justify-between sm:items-center bg-white p-3 rounded-xl border border-slate-200 gap-3">
                                  <div className="flex flex-col">
                                    <span className="font-extrabold text-[#0E223D] text-sm">{res.club.name} — {res.name}</span>
                                    <span className="text-xs text-slate-500 font-medium">
                                      {res.club.city} · Heure : <strong className="text-[#1467A3] tabular-nums">{res.startTime}</strong>
                                    </span>
                                  </div>

                                  <div className="flex items-center gap-2 self-end sm:self-auto">
                                    <form action={updateReservationDefaultLevel.bind(null, res.id)} className="flex items-center gap-1.5">
                                      <select name="defaultPoolLevel" defaultValue={res.defaultPoolLevel || ""} className="p-1.5 rounded-lg border border-slate-200 text-xs font-bold text-[#0E223D] bg-[#F8FAFC] focus:outline-none focus:border-[#1C82C9]">
                                        <option value="">-- Générique --</option>
                                        {[...Array(12)].map((_, i) => (
                                          <option key={i + 1} value={i + 1}>Poule {i + 1}</option>
                                        ))}
                                      </select>
                                      <SubmitButton pendingText="..." className="bg-[#0E223D] hover:bg-[#16335A] text-white rounded-lg px-2.5 py-1.5 text-xs font-bold cursor-pointer">
                                        OK
                                      </SubmitButton>
                                    </form>

                                    <form action={deleteCourtReservation.bind(null, session.id)}>
                                      <input type="hidden" name="reservationId" value={res.id} />
                                      <SubmitButton pendingText="..." className="text-[#DC2626] hover:text-white bg-[#FEECEB] hover:bg-[#DC2626] p-1.5 rounded-lg transition-colors cursor-pointer" title="Supprimer ce terrain">
                                        <Trash2 size={15} />
                                      </SubmitButton>
                                    </form>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}

                          {(() => {
                            const lastRes = session.reservations && session.reservations.length > 0
                              ? session.reservations[session.reservations.length - 1]
                              : null;
                            const sessionTimeHHMM = new Date(session.date).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', hour12: false });
                            const defaultStartTime = lastRes?.startTime || (sessionTimeHHMM !== '01:01' && sessionTimeHHMM !== '00:00' ? sessionTimeHHMM : '18:30');
                            return (
                              <form
                                key={`res-form-${session.id}-${session.reservations?.length || 0}`}
                                action={createCourtReservation.bind(null, session.id)}
                                className="flex flex-col sm:flex-row items-end gap-2 bg-white p-3.5 rounded-xl border border-slate-200"
                              >
                                <div className="w-full sm:flex-[2] flex flex-col gap-1">
                                  <label className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider">Club</label>
                                  <select
                                    name="clubId"
                                    required
                                    defaultValue={lastRes?.clubId || ""}
                                    className="w-full p-2 rounded-lg border border-slate-200 text-xs font-bold text-[#0E223D] focus:outline-none focus:border-[#1C82C9] bg-[#F8FAFC]"
                                  >
                                    <option value="">Sélectionner...</option>
                                    {allClubs.map(c => (
                                      <option key={c.id} value={c.id}>{c.name}</option>
                                    ))}
                                  </select>
                                </div>
                                <div className="w-full sm:flex-1 flex flex-col gap-1">
                                  <label className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider">Piste / Court</label>
                                  <input type="text" name="name" required placeholder="Ex: T1" className="w-full p-2 rounded-lg border border-slate-200 text-xs font-bold text-[#0E223D] focus:outline-none focus:border-[#1C82C9] bg-[#F8FAFC]" />
                                </div>
                                <div className="w-full sm:w-24 flex flex-col gap-1">
                                  <label className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider">Heure</label>
                                  <input
                                    type="time"
                                    name="startTime"
                                    required
                                    defaultValue={defaultStartTime}
                                    className="w-full p-2 rounded-lg border border-slate-200 text-xs font-bold text-[#0E223D] focus:outline-none focus:border-[#1C82C9] bg-[#F8FAFC]"
                                  />
                                </div>
                                <SubmitButton pendingText="..." className="bg-[#0E223D] hover:bg-[#16335A] text-white font-extrabold px-4 py-2 text-xs rounded-lg w-full sm:w-auto h-[34px] inline-flex items-center justify-center gap-1 cursor-pointer">
                                  <Plus size={14} />
                                  <span>Ajouter</span>
                                </SubmitButton>
                              </form>
                            );
                          })()}
                        </div>
                      </details>
                    </div>

                    {/* Accordéon Journal d'activité */}
                    <div className="w-full mt-2.5">
                      <details className="group">
                        <summary className="flex cursor-pointer items-center justify-between font-bold text-xs sm:text-sm text-slate-600 bg-white/80 hover:bg-white border border-slate-200 px-4 py-2.5 rounded-xl transition-colors select-none list-none [&::-webkit-details-marker]:hidden">
                          <span className="inline-flex items-center gap-2">
                            <ClipboardList size={15} className="text-slate-400" />
                            <span>Journal d&apos;activité ({session.activityLogs?.length || 0} entrées)</span>
                          </span>
                          <ChevronDown size={17} className="text-slate-400 transition-transform group-open:rotate-180" />
                        </summary>
                        <div className="mt-2.5 bg-white border border-slate-200 rounded-xl p-4 text-xs sm:text-sm max-h-60 overflow-y-auto space-y-2">
                          {session.activityLogs && session.activityLogs.length > 0 ? (
                            session.activityLogs.map(log => (
                              <div key={log.id} className="flex gap-3 items-start border-b border-slate-100 pb-2 last:border-0 last:pb-0">
                                <span className="text-slate-500 min-w-[105px] whitespace-nowrap text-[11px] bg-[#F8FAFC] border border-slate-200 px-2 py-0.5 rounded font-mono tabular-nums">
                                  {log.createdAt.toLocaleString('fr-FR', { timeZone: 'Europe/Paris', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).replace(',', ' -')}
                                </span>
                                <span className="font-semibold text-[#0E223D]">{log.message}</span>
                              </div>
                            ))
                          ) : (
                            <p className="text-center text-slate-400 italic py-4">Le journal est vide.</p>
                          )}
                        </div>
                      </details>
                    </div>
                  </div>
                );
              })}

              {activeSessions.length === 0 && (
                <div className="text-center py-10 text-slate-500 bg-[#F8FAFC] rounded-2xl border-2 border-dashed border-slate-200 space-y-2">
                  <Inbox size={32} className="mx-auto text-slate-300" />
                  <p className="font-bold text-[#0E223D]">Aucune session en cours ou prévue.</p>
                  <p className="text-xs sm:text-sm">Cliquez sur &laquo; Créer nouvelle session &raquo; ci-dessus pour planifier le prochain dimanche.</p>
                </div>
              )}
            </div>
          </div>

          {/* Sessions clôturées (replié) */}
          {closedSessions.length > 0 && (
            <details className="group card-club p-5 sm:p-6 rounded-3xl">
              <summary className="flex cursor-pointer items-center justify-between gap-4 list-none select-none [&::-webkit-details-marker]:hidden">
                <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-[#0E223D] flex items-center gap-2.5">
                  <Archive size={20} className="text-[#1467A3]" />
                  <span>Sessions clôturées</span>
                  <span className="font-sans text-xs font-extrabold bg-[#E6F3FC] text-[#1467A3] border border-[#C3E1F7] px-2.5 py-0.5 rounded-full tabular-nums">
                    {closedSessions.length}
                  </span>
                </h2>
                <ChevronDown size={20} className="text-slate-400 transition-transform group-open:rotate-180" />
              </summary>

              <div className="mt-5 pt-4 border-t border-slate-100 space-y-4">
                <div className="flex justify-end">
                  <a href="/history" className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#1467A3] hover:text-white bg-[#E6F3FC] hover:bg-[#1467A3] border border-[#C3E1F7] py-2 px-4 rounded-xl transition-colors">
                    <span>Historique du Club</span>
                    <ArrowRight size={14} />
                  </a>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {closedSessions.map(session => {
                    const rawDate = new Date(session.date).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
                    return (
                      <div key={session.id} className="border border-slate-200 bg-[#F8FAFC] hover:bg-white rounded-2xl p-4 flex flex-col sm:flex-row gap-3 justify-between items-center transition-all">
                        <div>
                          <div className="font-extrabold text-base text-[#0E223D]">
                            {rawDate.charAt(0).toUpperCase() + rawDate.slice(1)}
                          </div>
                          <div className="text-[11px] text-slate-500 font-bold uppercase tracking-wider mt-0.5">
                            Session clôturée
                          </div>
                        </div>
                        <a href={`/session/${session.id}/results`} className="inline-flex items-center gap-1.5 text-[#D95B09] hover:text-white font-extrabold bg-white hover:bg-[#D95B09] px-4 py-2 rounded-xl text-xs border border-[#FED7BA] transition-colors">
                          <Trophy size={13} />
                          <span>Résultats</span>
                        </a>
                      </div>
                    );
                  })}
                </div>
              </div>
            </details>
          )}

          {/* Paramètres Globaux (replié) */}
          <details className="group card-club p-5 sm:p-6 rounded-3xl">
            <summary className="flex cursor-pointer items-center justify-between gap-4 list-none select-none [&::-webkit-details-marker]:hidden">
              <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-[#0E223D] flex items-center gap-2.5">
                <Settings size={20} className="text-[#1467A3]" />
                <span>Paramètres du Club</span>
              </h2>
              <ChevronDown size={20} className="text-slate-400 transition-transform group-open:rotate-180" />
            </summary>

            <form action={updateGlobalSettings} className="mt-5 pt-5 border-t border-slate-100">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-end bg-[#F8FAFC] p-5 rounded-2xl border border-slate-200">
                <div>
                  <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-2">
                    Durée standard des matchs (min)
                  </label>
                  <input
                    type="number"
                    name="matchDuration"
                    defaultValue={matchDuration}
                    min="1"
                    max="120"
                    required
                    className="w-full p-3 border border-slate-200 bg-white text-[#0E223D] rounded-xl focus:border-[#1C82C9] outline-none font-display font-extrabold text-2xl tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-2">
                    Verrouillage des désinscriptions
                  </label>
                  <div className="flex items-center gap-2">
                    <select
                      name="lockUnregisterDay"
                      defaultValue={settings?.lockUnregisterDay ?? 5}
                      className="flex-[2] min-w-0 p-3 border border-slate-200 bg-white text-[#0E223D] rounded-xl focus:border-[#1C82C9] outline-none font-bold text-sm"
                    >
                      <option value="1">Lundi</option>
                      <option value="2">Mardi</option>
                      <option value="3">Mercredi</option>
                      <option value="4">Jeudi</option>
                      <option value="5">Vendredi</option>
                      <option value="6">Samedi</option>
                      <option value="0">Dimanche</option>
                    </select>
                    <span className="font-bold text-slate-400 text-xs">à</span>
                    <input
                      type="time"
                      name="lockUnregisterTime"
                      defaultValue={settings?.lockUnregisterTime ?? "20:00"}
                      className="flex-1 min-w-0 p-3 border border-slate-200 bg-white text-[#0E223D] rounded-xl focus:border-[#1C82C9] outline-none font-bold text-sm"
                    />
                  </div>
                </div>

                <div className="w-full md:w-auto">
                  <SubmitButton pendingText="Sauvegarde..." className="bg-[#0E223D] hover:bg-[#16335A] text-white font-extrabold py-3.5 px-6 rounded-xl transition-colors shadow-sm whitespace-nowrap w-full cursor-pointer">
                    Enregistrer
                  </SubmitButton>
                </div>
              </div>
            </form>
          </details>

          {/* Gestion des Saisons (replié) */}
          <details className="group card-club p-5 sm:p-6 rounded-3xl">
            <summary className="flex cursor-pointer items-center justify-between gap-4 list-none select-none [&::-webkit-details-marker]:hidden">
              <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-[#0E223D] flex items-center gap-2.5">
                <Calendar size={20} className="text-[#D95B09]" />
                <span>Gestion des Saisons</span>
              </h2>
              <ChevronDown size={20} className="text-slate-400 transition-transform group-open:rotate-180" />
            </summary>

            <div className="mt-5 pt-5 border-t border-slate-100 flex flex-col gap-5">
              <form action={archiveSeason} className="flex flex-col gap-3 bg-[#FFF1E6] p-5 rounded-2xl border border-[#FED7BA]">
                <h3 className="font-display text-xl font-extrabold uppercase text-[#0E223D]">
                  1. Clôturer la saison en cours
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 font-medium">
                  Archive le classement final de la saison actuelle pour les joueurs ayant participé à plus de 10 sessions. Les points actuels ne seront pas effacés tout de suite.
                </p>
                <div className="mt-1">
                  <SubmitButton pendingText="Archivage..." className="bg-[#D95B09] hover:bg-[#B84A05] text-white font-extrabold py-2.5 px-5 rounded-xl transition-colors shadow-sm text-sm cursor-pointer">
                    Archiver le Classement Final
                  </SubmitButton>
                </div>
              </form>

              <form action={createSeason} className="flex flex-col gap-3 bg-[#F8FAFC] p-5 rounded-2xl border border-slate-200">
                <h3 className="font-display text-xl font-extrabold uppercase text-[#0E223D]">
                  2. Démarrer une Nouvelle Saison
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 font-medium">
                  Remet à zéro tous les points, matchs, tops et flops pour démarrer une nouvelle année sur de bonnes bases.
                </p>
                <div className="flex flex-col md:flex-row gap-4 w-full items-end mt-1">
                  <div className="flex-1 w-full">
                    <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-1.5">
                      Nom de la nouvelle saison
                    </label>
                    <input
                      type="text"
                      name="name"
                      placeholder="ex: Saison 2026-2027"
                      required
                      className="w-full p-3 border border-slate-200 bg-white text-[#0E223D] rounded-xl focus:border-[#1C82C9] outline-none font-bold text-sm"
                    />
                  </div>
                  <SubmitButton pendingText="Création..." className="bg-[#0E223D] hover:bg-[#16335A] text-white font-extrabold py-3 px-6 rounded-xl transition-colors shadow-sm whitespace-nowrap w-full md:w-auto text-sm cursor-pointer">
                    Démarrer la Saison
                  </SubmitButton>
                </div>
                <p className="text-xs text-slate-500 italic">
                  Attention : démarrer une nouvelle saison désactivera l&apos;ancienne. Le Dashboard basculera automatiquement sur la nouvelle.
                </p>
              </form>
            </div>
          </details>
        </div>
      )}
    </div>
  );
}
