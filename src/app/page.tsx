import { getSessionUser } from "@/lib/auth";
import { redirect } from "next/navigation";
import prisma from "@/lib/prisma";
import StatsCard from "@/components/dashboard/StatsCard";
import SessionCard from "@/components/dashboard/SessionCard";
import { Moon } from 'lucide-react';

export default async function Dashboard() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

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

    let isUnregisterLocked = false;
    const sessionDate = new Date(session.date);
    const lockdownDate = new Date(sessionDate);
    lockdownDate.setHours(0, 0, 0, 0);
    const daysToSubtract = (lockdownDate.getDay() - lockDay + 7) % 7;
    lockdownDate.setDate(lockdownDate.getDate() - daysToSubtract);
    const [hours, minutes] = lockTime.split(':').map(Number);
    lockdownDate.setHours(hours, minutes, 0, 0);

    const now = new Date();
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
    <div className="flex flex-col gap-[18px] pb-6">
      <StatsCard
        user={user}
        rank={rank}
        totalRankedPlayers={totalRankedPlayers}
        activeSeasonName={activeSeason?.name}
      />

      {sessionsData.length > 0 ? (
        <div className="flex flex-col gap-[18px]">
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
        <section className="pro-card p-10 text-center">
          <div className="mb-3 flex justify-center">
            <Moon size={36} className="text-slate-300" />
          </div>
          <p className="text-[#4E607A] font-bold text-sm">
            Aucune session n&apos;est planifiée par le Board pour le moment.
          </p>
        </section>
      )}

      {/* BLOC 4 : CARTONS (EXACT MAQUETTE) */}
      <section className="pro-card px-5 py-4 flex flex-wrap items-center justify-between gap-3.5">
        <div className="flex items-center gap-3.5">
          <div
            className="w-[42px] h-[42px] rounded-[14px] flex items-center justify-center shrink-0 border"
            style={{
              background: user.redCards > 0 ? 'var(--loss-100)' : 'var(--gold-100)',
              borderColor: user.redCards > 0 ? '#FECACA' : 'var(--gold-200)',
              color: user.redCards > 0 ? 'var(--loss-600)' : '#B47B05'
            }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
              <path d="M12 9v4M12 17h.01" />
            </svg>
          </div>
          <div>
            <div className="text-[14px] font-extrabold text-[#0E223D]">Cartons</div>
            <div className="text-[12.5px] text-[#4E607A] tabular-nums">
              {user.yellowCards} {user.yellowCards > 1 ? 'cartons jaunes' : 'carton jaune'} · {user.redCards} {user.redCards > 1 ? 'cartons rouges' : 'carton rouge'}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          {user.yellowCards > 0 && (
            <span className="pro-badge pro-badge-gold tabular-nums">
              <span className="w-[8px] h-[11px] rounded-[2px] bg-[#FACC15] border border-[#CA8A04] inline-block" />
              {user.yellowCards} {user.yellowCards > 1 ? 'Jaunes' : 'Jaune'}
            </span>
          )}
          {user.redCards > 0 && (
            <span className="pro-badge pro-badge-danger tabular-nums">
              <span className="w-[8px] h-[11px] rounded-[2px] bg-[#DC2626] border border-[#991B1B] inline-block" />
              {user.redCards} {user.redCards > 1 ? 'Rouges' : 'Rouge'}
            </span>
          )}
          {user.yellowCards === 0 && user.redCards === 0 && (
            <span className="pro-badge pro-badge-live">Fair-play</span>
          )}
        </div>
      </section>
    </div>
  );
}
