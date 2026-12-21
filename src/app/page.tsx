import { getSessionUser } from "@/lib/auth";
import { redirect } from "next/navigation";
import prisma from "@/lib/prisma";
import StatsCard from "@/components/dashboard/StatsCard";
import SessionCard from "@/components/dashboard/SessionCard";
import { Moon, AlertTriangle, ShieldCheck } from 'lucide-react';

export default async function Dashboard() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  // Fetch independent global data in parallel
  const [rankResult, totalRankedPlayers, activeSeason, globalSettings, activeSessions] = await Promise.all([
    prisma.$queryRaw<[{ rank: bigint }]>`
      WITH RankedUsers AS (
        SELECT id, RANK() OVER (ORDER BY "averagePoints" DESC) as rank
        FROM "User"
        WHERE "totalMatches" > 0
      )
      SELECT rank FROM RankedUsers WHERE id = ${user.id};
    `,
    prisma.user.count({ where: { totalMatches: { gt: 0 } } }),
    prisma.season.findFirst({ where: { isActive: true }, select: { name: true } }),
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
          include: {
            courtReservation: { include: { club: true } },
            players: {
              include: { user: true },
              orderBy: { seed: 'asc' }
            }
          }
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
    <div className="space-y-6 pb-6">
      <StatsCard
        user={user}
        rank={rank}
        totalRankedPlayers={totalRankedPlayers}
        activeSeasonName={activeSeason?.name}
      />

      {sessionsData.length > 0 ? (
        <div className="space-y-8">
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
        <section className="card-club p-10 sm:p-12 rounded-3xl text-center">
          <div className="mb-4 flex justify-center">
            <div className="w-16 h-16 rounded-2xl bg-[#E6F3FC] border border-[#C3E1F7] flex items-center justify-center">
              <Moon size={32} className="text-[#1467A3]" />
            </div>
          </div>
          <h3 className="font-display text-2xl font-extrabold uppercase text-[#0E223D] mb-1">
            Aucune session planifiée
          </h3>
          <p className="text-slate-500 font-medium text-sm max-w-md mx-auto">
            Le Board n&apos;a pas encore ouvert de nouvelle session. Revenez bientôt !
          </p>
        </section>
      )}

      {/* Discipline / Cartons */}
      <section className="card-club rounded-3xl p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className={`flex border rounded-2xl w-12 h-12 items-center justify-center shrink-0 ${
            user.redCards > 0
              ? 'bg-[#FEECEB] border-red-200 text-[#DC2626]'
              : user.yellowCards > 0
                ? 'bg-[#FEF7E0] border-[#FDE5A0] text-[#B45309]'
                : 'bg-[#E6F7F0] border-emerald-200 text-[#0E8F5B]'
          }`}>
            {user.redCards > 0 || user.yellowCards > 0 ? (
              <AlertTriangle size={22} />
            ) : (
              <ShieldCheck size={22} />
            )}
          </div>
          <div>
            <h3 className="text-[#0E223D] font-extrabold text-base">Cartons</h3>
            <p className="text-slate-500 text-xs sm:text-sm font-medium tabular-nums">
              {user.yellowCards} {user.yellowCards > 1 ? 'cartons jaunes' : 'carton jaune'} · {user.redCards} {user.redCards > 1 ? 'cartons rouges' : 'carton rouge'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {user.yellowCards > 0 && (
            <span className="inline-flex items-center gap-1.5 bg-[#FEF7E0] text-[#92400E] border border-[#FDE5A0] px-3 py-1 rounded-full text-xs font-extrabold tabular-nums">
              <span className="w-2.5 h-3.5 rounded-[2px] bg-[#E5A410] border border-[#B45309] inline-block" />
              {user.yellowCards} {user.yellowCards > 1 ? 'Jaunes' : 'Jaune'}
            </span>
          )}
          {user.redCards > 0 && (
            <span className="inline-flex items-center gap-1.5 bg-[#FEECEB] text-[#DC2626] border border-red-200 px-3 py-1 rounded-full text-xs font-extrabold tabular-nums">
              <span className="w-2.5 h-3.5 rounded-[2px] bg-[#DC2626] border border-red-800 inline-block" />
              {user.redCards} {user.redCards > 1 ? 'Rouges' : 'Rouge'}
            </span>
          )}
          {user.yellowCards === 0 && user.redCards === 0 && (
            <span className="inline-flex items-center gap-1.5 bg-[#E6F7F0] text-[#0E8F5B] border border-emerald-200 px-3 py-1 rounded-full text-xs font-extrabold">
              <ShieldCheck size={14} />
              Fair-play
            </span>
          )}
        </div>
      </section>
    </div>
  );
}
