import { getSessionUser } from "@/lib/auth";
import { redirect } from "next/navigation";
import prisma from "@/lib/prisma";
import StatsCard from "@/components/dashboard/StatsCard";
import SessionCard from "@/components/dashboard/SessionCard";
import { Moon, AlertTriangle } from 'lucide-react';

export default async function Dashboard() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  // Fetch independent global data in parallel
  // AND the new rank query using $queryRaw
  const [rankResult, globalSettings, activeSessions] = await Promise.all([
    prisma.$queryRaw<[{ rank: bigint }]>`
      WITH RankedUsers AS (
        SELECT id, RANK() OVER (ORDER BY "averagePoints" DESC) as rank
        FROM "User"
        WHERE "totalMatches" > 0
      )
      SELECT rank FROM RankedUsers WHERE id = ${user.id};
    `,
    prisma.settings.findUnique({ where: { id: 'global' } }),
    prisma.session.findMany({
      where: { status: { in: ['PREVUE', 'INSCRIPTIONS_OUVERTES', 'POULES_GENEREES', 'POULES_EN_ATTENTE'] } },
      orderBy: { date: 'asc' },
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
    })
  ]);

  const rank = rankResult.length > 0 ? rankResult[0].rank.toString() : '-';

  const lockDay = globalSettings?.lockUnregisterDay ?? 5;
  const lockTime = globalSettings?.lockUnregisterTime ?? "20:00";

  // Pre-fetch all user registrations and pool placements for the active sessions in parallel
  const sessionIds = activeSessions.map(s => s.id);
  const [allUserRegistrations, allUserPoolPlayers] = await Promise.all([
    prisma.registration.findMany({
      where: { userId: user.id, sessionId: { in: sessionIds }, status: { not: 'DESINSCRIT' } }
    }),
    prisma.poolPlayer.findMany({
      where: { userId: user.id, pool: { sessionId: { in: sessionIds } } },
      include: { 
        pool: {
          include: { courtReservation: { include: { club: true } } }
        } 
      }
    })
  ]);

  const sessionsData = activeSessions.map((session) => {
    let hasFinishedPool = false;
    let allPoolsFinished = false;
    if (session.status === 'POULES_GENEREES' && session.pools) {
      const finishedPools = session.pools.filter(p => p.matches.length === 3 && p.matches.every(m => m.team1Games !== null && m.team2Games !== null));
      hasFinishedPool = finishedPools.length > 0;
      allPoolsFinished = session.pools.length > 0 && finishedPools.length === session.pools.length;
    }

    const userRegistration = allUserRegistrations.find(r => r.sessionId === session.id) || null;
    let userPoolPlayer = null;

    if (session.status === 'POULES_GENEREES' || session.status === 'POULES_EN_ATTENTE') {
      if (userRegistration) {
        userPoolPlayer = allUserPoolPlayers.find(p => p.pool.sessionId === session.id) || null;
      }
    }

    // Check lockdown
    let isUnregisterLocked = false;
    const sessionDate = new Date(session.date);
    const lockdownDate = new Date(sessionDate);
    lockdownDate.setHours(0, 0, 0, 0);
    const daysToSubtract = (lockdownDate.getDay() - lockDay + 7) % 7;
    lockdownDate.setDate(lockdownDate.getDate() - daysToSubtract);
    const [hours, minutes] = lockTime.split(':').map(Number);
    lockdownDate.setHours(hours, minutes, 0, 0);

    const now = new Date();
    // Enable lockdown only for simple users, and only if deadline is passed.
    if (now > lockdownDate && !['PRESIDENT', 'ORGA', 'TRESORIER'].includes(user.role)) {
      isUnregisterLocked = true;
    }

    return {
      session,
      hasFinishedPool,
      allPoolsFinished,
      userRegistration,
      userPoolPlayer,
      isUnregisterLocked
    };
  });

  return (
    <div className="space-y-6">
      <StatsCard user={user} rank={rank} />

      {sessionsData.length > 0 ? (
        <div className="space-y-12 pb-6">
          {sessionsData.map((data, index) => (
            <SessionCard
              key={data.session.id}
              activeSession={data.session}
              index={index}
              user={user}
              hasFinishedPool={data.hasFinishedPool}
              allPoolsFinished={data.allPoolsFinished}
              userRegistration={data.userRegistration}
              userPoolPlayer={data.userPoolPlayer}
              isUnregisterLocked={data.isUnregisterLocked}
            />
          ))}
        </div>
      ) : (
        <section className="card-club p-12 rounded-3xl text-center">
          <div className="mb-4 flex justify-center">
             <Moon size={48} className="text-slate-300" />
          </div>
          <p className="text-slate-500 font-bold text-lg">Aucune session n'est planifiée par le Board pour le moment.</p>
        </section>
      )}
      
      {/* Quick stats / info */}
      <section className="card-club rounded-3xl p-6 flex flex-wrap items-center justify-between gap-4 mt-6">
         <div className="flex items-center gap-4">
           <div className={`flex border shadow-sm rounded-full w-12 h-12 items-center justify-center shrink-0 ${user.redCards > 0 ? 'bg-red-50 border-red-200' : 'bg-yellow-50 border-yellow-200'}`}>
              <AlertTriangle size={24} className={user.redCards > 0 ? 'text-red-600' : 'text-yellow-600'} />
           </div>
           <div>
              <h3 className="text-slate-800 font-bold">Cartons</h3>
              <p className="text-slate-500 text-sm">
                {user.yellowCards} {user.yellowCards > 1 ? 'cartons jaunes' : 'carton jaune'} · {user.redCards} {user.redCards > 1 ? 'cartons rouges' : 'carton rouge'}
              </p>
           </div>
         </div>
         <div className="flex items-center gap-2">
           {user.yellowCards > 0 && (
             <span className="inline-flex items-center gap-1.5 bg-yellow-100 text-yellow-800 border border-yellow-300 px-3 py-1 rounded-full text-xs font-black">
               <span className="w-2.5 h-3.5 rounded-[2px] bg-yellow-400 border border-yellow-600 inline-block" />
               {user.yellowCards} {user.yellowCards > 1 ? 'Jaunes' : 'Jaune'}
             </span>
           )}
           {user.redCards > 0 && (
             <span className="inline-flex items-center gap-1.5 bg-red-100 text-red-700 border border-red-300 px-3 py-1 rounded-full text-xs font-black">
               <span className="w-2.5 h-3.5 rounded-[2px] bg-red-600 border border-red-800 inline-block" />
               {user.redCards} {user.redCards > 1 ? 'Rouges' : 'Rouge'}
             </span>
           )}
           {user.yellowCards === 0 && user.redCards === 0 && (
             <span className="inline-flex items-center bg-emerald-50 text-emerald-700 border border-emerald-200 px-3 py-1 rounded-full text-xs font-bold">
               Fair-play
             </span>
           )}
         </div>
      </section>
    </div>
  );
}
