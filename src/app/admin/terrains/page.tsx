import { getSessionUser } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { redirect } from 'next/navigation';
import BackButton from '@/components/BackButton';
import CourtBookingManager, { type BookingClub, type BookingSession } from './CourtBookingManager';

export const dynamic = 'force-dynamic';

export default async function AdminTerrainsPage({
  searchParams,
}: {
  searchParams: Promise<{ sessionId?: string }>;
}) {
  const user = await getSessionUser();
  if (!user || user.role === 'JOUEUR') redirect('/');

  const resolvedParams = await searchParams;
  const activeSeason = await prisma.season.findFirst({ where: { isActive: true } });

  const [rawSessions, clubs] = await Promise.all([
    activeSeason
      ? prisma.session.findMany({
          where: {
            seasonId: activeSeason.id,
            status: { not: 'TERMINEE' },
          },
          orderBy: { date: 'asc' },
          include: {
            reservations: {
              include: { club: true },
              orderBy: [{ startTime: 'asc' }, { name: 'asc' }],
            },
            registrations: {
              where: { status: { not: 'DESINSCRIT' } },
              select: { id: true },
            },
          },
        })
      : Promise.resolve([]),
    prisma.club.findMany({
      orderBy: { name: 'asc' },
    }),
  ]);

  const serializedSessions: BookingSession[] = rawSessions.map((s) => ({
    id: s.id,
    dateIso: s.date.toISOString(),
    status: s.status,
    courts: s.courts,
    isTournament: s.isTournament,
    registeredCount: s.registrations.length,
    reservations: s.reservations.map((r) => ({
      id: r.id,
      clubId: r.clubId,
      name: r.name,
      startTime: r.startTime,
      club: {
        id: r.club.id,
        name: r.club.name,
        city: r.club.city,
        phone: r.club.phone,
      },
    })),
  }));

  const serializedClubs: BookingClub[] = clubs.map((c) => ({
    id: c.id,
    name: c.name,
    city: c.city,
    address: c.address,
    phone: c.phone,
  }));

  return (
    <div className="flex flex-col gap-[18px] max-w-5xl mx-auto pb-12">
      <div>
        <BackButton fallback="/admin" />
        <div className="mt-2">
          <div className="section-eyebrow">Admin · Trésorerie</div>
          <h1 className="section-title">Réservations terrains</h1>
        </div>
      </div>

      <CourtBookingManager
        sessions={serializedSessions}
        clubs={serializedClubs}
        initialSessionId={resolvedParams?.sessionId}
      />
    </div>
  );
}
