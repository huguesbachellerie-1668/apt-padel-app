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
          orderBy: { createdAt: 'asc' } // Tri chronologique par défaut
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

  if (!session) return <div className="text-center p-10 font-bold text-gray-500">Session introuvable</div>;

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
    lastSession.pools.forEach(p => p.players.forEach(pp => lastSessionUserIds.add(pp.userId)));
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

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-20">
      <div className="flex flex-col md:flex-row justify-between md:items-end gap-4 mb-6">
        <div>
          <BackButton fallback="/" />
          <h1 className={`text-3xl font-black flex flex-wrap items-center gap-3 ${session.isTournament ? 'text-blue-800' : 'text-club-green'}`}>
            <span className="text-4xl">{session.isTournament ? '🏆' : '📅'}</span>
            <span>{session.isTournament ? 'Détails Session — Mode Tournoi' : 'Détails Session'}</span>
            {session.isTournament && (
              <span className="bg-blue-100 text-blue-800 border border-blue-200 text-xs font-black px-3 py-1 rounded-full uppercase tracking-wider">
                Paires Fixes (Poules 2 par 2)
              </span>
            )}
          </h1>
          <p className="text-gray-500 mt-2 font-medium capitalize">
            {new Date(session.date).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Paris' })}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className={`${session.isTournament ? 'bg-blue-50 border-blue-200' : 'bg-slate-50 border-slate-200'} p-4 rounded-2xl border flex flex-col items-center text-center`}>
           <span className={`text-sm font-bold mb-1 ${session.isTournament ? 'text-blue-700' : 'text-club-green'}`}>Terrains Ouverts</span>
           <span className={`text-3xl font-black ${session.isTournament ? 'text-blue-900' : 'text-club-green'}`}>{session.courts}</span>
        </div>
        <div className={`${session.isTournament ? 'bg-indigo-50 border-indigo-100' : 'bg-green-50 border-green-100'} p-4 rounded-2xl border flex flex-col items-center text-center`}>
           <span className={`text-sm font-bold mb-1 ${session.isTournament ? 'text-indigo-600' : 'text-green-600'}`}>Places Totales</span>
           <span className={`text-3xl font-black ${session.isTournament ? 'text-indigo-900' : 'text-green-900'}`}>{totalPlaces}</span>
        </div>
        <div className="bg-orange-50 p-4 rounded-2xl border border-orange-100 flex flex-col items-center text-center">
           <span className="text-sm font-bold text-orange-600 mb-1">Inscrits</span>
           <span className="text-3xl font-black text-orange-900">{registeredCount}</span>
        </div>
        {totalPlaces > 0 && (
          <div className={`${placesLeft > 0 ? 'bg-cyan-50 border-cyan-100 text-cyan-900' : 'bg-red-50 border-red-100 text-red-900'} p-4 rounded-2xl border flex flex-col items-center text-center`}>
             <span className={`text-sm font-bold mb-1 ${placesLeft > 0 ? 'text-cyan-600' : 'text-red-600'}`}>
                {placesLeft > 0 ? 'Places Dispos' : 'Remplaçants'}
             </span>
             <span className="text-3xl font-black">{placesLeft > 0 ? placesLeft : waitlistCount}</span>
          </div>
        )}
      </div>

      {session.status === 'POULES_EN_ATTENTE' && (
        <div className="mt-8 bg-red-50 border-2 border-red-500 rounded-3xl p-8 text-center text-red-700 shadow-sm relative overflow-hidden">
           <div className="text-4xl mb-4 animate-bounce">🚨</div>
           <h2 className="text-2xl font-black mb-2">NOUVELLES POULES EN ATTENTE</h2>
           <p className="font-bold mb-1">Un ou plusieurs joueurs se sont désinscrits à la dernière minute.</p>
           <p className="text-red-600">Les anciennes poules sont obsolètes. Elles seront recalculées par l'équipe d'organisation au plus vite.</p>
        </div>
      )}

      {(session.status === 'POULES_GENEREES' || session.status === 'TERMINEE') && session.pools && session.pools.length > 0 && (
        <div className="mt-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-6 gap-4">
            <h2 className={`text-2xl font-black flex items-center gap-3 ${session.isTournament ? 'text-blue-800' : 'text-club-green'}`}>
              <span className="text-3xl">🎾</span> {session.isTournament ? 'Composition des Poules (Mode Tournoi)' : 'Composition des Poules'}
            </h2>
            {isBoard && (
              <div data-html2canvas-ignore>
                <WhatsAppShareButton 
                  elementIds={session.pools.map(p => `capture-pool-${p.id}`)}
                  text={`🎾 Les Poules de la session ${session.isTournament ? '(Mode Tournoi) ' : ''}sont prêtes !${
                    registrations.filter(r => !session.pools.some(p => p.players.some(pp => pp.userId === r.userId))).length > 0
                    ? "\n\n❌ Ne peuvent pas jouer cette session : " + registrations.filter(r => !session.pools.some(p => p.players.some(pp => pp.userId === r.userId))).map(r => r.user.nickname || r.user.name).join(", ")
                    : ""
                  }`} 
                  fileName="poules.png" 
                />
              </div>
            )}
          </div>
          
          {(() => {
             const unselected = registrations.filter(r => !session.pools.some(p => p.players.some(pp => pp.userId === r.userId)));
             if (unselected.length > 0) {
               return (
                 <div className="mb-6 p-4 bg-orange-50 border border-orange-200 rounded-xl flex items-center gap-3 text-orange-800 shadow-sm">
                   <div className="text-2xl">ℹ️</div>
                   <div>
                     <p className="font-bold text-sm">Ne peuvent pas jouer cette session (sur liste d'attente) :</p>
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
              const partnerPool = session.isTournament ? session.pools.find(p => p.level === partnerLevel) : undefined;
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
            const userPool = session.pools.find(p => p.players.some(pt => pt.userId === user.id));
            let displayedPools = session.pools;
            if (userPool) {
              if (session.isTournament) {
                const userPartnerLevel = userPool.level % 2 === 1 ? userPool.level + 1 : userPool.level - 1;
                const userPartnerPool = session.pools.find(p => p.level === userPartnerLevel);
                const priorityIds = new Set<string>([userPool.id, ...(userPartnerPool ? [userPartnerPool.id] : [])]);
                displayedPools = [
                  userPool,
                  ...(userPartnerPool ? [userPartnerPool] : []),
                  ...session.pools.filter(p => !priorityIds.has(p.id))
                ];
              } else {
                displayedPools = [
                  userPool,
                  ...session.pools.filter(p => p.id !== userPool.id)
                ];
              }
            }

            return (
              <AdminSwapProvider
                sessionId={session.id}
                isTournament={Boolean(session.isTournament)}
                canSwap={canSwapPlayers}
                pools={swappablePools}
              >
                {canSwapPlayers && (
                  <p className="text-xs font-semibold text-indigo-700 bg-indigo-50/70 border border-indigo-100 rounded-xl px-3.5 py-2 mb-4 inline-flex items-center gap-2" data-html2canvas-ignore>
                    <span>⇄</span>
                    <span>Astuce Admin : cliquez sur un joueur dans une poule pour échanger sa place avec un autre joueur.</span>
                  </p>
                )}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {displayedPools.map(pool => {
                    const isMyPool = pool.players.some(pt => pt.userId === user.id);
                    const pairBaseLevel = pool.level % 2 === 1 ? pool.level : pool.level - 1;
                    const partnerLevel = pool.level % 2 === 1 ? pool.level + 1 : pool.level - 1;
                    const partnerPool = session.isTournament ? session.pools.find(p => p.level === partnerLevel) : undefined;
                    const isPairedTournament = Boolean(session.isTournament && partnerPool);

                    const allMatchesFinished = isPairedTournament
                      ? (pool.matches?.length === 3 && partnerPool?.matches?.length === 3 &&
                         pool.matches.every(m => m.team1Games !== null && m.team2Games !== null) &&
                         partnerPool.matches.every(m => m.team1Games !== null && m.team2Games !== null))
                      : (pool.matches && pool.matches.length === 3 && pool.matches.every(m => m.team1Games !== null && m.team2Games !== null));

                    return (
                    <div key={pool.id} id={`capture-pool-${pool.id}`} className={`bg-white rounded-2xl border shadow-sm overflow-hidden ${isMyPool ? 'ring-2 ring-orange-300 border-orange-300' : (session.isTournament ? 'border-blue-200' : 'border-gray-200')}`}>
                       <div className={`${session.isTournament ? 'bg-blue-800' : 'bg-club-green'} px-5 py-3 flex flex-wrap justify-between items-center text-white gap-2`}>
                         <div className="flex flex-wrap items-center gap-2">
                           <h3 className="font-bold text-lg">Poule #{pool.level}</h3>
                           {isMyPool && (
                             <span className="text-[11px] font-black bg-orange-500 text-white px-2.5 py-0.5 rounded-full shadow-sm" data-html2canvas-ignore>
                               ⭐ Ma poule
                             </span>
                           )}
                           {isPairedTournament && (
                             <span className="text-xs font-bold bg-indigo-950/70 text-blue-200 px-2.5 py-1 rounded-full border border-blue-600">
                               Méga Poule {Math.ceil(pool.level / 2)} (Poules {pairBaseLevel} & {pairBaseLevel + 1})
                             </span>
                           )}
                           {!isBoard && (
                              pool.courtReservation ? (
                                <span className={`text-sm font-medium px-3 py-1 rounded-full border flex items-center gap-1 ${session.isTournament ? 'bg-blue-900 border-blue-700' : 'bg-emerald-800 border-emerald-700'}`}>
                                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M4 5h16M4 19h16M4 5v14M20 5v14M12 5v14M4 12h16"></path></svg>
                                  {pool.courtReservation.club.name} Terrain {pool.courtReservation.name}
                                </span>
                              ) : (
                                <span className={`text-sm font-medium px-3 py-1 rounded-full border flex items-center gap-1 ${session.isTournament ? 'bg-blue-900 border-blue-700' : 'bg-emerald-800 border-emerald-700'}`}>
                                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M4 5h16M4 19h16M4 5v14M20 5v14M12 5v14M4 12h16"></path></svg>
                                  Terrain {pool.courtNumber}
                                </span>
                              )
                           )}
                         </div>
                         {isBoard ? (
                           <form action={updatePoolSettings.bind(null, pool.id, session.id)} className={`flex items-center gap-2 p-1.5 rounded-xl flex-wrap ${session.isTournament ? 'bg-blue-900/60' : 'bg-emerald-800/50'}`}>
                             <PoolCourtSelect 
                               currentReservationId={pool.courtReservationId} 
                               reservations={session.reservations} 
                             />
                           </form>
                         ) : (
                           <span className="text-sm font-bold text-orange-300">
                             {pool.courtReservation ? `🕒 ${pool.courtReservation.startTime}` : '🕒 Horaire à définir'}
                           </span>
                         )}
                      </div>
                      <div className="p-4 flex flex-col gap-3">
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

                            return (
                            <AdminSwappablePlayerRow
                              key={pt.userId}
                              userId={pt.userId}
                              className={`flex items-center gap-3 p-2 rounded-xl border ${pt.userId === user.id ? 'border-orange-400 bg-orange-50' : (session.isTournament ? 'border-blue-100 bg-blue-50/40' : 'border-gray-100 bg-gray-50')}`}
                            >
                               <div className={`w-8 h-8 rounded-full font-bold flex items-center justify-center flex-shrink-0 text-xs ${session.isTournament ? 'bg-blue-100 text-blue-800' : 'bg-slate-100 text-emerald-800'}`}>
                                 {pt.seed}
                               </div>
                               <div className="flex-1 flex flex-col">
                                 <div className="flex items-baseline gap-2 flex-wrap">
                                   <span className="font-bold text-gray-800 text-base flex items-center gap-1">
                                     {returningFromInjuryIds.has(pt.userId) && (
                                       <span title="Retour blessure" className="inline-flex items-center">
                                         <RedCrossIcon className="w-4 h-4" />
                                       </span>
                                     )}
                                     {(pt.user.stars || 0) > 0 && <span className="text-yellow-400">{'⭐'.repeat(pt.user.stars)}</span>}
                                     {pt.user.nickname || pt.user.name}
                                   </span>
                                   {pt.user.nickname && <span className="text-xs font-medium text-gray-500">{pt.user.name}</span>}
                                   {isBoard && (
                                     <span className="text-xs font-bold text-indigo-600" data-html2canvas-ignore title="Niveau théorique">
                                       (Niv. {pt.user.lastCalculatedLevel ?? '-'})
                                     </span>
                                   )}
                                 </div>
                                 {partnerInfo && (
                                   <span className="text-[11px] font-bold text-blue-700 mt-0.5">
                                     🤝 Équipe {partnerInfo.teamNumber} avec {partnerInfo.partnerName}
                                   </span>
                                 )}
                               </div>
                               <div className={`text-xs font-bold px-2 py-1 rounded-lg ${session.isTournament ? 'text-blue-700 bg-white border border-blue-100' : 'text-blue-500 bg-slate-100'}`}>
                                 {(pt.user.averagePoints || 0).toFixed(2).replace('.', ',')} pts
                               </div>
                            </AdminSwappablePlayerRow>
                         )})}
                         {allMatchesFinished ? (
                           <div className="mt-2 flex flex-col gap-2">
                             <a href={`/session/${session.id}/results`} className={`flex items-center justify-center gap-2 text-sm font-bold py-2.5 rounded-xl transition-colors border ${session.isTournament ? 'text-blue-700 bg-blue-50 hover:bg-blue-100 border-blue-200' : 'text-green-700 bg-green-50 hover:bg-green-100 border-green-200'}`}>
                               ✅ Voir les résultats définitifs 👉
                             </a>
                             {(isBoard || pool.players[0]?.userId === user.id || (partnerPool && partnerPool.players[0]?.userId === user.id)) && (
                               <a href={`/pool/${pool.id}`} className="text-center text-xs font-bold text-orange-600 hover:text-orange-700 bg-white py-1.5 rounded-xl transition-colors border border-orange-100 shadow-sm">
                                 ✏️ Modifier les scores
                               </a>
                             )}
                           </div>
                         ) : (
                           <a href={`/pool/${pool.id}`} className={`mt-2 text-center text-sm font-bold py-2.5 rounded-xl transition-colors border ${session.isTournament ? 'text-blue-700 hover:text-blue-800 bg-blue-50 hover:bg-blue-100 border-blue-200' : 'text-orange-600 hover:text-orange-700 bg-orange-50 hover:bg-orange-100 border-orange-100'}`}>
                             {isPairedTournament ? `Voir la Méga Poule (Poules #${pairBaseLevel} & #${pairBaseLevel + 1}) et les matchs 👉` : 'Voir la poule et les matchs 👉'}
                           </a>
                         )}
                      </div>
                    </div>
                  )})}
                </div>
              </AdminSwapProvider>
            );
          })()}
        </div>
      )}

      {isBoard && (
        <div className="bg-orange-50/50 p-5 rounded-2xl border border-orange-100 mt-6 relative overflow-hidden">
          <div className="absolute right-0 top-0 opacity-10 text-8xl">👑</div>
           <h3 className="font-bold text-orange-800 mb-3 relative z-10">Gestion des inscriptions</h3>
           <form action={manualRegisterForSession.bind(null, session.id)} className="flex flex-col gap-2 relative z-10 w-full md:w-2/3">
             <div className="flex items-center gap-2 bg-orange-100 p-2 rounded-xl border border-orange-200 w-fit">
               <input type="checkbox" id="boardInjury" name="isReturningFromInjury" value="true" className="w-4 h-4 text-orange-600 rounded focus:ring-orange-500 cursor-pointer" />
               <label htmlFor="boardInjury" className="text-orange-900 text-sm font-bold cursor-pointer">Retour blessure</label>
             </div>
             <div className="flex gap-3 w-full">
               <select name="userId" required className="flex-1 p-2.5 rounded-xl border border-orange-200 text-sm focus:outline-none">
                 <option value="">-- Sélectionner un joueur --</option>
                 {availableUsers.map(u => (
                   <option key={u.id} value={u.id}>
                     {u.nickname ? `${u.nickname} (${u.name})` : u.name}
                   </option>
                 ))}
               </select>
               <SubmitButton pendingText="Inscription..." className="bg-orange-600 hover:bg-orange-700 text-white font-bold py-2.5 px-6 rounded-xl text-sm transition-colors whitespace-nowrap">
                 Inscrire
               </SubmitButton>
             </div>
           </form>
        </div>
      )}


      <div id="capture-players-list" className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-sm mt-6">
         <div className="bg-gray-50 px-6 py-4 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
           <div>
             <h2 className="font-bold text-gray-800 text-lg flex items-center gap-3 flex-wrap">
               <span>Liste des Inscrits ({registeredCount})</span>
               {session.isTournament && isBoard && (() => {
                 const paidActiveCount = registrations.filter(r => r.hasPaid).length;
                 const paidUnregCount = unregisteredPaid.filter(r => r.hasPaid).length;
                 return (
                   <span className="inline-flex items-center gap-1.5 text-xs font-black bg-emerald-50 text-emerald-800 border border-emerald-200 px-3 py-1 rounded-full" data-html2canvas-ignore>
                     💶 Payés : {paidActiveCount} / {registeredCount}
                     {paidUnregCount > 0 && (
                       <span className="text-red-600 ml-1">
                         (+ {paidUnregCount} désinscrit{paidUnregCount > 1 ? 's' : ''})
                       </span>
                     )}
                   </span>
                 );
               })()}
             </h2>
             <p className="text-xs text-gray-500 mt-1">L'ordre prioritaire sera appliqué lors de la fermeture des inscriptions par le Board</p>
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
         {session.isTournament && isBoard && (
           <div className="bg-blue-50/70 px-4 py-2.5 border-b border-blue-100 flex items-center gap-4 text-[11px] font-black uppercase tracking-wider text-blue-900" data-html2canvas-ignore>
             <div className="w-8 text-center shrink-0">#</div>
             <div className="flex-1">Joueur</div>
             <div className="w-20 sm:w-28 text-center shrink-0">Payé</div>
             {session.status !== 'TERMINEE' && (
               <div className="w-28 sm:w-32 text-right shrink-0">Actions</div>
             )}
           </div>
         )}
         <div className="divide-y divide-gray-100">
           {registrations.map((reg, idx: number) => {
             const isCurrentUser = reg.userId === user.id;
             let priorityStyles = '';
             let priorityBadge = null;
             
             if (reg.priorityType === 1) {
                priorityStyles = isCurrentUser ? 'bg-orange-50/50 border-l-4 border-green-500' : 'bg-green-50/40 border-l-4 border-green-500';
                priorityBadge = <span className="text-[10px] uppercase font-bold bg-green-100 text-green-800 px-2 py-0.5 rounded-md border border-green-200">Session Précédente</span>;
             } else if (reg.priorityType === 2) {
                priorityStyles = isCurrentUser ? 'bg-orange-50/50 border-l-4 border-blue-500' : 'bg-slate-50/40 border-l-4 border-blue-500';
                priorityBadge = <span className="text-[10px] uppercase font-bold bg-slate-100 text-emerald-800 px-2 py-0.5 rounded-md border border-slate-200">Inscrit</span>;
             } else {
                priorityStyles = isCurrentUser ? 'bg-orange-50/50 border-l-4 border-purple-500' : 'bg-purple-50/40 border-l-4 border-purple-500';
                priorityBadge = <span className="text-[10px] uppercase font-bold bg-purple-100 text-purple-800 px-2 py-0.5 rounded-md border border-purple-200">Nouveau</span>;
             }

             return (
             <div key={reg.id} className={`flex items-center gap-4 p-4 ${priorityStyles}`}>
                <div className="flex-shrink-0 w-8 text-center font-black text-gray-400">
                  {idx + 1}
                </div>
                <UserAvatar
                  avatarUrl={reg.user.avatarUrl}
                  name={reg.user.name}
                  nickname={reg.user.nickname}
                  className="w-10 h-10 text-base border border-gray-100"
                  fallbackClassName="bg-white text-emerald-800 border border-gray-100"
                />
                <div className="flex-1 min-w-0">
                  <div className="font-bold text-gray-900 flex items-center gap-2 flex-wrap">
                    <span className="text-lg flex items-center gap-1">
                      {reg.isReturningFromInjury && (
                        <span title="Retour blessure" className="inline-flex items-center">
                          <RedCrossIcon className="w-4 h-4" />
                        </span>
                      )}
                      {(reg.user.stars || 0) > 0 && <span className="text-yellow-400">{'⭐'.repeat(reg.user.stars)}</span>}
                      {reg.user.nickname || reg.user.name}
                    </span>
                    {reg.user.nickname && <span className="text-sm font-medium text-gray-500">{reg.user.name}</span>}
                    {isBoard && (
                      <span className="text-xs font-bold text-indigo-600" data-html2canvas-ignore title="Niveau théorique">
                        (Niv. {reg.user.lastCalculatedLevel ?? '-'})
                      </span>
                    )}
                    {priorityBadge}
                    {isCurrentUser && <span className="text-[10px] uppercase font-bold bg-orange-200 text-orange-800 px-2 py-0.5 rounded-full">Vous</span>}
                  </div>
                  <div className="text-xs text-gray-500 mt-1 flex gap-2 items-center flex-wrap">
                    <span>Inscrit le {new Date(reg.createdAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' }).replace(':', 'h')}</span>
                    {reg.isReturningFromInjury && (
                      <span className="text-red-600 font-bold inline-flex items-center gap-1 bg-red-50 px-1.5 py-0.5 rounded border border-red-200">
                        <RedCrossIcon className="w-3 h-3" /> Blessure
                      </span>
                    )}
                  </div>
                </div>
                {session.isTournament && isBoard && (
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
                  <div className={`flex items-center justify-end gap-2 ${session.isTournament ? 'w-28 sm:w-32 shrink-0' : ''}`}>
                    {idx > 0 && registrations[idx - 1].priorityType === reg.priorityType && (
                      <form action={swapRegistrationOrder.bind(null, session.id)}>
                        <input type="hidden" name="userId" value={reg.userId} />
                        <input type="hidden" name="direction" value="up" />
                        <SubmitButton pendingText="⏳" className="text-club-green bg-slate-50 border border-slate-200 hover:bg-club-green hover:text-white p-2 text-sm rounded-lg transition-colors flex items-center justify-center shadow-sm" title="Monter ce joueur">
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 15l7-7 7 7"></path></svg>
                        </SubmitButton>
                      </form>
                    )}
                    {idx < registrations.length - 1 && registrations[idx + 1].priorityType === reg.priorityType && (
                      <form action={swapRegistrationOrder.bind(null, session.id)}>
                        <input type="hidden" name="userId" value={reg.userId} />
                        <input type="hidden" name="direction" value="down" />
                        <SubmitButton pendingText="⏳" className="text-club-green bg-slate-50 border border-slate-200 hover:bg-club-green hover:text-white p-2 text-sm rounded-lg transition-colors flex items-center justify-center shadow-sm" title="Descendre ce joueur">
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M19 9l-7 7-7-7"></path></svg>
                        </SubmitButton>
                      </form>
                    )}
                    <form action={manualUnregisterForSession.bind(null, session.id)}>
                      <input type="hidden" name="userId" value={reg.userId} />
                      <SubmitButton pendingText="⏳" className="text-red-500 bg-red-50 border border-red-200 hover:bg-red-600 hover:text-white p-2 ml-2 text-sm rounded-lg transition-colors flex items-center justify-center shadow-sm" title="Désinscrire ce joueur">
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
                      </SubmitButton>
                    </form>
                  </div>
                )}
             </div>
           )})}
           
           {registeredCount === 0 && (
             <div className="p-8 text-center text-gray-500 font-medium">
               Aucun inscrit pour le moment.
             </div>
           )}

           {isBoard && unregisteredPaid.length > 0 && (
             <div className="bg-red-50/40 border-t-2 border-red-200" data-html2canvas-ignore>
               <div className="px-6 py-2.5 bg-red-100/70 text-xs font-black uppercase tracking-wider text-red-800 flex items-center gap-2">
                 <span>⚠️ Désinscrits (suivi paiement / remboursement)</span>
               </div>
               <div className="divide-y divide-red-100">
                 {unregisteredPaid.map(reg => (
                   <div key={reg.id} className="flex items-center gap-4 p-4 border-l-4 border-red-400 bg-red-50/30">
                     <div className="flex-shrink-0 w-8 text-center font-black text-red-400">
                       —
                     </div>
                     <UserAvatar
                       avatarUrl={reg.user.avatarUrl}
                       name={reg.user.name}
                       nickname={reg.user.nickname}
                       className="w-10 h-10 text-base border border-red-100 opacity-75"
                       fallbackClassName="bg-white text-red-600 border border-red-100"
                     />
                     <div className="flex-1 min-w-0">
                       <div className="font-bold text-gray-700 flex items-center gap-2 flex-wrap">
                         <span className="text-lg line-through decoration-red-400 text-gray-500">
                           {reg.user.nickname || reg.user.name}
                         </span>
                         {reg.user.nickname && <span className="text-sm font-medium text-gray-400">{reg.user.name}</span>}
                         <span className="text-[10px] uppercase font-black bg-red-100 text-red-700 px-2 py-0.5 rounded-md border border-red-200">
                           Désinscrit
                         </span>
                       </div>
                       <div className="text-xs text-red-600/80 mt-1 font-medium">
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
                       <div className={`flex items-center justify-end gap-2 ${session.isTournament ? 'w-28 sm:w-32 shrink-0' : ''}`}>
                         <form action={manualUnregisterForSession.bind(null, session.id)}>
                           <input type="hidden" name="userId" value={reg.userId} />
                           <SubmitButton pendingText="⏳" className="text-red-500 bg-white border border-red-200 hover:bg-red-600 hover:text-white p-2 text-sm rounded-lg transition-colors flex items-center justify-center shadow-sm" title="Supprimer définitivement de la liste">
                             <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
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
  )
}
