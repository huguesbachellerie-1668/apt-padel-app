import { getSessionUser } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { redirect } from "next/navigation";
import { createSeason, archiveSeason, createSession, updateSessionStatus, generatePools, finishSessionAndCalculatePoints, reopenSession, deleteSession, updateSessionCourtsAction, updateGlobalSettings, createCourtReservation, deleteCourtReservation, updateReservationDefaultLevel, toggleSessionTournamentAction } from "./actions";
import SubmitButton from "@/components/SubmitButton";
import DeleteSessionButton from "./DeleteSessionButton";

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

  const settings = await prisma.settings.findUnique({ where: { id: 'global' } });
  const allClubs = await prisma.club.findMany({ orderBy: { name: 'asc' } });
  const matchDuration = settings?.matchDuration || 25;

  return (
    <div className="space-y-8 max-w-6xl mx-auto pb-10">
      {resolvedSearchParams?.success === 'archived' && (
        <div className="bg-green-50 border-l-4 border-green-500 p-4 mb-6 rounded-r-lg shadow-sm">
          <div className="flex">
            <div className="flex-shrink-0">
              <span className="text-green-500 text-xl">✅</span>
            </div>
            <div className="ml-3">
              <p className="text-sm text-green-700 font-bold">
                Le classement de la saison en cours a été archivé avec succès !
              </p>
              <p className="text-xs text-green-600 mt-1">
                Le meilleur joueur (plus de 30 matchs) a reçu une étoile ⭐. Vous pouvez maintenant démarrer la nouvelle saison pour remettre les compteurs à zéro.
              </p>
            </div>
          </div>
        </div>
      )}
      <div className="flex justify-between items-end mb-6">
        <div>
          <h1 className="text-3xl font-black text-club-green flex items-center gap-3">
            <span className="text-4xl">⚙️</span> Administration Board APT
          </h1>
          <p className="text-gray-500 mt-2 font-medium">Interface centralisée de gestion du club APT</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white p-6 md:p-8 rounded-3xl shadow-sm border border-gray-100 flex flex-col justify-between">
          <div>
            <h2 className="text-2xl font-bold text-gray-800 mb-2 flex items-center gap-2">
              👥 Joueurs
            </h2>
            <p className="text-gray-500 mb-5 font-medium">Ajouter de nouveaux membres, éditer leurs rôles ou informations.</p>
          </div>
          <a href="/admin/joueurs" className="inline-flex bg-gray-800 text-white font-bold py-3 px-6 rounded-2xl hover:bg-gray-900 transition-colors shadow-sm border-b-4 border-gray-950 items-center justify-center gap-2 text-sm w-fit">
            <span>Ouvrir l'annuaire 👉</span>
          </a>
        </div>

        <div className="bg-white p-6 md:p-8 rounded-3xl shadow-sm border border-gray-100 flex flex-col justify-between">
          <div>
            <h2 className="text-2xl font-bold text-gray-800 mb-2 flex items-center gap-2">
              🏟️ Clubs de Padel
            </h2>
            <p className="text-gray-500 mb-5 font-medium">Gérez le dictionnaire des lieux (noms, adresses) pour réserver les terrains plus tard.</p>
          </div>
          <a href="/admin/clubs" className="inline-flex bg-gray-800 text-white font-bold py-3 px-6 rounded-2xl hover:bg-gray-900 transition-colors shadow-sm border-b-4 border-gray-950 items-center justify-center gap-2 text-sm w-fit">
            <span>Gérer les Clubs 👉</span>
          </a>
        </div>

        <div className="bg-white p-6 md:p-8 rounded-3xl shadow-sm border border-orange-100 flex flex-col justify-between">
          <div>
            <h2 className="text-2xl font-bold text-gray-800 mb-2 flex items-center gap-2">
              📢 Communication
            </h2>
            <p className="text-gray-500 mb-5 font-medium">Pilotez la page Le Club : publiez des News, présentez vos Sponsors ou la Boutique.</p>
          </div>
          <a href="/admin/communication" className="inline-flex bg-orange-600 text-white font-bold py-3 px-6 rounded-2xl hover:bg-orange-700 transition-colors shadow-sm border-b-4 border-orange-800 active:border-b-0 active:mt-[4px] items-center justify-center gap-2 text-sm w-fit">
            <span>Gérer la vitrine 👉</span>
          </a>
        </div>

        <div className="bg-white p-6 md:p-8 rounded-3xl shadow-sm border border-emerald-100 flex flex-col justify-between">
          <div>
            <h2 className="text-2xl font-bold text-gray-800 mb-2 flex items-center gap-2">
              🎾 Simulateur Classique
            </h2>
            <p className="text-gray-500 mb-5 font-medium">Simulez la composition des poules classiques, les retours de blessure, les matchs et les résultats sans toucher à la base.</p>
          </div>
          <a href="/admin/simulateur" className="inline-flex bg-club-green text-white font-bold py-3 px-6 rounded-2xl hover:bg-emerald-800 transition-colors shadow-sm border-b-4 border-emerald-950 active:border-b-0 active:mt-[4px] items-center justify-center gap-2 text-sm w-fit">
            <span>Ouvrir le simulateur 👉</span>
          </a>
        </div>

        <div className="bg-white p-6 md:p-8 rounded-3xl shadow-sm border border-blue-100 flex flex-col justify-between">
          <div>
            <h2 className="text-2xl font-bold text-gray-800 mb-2 flex items-center gap-2">
              🏆 Simulateur Tournoi
            </h2>
            <p className="text-gray-500 mb-5 font-medium">Testez le format Tournoi à paires fixes (Méga Poules 2 par 2) et simulez les rotations et points.</p>
          </div>
          <a href="/admin/tournoi" className="inline-flex bg-blue-700 text-white font-bold py-3 px-6 rounded-2xl hover:bg-blue-800 transition-colors shadow-sm border-b-4 border-blue-950 active:border-b-0 active:mt-[4px] items-center justify-center gap-2 text-sm w-fit">
            <span>Ouvrir le simulateur 👉</span>
          </a>
        </div>
      </div>

      {!activeSeason ? (
        <div className="bg-white p-8 rounded-3xl shadow-lg border-2 border-orange-500 text-center max-w-2xl mx-auto mt-10">
          <div className="text-6xl mb-6">🏆</div>
          <h2 className="text-2xl font-black text-orange-800 mb-4">Lancement d'une nouvelle saison</h2>
          <p className="text-gray-600 mb-8">Pour organiser des matchs, vous devez d'abord initialiser une saison active (ex: Saison 2026-2027).</p>
          <form action={createSeason} className="flex flex-col gap-4 max-w-md mx-auto">
            <input name="name" type="text" placeholder="Ex: Saison 2026-2027" className="border-2 border-gray-200 p-3 rounded-xl focus:border-orange-500 focus:outline-none" required />
            <SubmitButton pendingText="Démarrage..." className="bg-orange-500 text-white px-6 py-3 rounded-xl font-bold hover:bg-orange-600 shadow-md transition-transform hover:scale-105">
              Démarrer la saison
            </SubmitButton>
          </form>
        </div>
      ) : (
        <div className="space-y-8">
          {/* Season Info */}
          <div className="bg-gradient-to-r from-club-green to-emerald-800 p-6 rounded-3xl shadow-lg flex justify-between items-center text-white">
            <div>
              <p className="text-green-100 text-sm font-bold uppercase tracking-wider mb-1">Saison Active</p>
              <h2 className="text-3xl font-black">{activeSeason.name}</h2>
              <p className="text-sm mt-2 text-blue-100">Démarrée le {activeSeason.startDate.toLocaleDateString('fr-FR')}</p>
            </div>
            <div className="text-right">
              <div className="text-4xl font-black text-orange-500">{sessions.length}</div>
              <div className="text-sm text-green-100 font-medium">Session(s)</div>
            </div>
          </div>

          {/* Sessions Management */}
          <div className="bg-white p-8 rounded-3xl shadow-sm border border-gray-100">
            <h2 className="text-2xl font-bold text-gray-800 mb-6 flex items-center gap-2">
              📅 Gestion des Sessions
            </h2>
            
            <form action={createSession} className="flex flex-wrap gap-4 mb-8 bg-slate-50/50 p-6 rounded-2xl border border-slate-200 items-end">
              <input type="hidden" name="seasonId" value={activeSeason.id} />
              <div className="flex-1 flex flex-col sm:flex-row gap-4 min-w-[250px] bg-white p-3 rounded-2xl border border-slate-200/50 shadow-[inset_0_2px_4px_rgba(0,0,0,0.02)]">
                <div className="flex-1">
                  <label className="text-xs font-black text-club-green uppercase tracking-widest block mb-2 px-1">📅 Date</label>
                  <input name="date_part" type="date" className="border-2 border-gray-100 bg-gray-50 p-2.5 rounded-xl w-full text-gray-800 font-bold focus:bg-white focus:border-blue-500 transition-colors" required />
                </div>
                <div className="flex-1">
                  <label className="text-xs font-black text-club-green uppercase tracking-widest block mb-2 px-1">🕒 Heure</label>
                  <input name="time_part" type="time" defaultValue="18:30" className="border-2 border-gray-100 bg-gray-50 p-2.5 rounded-xl w-full text-gray-800 font-bold focus:bg-white focus:border-blue-500 transition-colors" required />
                </div>
              </div>
              <div className="w-[140px]">
                <label className="block text-sm font-bold text-club-green mb-2">Terrains</label>
                <input name="courts" type="number" min="1" max="20" defaultValue="1" className="border-2 border-gray-200 p-3 rounded-xl w-full text-gray-700 bg-white focus:border-blue-500 focus:ring-0" required />
              </div>
              <label className="flex items-center gap-2.5 bg-blue-50 hover:bg-blue-100/70 transition-colors border-2 border-blue-200 px-4 py-3 rounded-xl cursor-pointer select-none">
                <input type="checkbox" name="isTournament" value="true" className="w-5 h-5 text-blue-700 rounded focus:ring-blue-500" />
                <div className="flex flex-col">
                  <span className="text-xs font-black text-blue-800 uppercase tracking-wider">🏆 Mode Tournoi</span>
                  <span className="text-[10px] font-bold text-blue-600">Paires fixes (poules 2 par 2)</span>
                </div>
              </label>
              <SubmitButton pendingText="Création..." className="bg-club-green text-white px-6 py-3 rounded-xl font-bold hover:bg-emerald-700 shadow-md transition-colors whitespace-nowrap">
                + Créer la session
              </SubmitButton>
            </form>

            <div className="space-y-4">
              {activeSessions.map(session => (
                <div key={session.id} className={`border-2 rounded-2xl p-6 flex flex-col w-full transition-all ${
                  session.status === 'PREVUE' ? 'border-gray-200 bg-gray-50' : 
                  session.status === 'INSCRIPTIONS_OUVERTES' ? (session.isTournament ? 'border-blue-400 bg-blue-50/60 shadow-md transform scale-[1.01]' : 'border-green-400 bg-green-50 shadow-md transform scale-[1.01]') : 
                  session.status === 'POULES_GENEREES' ? 'border-orange-400 bg-orange-50' : 
                  session.status === 'POULES_EN_ATTENTE' ? 'border-red-400 bg-red-50 shadow-md animate-pulse' : 
                  'border-gray-100 opacity-70'
                }`}>
                  {/* Ligne du haut : Infos & Boutons d'action */}
                  <div className="flex flex-col sm:flex-row gap-4 justify-between items-center w-full">
                  <div>
                    <div className="font-black text-xl text-gray-800 flex flex-wrap items-center gap-2">
                      <span>
                        {(() => {
                          const dateStr = new Date(session.date).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
                          const earliestResTime = session.reservations && session.reservations.length > 0
                            ? [...session.reservations].map(r => r.startTime).filter(Boolean).sort()[0]
                            : null;
                          const timeStr = earliestResTime
                            ? earliestResTime.replace(':', 'h')
                            : new Date(session.date).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }).replace(':', 'h');
                          return `${dateStr} à ${timeStr}`;
                        })()}
                      </span>
                      {session.isTournament && (
                        <span className="bg-blue-700 text-white text-xs font-black px-2.5 py-1 rounded-full uppercase tracking-wider shadow-sm">
                          🏆 Tournoi (Paires Fixes)
                        </span>
                      )}
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-3">
                      <span className="text-sm text-gray-500 font-medium">Statut actuel :</span>
                      <a href={`/session/${session.id}`} className={`px-5 py-3 text-sm font-bold rounded-xl shadow-sm hover:scale-[1.02] hover:shadow-md transition-all inline-flex items-center justify-center ${
                        session.status === 'PREVUE' ? 'bg-gray-200 text-gray-700' : 
                        session.status === 'INSCRIPTIONS_OUVERTES' ? 'bg-green-500 text-white animate-pulse' : 
                        session.status === 'POULES_GENEREES' ? 'bg-orange-500 text-white' : 
                        session.status === 'POULES_EN_ATTENTE' ? 'bg-red-600 text-white animate-pulse' : 
                        'bg-slate-100 text-emerald-800'
                      }`}>
                        {session.status.replace('_', ' ')} 🔗
                      </a>
                      {(session.status === 'PREVUE' || session.status === 'INSCRIPTIONS_OUVERTES') && (
                        <form action={toggleSessionTournamentAction.bind(null, session.id, !session.isTournament)}>
                          <SubmitButton pendingText="..." className={`px-5 py-3 text-sm font-bold rounded-xl shadow-sm border transition-all ${
                            session.isTournament
                              ? 'bg-white text-gray-700 border-gray-300 hover:bg-gray-100'
                              : 'bg-blue-600 text-white border-blue-700 hover:bg-blue-700'
                          }`}>
                            {session.isTournament ? 'Passer en Session Classique 🎾' : 'Passer en Mode Tournoi 🏆'}
                          </SubmitButton>
                        </form>
                      )}
                    </div>
                  </div>
                  
                  <div className="flex flex-wrap gap-2 w-full sm:w-auto">
                    {session.status === 'PREVUE' && (
                      <form action={updateSessionStatus.bind(null, session.id, 'INSCRIPTIONS_OUVERTES')} className="w-full sm:w-auto">
                        <SubmitButton pendingText="Ouverture..." className="w-full bg-green-500 text-white px-5 py-3 rounded-xl text-sm font-bold shadow-sm hover:bg-green-600 transition-colors">
                          Ouvrir Inscriptions 🟢
                        </SubmitButton>
                      </form>
                    )}
                    {session.status === 'INSCRIPTIONS_OUVERTES' && (
                      <div className="flex flex-col gap-2 w-full sm:w-auto">
                        <form action={updateSessionCourtsAction} className="flex items-center gap-2 bg-slate-50 p-2 rounded-xl border border-slate-200">
                           <input type="hidden" name="sessionId" value={session.id} />
                           <div>
                             <label className="text-xs font-bold text-emerald-800 block mb-1">✏️ Terrains</label>
                             <input name="courts" type="number" min="1" max="20" defaultValue={session.courts > 0 ? session.courts : 1} className="w-20 p-2 border border-blue-300 rounded-lg text-sm font-bold text-center" />
                           </div>
                           <SubmitButton pendingText="Sauvegarde..." className="bg-club-green text-white px-4 py-2 rounded-xl text-xs font-bold shadow-sm hover:bg-emerald-700 transition-colors h-full">
                             Sauver 💾
                           </SubmitButton>
                        </form>

                        <form action={generatePools} className="flex items-center gap-2 bg-orange-50 p-2 rounded-xl border border-orange-200">
                          <input type="hidden" name="sessionId" value={session.id} />
                          <input type="hidden" name="courtsCount" value={session.courts > 0 ? session.courts : 1} />
                          <SubmitButton pendingText="Génération..." className="w-full bg-orange-500 text-white px-5 py-3 rounded-xl text-sm font-bold shadow-sm hover:bg-orange-600 transition-colors h-full whitespace-nowrap">
                            Générer les Poules 🎲
                          </SubmitButton>
                        </form>
                      </div>
                    )}
                    {session.status === 'POULES_GENEREES' && (
                      <div className="flex flex-col gap-2 w-full sm:w-auto">
                        <form action={reopenSession.bind(null, session.id)}>
                          <SubmitButton pendingText="Annulation..." className="w-full bg-red-500 text-white px-5 py-3 rounded-xl text-sm font-bold shadow-sm hover:bg-red-600 transition-colors">
                            Annuler les Poules ⏪
                          </SubmitButton>
                        </form>
                        <form action={finishSessionAndCalculatePoints.bind(null, session.id)} className="flex flex-col gap-2">
                          <label className="flex items-center gap-2 cursor-pointer bg-white p-2 rounded-lg border border-gray-200 shadow-sm">
                            <input type="checkbox" name="countPoints" value="true" defaultChecked className="w-4 h-4 text-club-green" />
                            <span className="text-[10px] font-bold text-gray-700 leading-tight">Comptabiliser pour le classement général</span>
                          </label>
                          <SubmitButton pendingText="Fermeture..." className="w-full bg-club-green text-white px-5 py-3 rounded-xl text-sm font-bold shadow-sm hover:bg-emerald-700 transition-colors">
                            Terminer session 🏁
                          </SubmitButton>
                        </form>
                      </div>
                    )}
                    {session.status === 'POULES_EN_ATTENTE' && (
                      <div className="flex flex-col gap-2 w-full sm:w-auto">
                        <form action={generatePools} className="flex items-center gap-2 bg-red-100 p-2 rounded-xl border border-red-300">
                          <input type="hidden" name="sessionId" value={session.id} />
                          <input type="hidden" name="courtsCount" value={session.courts > 0 ? session.courts : 1} />
                          <SubmitButton pendingText="Recalcul..." className="w-full bg-red-600 text-white px-5 py-3 rounded-xl text-sm font-bold shadow-sm hover:bg-red-700 transition-colors h-full whitespace-nowrap">
                            Recalculer les Poules 🎲
                          </SubmitButton>
                        </form>
                      </div>
                    )}
                    <div className="flex flex-col gap-2 w-full sm:w-auto ml-auto">
                      <form action={deleteSession.bind(null, session.id)}>
                        <DeleteSessionButton />
                      </form>
                    </div>
                  </div>
                  </div>
                  
                  {/* Gestion des Terrains Accordion */}
                  <div className="w-full mt-6 pt-4 border-t border-gray-100">
                    <details className="group" open>
                      <summary className="flex cursor-pointer items-center justify-between font-bold text-sm text-indigo-800 bg-slate-100 hover:bg-indigo-100 p-3 rounded-xl transition-colors select-none">
                        <span>🏟️ Terrains assignés & Poules par défaut ({session.reservations?.length || 0})</span>
                        <span className="transition transform group-open:rotate-180">
                          <svg fill="none" height="20" shapeRendering="geometricPrecision" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" viewBox="0 0 24 24" width="20"><path d="M6 9l6 6 6-6"></path></svg>
                        </span>
                      </summary>
                      <div className="mt-4 px-1">
                        {session.reservations && session.reservations.length > 0 && (
                          <div className="mb-4 flex flex-col gap-2">
                            {session.reservations.map(res => (
                              <div key={res.id} className="flex flex-col sm:flex-row justify-between sm:items-center bg-white p-3 rounded-xl border border-indigo-100 shadow-sm gap-3">
                                <div className="flex flex-col">
                                  <span className="font-bold text-indigo-900">{res.club.name} - {res.name}</span>
                                  <span className="text-xs text-gray-500">{res.club.city} | Heure: <strong className="text-slate-800">{res.startTime}</strong></span>
                                </div>
                                
                                <div className="flex items-center gap-2 self-end sm:self-auto">
                                  <form action={updateReservationDefaultLevel.bind(null, res.id)} className="flex items-center gap-1">
                                    <select name="defaultPoolLevel" defaultValue={res.defaultPoolLevel || ""} className="p-1.5 rounded-lg border border-indigo-200 text-xs font-bold text-indigo-800 bg-slate-100 focus:outline-none focus:ring-1 focus:ring-indigo-500">
                                      <option value="">-- Générique --</option>
                                      {[...Array(12)].map((_, i) => (
                                        <option key={i+1} value={i+1}>Poule {i+1}</option>
                                      ))}
                                    </select>
                                    <SubmitButton pendingText="..." className="bg-slate-800 text-white rounded px-2 py-1.5 text-xs font-bold hover:bg-slate-700">OK</SubmitButton>
                                  </form>
                                  
                                  <form action={deleteCourtReservation.bind(null, session.id)}>
                                    <input type="hidden" name="reservationId" value={res.id} />
                                    <SubmitButton pendingText="..." className="text-red-500 hover:text-white font-bold bg-red-50 hover:bg-red-500 p-1.5 rounded-lg transition-colors">
                                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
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
                              className="flex flex-col sm:flex-row items-end gap-2 bg-gray-50/50 p-3 rounded-xl border border-gray-100"
                            >
                              <div className="w-full sm:flex-[2] flex flex-col gap-1">
                                <label className="text-[10px] font-bold text-gray-500 uppercase">Club</label>
                                <select
                                  name="clubId"
                                  required
                                  defaultValue={lastRes?.clubId || ""}
                                  className="w-full p-2 rounded-lg border border-gray-200 text-xs focus:outline-none bg-white"
                                >
                                  <option value="">Sélectionner...</option>
                                  {allClubs.map(c => (
                                    <option key={c.id} value={c.id}>{c.name}</option>
                                  ))}
                                </select>
                              </div>
                              <div className="w-full sm:flex-1 flex flex-col gap-1">
                                <label className="text-[10px] font-bold text-gray-500 uppercase">Piste</label>
                                <input type="text" name="name" required placeholder="Ex: T1" className="w-full p-2 rounded-lg border border-gray-200 text-xs focus:outline-none bg-white" />
                              </div>
                              <div className="w-full sm:w-20 flex flex-col gap-1">
                                <label className="text-[10px] font-bold text-gray-500 uppercase">Heure</label>
                                <input
                                  type="time"
                                  name="startTime"
                                  required
                                  defaultValue={defaultStartTime}
                                  className="w-full p-2 rounded-lg border border-gray-200 text-xs font-bold focus:outline-none bg-white"
                                />
                              </div>
                              <SubmitButton pendingText="..." className="bg-gray-800 hover:bg-gray-900 text-white font-bold p-2 text-xs rounded-lg w-full sm:w-auto h-[34px]">
                                +
                              </SubmitButton>
                            </form>
                          );
                        })()}
                      </div>
                    </details>
                  </div>

                  {/* Activity Log Accordion */}
                  <div className="w-full mt-4 pt-4 border-t border-gray-100">
                    <details className="group">
                      <summary className="flex cursor-pointer items-center justify-between font-bold text-sm text-gray-500 bg-gray-100/50 hover:bg-gray-100 p-3 rounded-xl transition-colors select-none">
                        <span>📝 Journal d'activité ({session.activityLogs?.length || 0} entrées)</span>
                        <span className="transition transform group-open:rotate-180">
                          <svg fill="none" height="20" shapeRendering="geometricPrecision" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" viewBox="0 0 24 24" width="20"><path d="M6 9l6 6 6-6"></path></svg>
                        </span>
                      </summary>
                      <div className="mt-3 bg-white border border-gray-100 rounded-xl p-4 text-sm max-h-60 overflow-y-auto space-y-2">
                        {session.activityLogs && session.activityLogs.length > 0 ? (
                          session.activityLogs.map(log => (
                            <div key={log.id} className="flex gap-3 items-start border-b border-gray-50 pb-2 last:border-0 last:pb-0">
                              <span className="text-gray-400 min-w-[110px] whitespace-nowrap text-xs mt-0.5 bg-gray-50 px-2 py-0.5 rounded font-mono">
                                {log.createdAt.toLocaleString('fr-FR', { timeZone: 'Europe/Paris', day: '2-digit', month: '2-digit', hour: '2-digit', minute:'2-digit' }).replace(',', ' -')}
                              </span>
                              <span className="font-bold text-gray-700">{log.message}</span>
                            </div>
                          ))
                        ) : (
                          <p className="text-center text-gray-400 italic py-4">Le journal est complètement vide.</p>
                        )}
                      </div>
                    </details>
                  </div>
                </div>
              ))}
              {activeSessions.length === 0 && (
                <div className="text-center py-10 text-gray-500 bg-gray-50 rounded-2xl border-2 border-dashed border-gray-200">
                  <div className="text-4xl mb-3">🕸️</div>
                  <p className="font-medium">Aucune session en cours ou prévue.</p>
                  <p className="text-sm">Utilisez le formulaire ci-dessus pour planifier le prochain dimanche !</p>
                </div>
              )}
            </div>
          </div>

          {closedSessions.length > 0 && (
          <div className="bg-gray-50 p-8 rounded-3xl shadow-sm border border-gray-200 opacity-90 hover:opacity-100 transition-opacity">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-bold text-gray-700 flex items-center gap-2">
                🗄️ Sessions clôturées
              </h2>
              <a href="/history" className="text-sm font-bold text-indigo-700 hover:text-indigo-900 bg-indigo-100 hover:bg-indigo-200 border border-indigo-200 py-2 px-4 rounded-xl transition-colors">
                 Historique du Club 👉
              </a>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {closedSessions.map(session => (
                <div key={session.id} className="border-2 border-gray-200 bg-white rounded-2xl p-5 flex flex-col sm:flex-row gap-4 justify-between items-center opacity-80 hover:opacity-100 transition-opacity shadow-sm">
                  <div>
                    <div className="font-black text-lg text-gray-800">
                      {new Date(session.date).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}
                    </div>
                    <div className="text-xs text-gray-500 font-bold bg-gray-100 px-2 py-0.5 rounded inline-block mt-1">Session {session.status.toLowerCase()}</div>
                  </div>
                  <a href={`/session/${session.id}/results`} className="text-club-clay font-bold bg-slate-50 px-4 py-2 rounded-xl text-sm border border-club-clay hover:bg-orange-700 transition-colors shadow-sm">
                     Résultats 🏆
                  </a>
                </div>
              ))}
            </div>
          </div>
          )}

          {/* Paramètres Globaux */}
          <div className="bg-white p-8 rounded-3xl shadow-sm border border-gray-100">
            <h2 className="text-xl font-bold text-gray-800 mb-6 flex items-center gap-2">
              ⚙️ Paramètres du Club
            </h2>
            <form action={updateGlobalSettings} className="flex flex-col gap-6 bg-gray-50 p-6 rounded-2xl border border-gray-200">
              
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full items-end">
                <div className="flex-1 w-full">
                  <label className="block text-sm font-bold text-gray-700 mb-2">Durée standard des matchs (min)</label>
                  <input type="number" name="matchDuration" defaultValue={matchDuration} min="1" max="120" required className="w-full p-4 border border-gray-300 bg-white text-gray-900 rounded-xl focus:ring-4 focus:ring-blue-100 outline-none transition-all font-black text-xl" />
                </div>
                
                <div className="flex-1 w-full border-l border-gray-200 pl-6 hidden md:block">
                  <label className="block text-sm font-bold text-gray-700 mb-2 whitespace-nowrap">Verrouillage des désinscriptions</label>
                  <div className="flex items-center gap-2">
                    <select name="lockUnregisterDay" defaultValue={settings?.lockUnregisterDay ?? 5} className="flex-[2] min-w-0 p-4 border border-gray-300 bg-white text-gray-900 rounded-xl focus:ring-4 focus:ring-blue-100 outline-none font-bold text-md">
                      <option value="1">Lundi</option>
                      <option value="2">Mardi</option>
                      <option value="3">Mercredi</option>
                      <option value="4">Jeudi</option>
                      <option value="5">Vendredi</option>
                      <option value="6">Samedi</option>
                      <option value="0">Dimanche</option>
                    </select>
                    <span className="font-medium text-gray-500">à</span>
                    <input type="time" name="lockUnregisterTime" defaultValue={settings?.lockUnregisterTime ?? "20:00"} className="flex-1 min-w-0 p-4 border border-gray-300 bg-white text-gray-900 rounded-xl focus:ring-4 focus:ring-blue-100 outline-none font-bold text-md" />
                  </div>
                </div>

                {/* Mobile version */}
                <div className="flex-1 w-full md:hidden">
                  <label className="block text-sm font-bold text-gray-700 mb-2">Verrouillage désinscriptions</label>
                  <div className="flex items-center gap-2">
                    <select name="lockUnregisterDay" defaultValue={settings?.lockUnregisterDay ?? 5} className="flex-[2] min-w-0 p-4 border border-gray-300 bg-white text-gray-900 rounded-xl focus:ring-4 focus:ring-blue-100 outline-none font-bold text-md">
                      <option value="1">Lundi</option>
                      <option value="2">Mardi</option>
                      <option value="3">Mercredi</option>
                      <option value="4">Jeudi</option>
                      <option value="5">Vendredi</option>
                      <option value="6">Samedi</option>
                      <option value="0">Dimanche</option>
                    </select>
                    <span className="font-medium text-gray-500">à</span>
                    <input type="time" name="lockUnregisterTime" defaultValue={settings?.lockUnregisterTime ?? "20:00"} className="flex-1 min-w-0 p-4 border border-gray-300 bg-white text-gray-900 rounded-xl focus:ring-4 focus:ring-blue-100 outline-none font-bold text-md" />
                  </div>
                </div>

                <div className="w-full md:w-auto self-end mt-4 md:mt-0">
                  <SubmitButton pendingText="Sauvegarde..." className="bg-club-green text-white font-bold py-4 px-8 rounded-xl hover:bg-emerald-800 transition-colors shadow-sm whitespace-nowrap w-full">
                    Enregistrer
                  </SubmitButton>
                </div>
              </div>
            </form>
          </div>
          
          {/* Gestion des Saisons */}
          <div className="bg-white p-8 rounded-3xl shadow-sm border border-gray-100">
            <h2 className="text-xl font-bold text-gray-800 mb-6 flex items-center gap-2">
              📅 Gestion des Saisons
            </h2>
            
            <div className="flex flex-col gap-6">
              {/* Clôture de la saison en cours */}
              <form action={archiveSeason} className="flex flex-col gap-4 bg-orange-50 p-6 rounded-2xl border border-orange-200">
                <h3 className="text-lg font-bold text-orange-800">1. Clôturer la saison en cours</h3>
                <p className="text-sm text-gray-600">Archive le classement final de la saison actuelle pour les joueurs ayant participé à plus de 10 sessions. Les points actuels ne seront pas effacés tout de suite.</p>
                <div className="w-full md:w-auto mt-2">
                  <SubmitButton pendingText="Archivage..." className="bg-orange-600 text-white font-bold py-3 px-6 rounded-xl hover:bg-orange-700 transition-colors shadow-sm whitespace-nowrap">
                    Archiver le Classement Final
                  </SubmitButton>
                </div>
              </form>

              {/* Démarrage nouvelle saison */}
              <form action={createSeason} className="flex flex-col gap-4 bg-gray-50 p-6 rounded-2xl border border-gray-200">
                <h3 className="text-lg font-bold text-gray-800">2. Démarrer une Nouvelle Saison</h3>
                <p className="text-sm text-gray-600">Remet à zéro tous les points, matchs, tops et flops pour démarrer une nouvelle année sur de bonnes bases.</p>
                <div className="flex flex-col md:flex-row gap-6 w-full items-end mt-2">
                  <div className="flex-1 w-full">
                    <label className="block text-sm font-bold text-gray-700 mb-2">Nom de la nouvelle saison</label>
                    <input type="text" name="name" placeholder="ex: Saison 2026-2027" required className="w-full p-4 border border-gray-300 bg-white text-gray-900 rounded-xl focus:ring-4 focus:ring-blue-100 outline-none transition-all font-bold" />
                  </div>
                  <div className="w-full md:w-auto mt-4 md:mt-0">
                    <SubmitButton pendingText="Création..." className="bg-club-green text-white font-bold py-4 px-8 rounded-xl hover:bg-emerald-700 transition-colors shadow-sm whitespace-nowrap w-full">
                      Démarrer la Saison
                    </SubmitButton>
                  </div>
                </div>
                <p className="text-xs text-gray-500 italic mt-2">Attention : démarrer une nouvelle saison désactivera l'ancienne. Le Dashboard basculera automatiquement sur la nouvelle.</p>
              </form>
            </div>
          </div>

        </div>
      )}
    </div>
  );
}
