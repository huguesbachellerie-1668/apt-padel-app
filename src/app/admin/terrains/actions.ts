'use server';

import prisma from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';
import { revalidatePath } from 'next/cache';

async function assertBoardUser() {
  const currUser = await getSessionUser();
  if (!currUser || !['PRESIDENT', 'ORGA', 'TRESORIER'].includes(currUser.role)) {
    throw new Error('Accès non autorisé');
  }
  return currUser;
}

async function syncSessionStartTime(sessionId: string) {
  const session = await prisma.session.findUnique({
    where: { id: sessionId },
    include: { reservations: true },
  });
  if (!session || session.reservations.length === 0) return;

  const sortedTimes = session.reservations
    .map((r) => r.startTime)
    .filter(Boolean)
    .sort();

  if (sortedTimes.length === 0) return;

  const [hoursStr, minutesStr] = sortedTimes[0].split(':');
  const hours = parseInt(hoursStr, 10);
  const minutes = parseInt(minutesStr, 10);
  if (isNaN(hours) || isNaN(minutes)) return;

  const updatedDate = new Date(session.date);
  updatedDate.setHours(hours, minutes, 0, 0);

  await prisma.session.update({
    where: { id: sessionId },
    data: { date: updatedDate },
  });
}

function revalidateBookingPaths(sessionId: string) {
  revalidatePath('/');
  revalidatePath('/admin');
  revalidatePath('/admin/terrains');
  revalidatePath(`/session/${sessionId}`);
}

export async function addCourtReservationsBatch(
  sessionId: string,
  clubId: string,
  startTime: string,
  courtNames: string[]
): Promise<{ ok: true; addedCount: number; skippedCount: number } | { ok: false; error: string }> {
  try {
    await assertBoardUser();

    const cleanTime = (startTime || '').trim();
    if (!sessionId || !clubId || !/^\d{2}:\d{2}$/.test(cleanTime)) {
      return { ok: false, error: 'Veuillez sélectionner une session, un club et une heure valide.' };
    }

    const uniqueNames: string[] = [];
    const seen = new Set<string>();
    for (const raw of courtNames) {
      const cleaned = raw.trim();
      if (!cleaned) continue;
      const key = cleaned.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        uniqueNames.push(cleaned);
      }
    }

    if (uniqueNames.length === 0) {
      return { ok: false, error: 'Veuillez sélectionner au moins un numéro de terrain.' };
    }

    // Ne bloque que les doublons exacts (même session, même club, même heure, même numéro)
    // Un même numéro de terrain à une heure différente (ex: 18:15 puis 19:45) reste autorisé.
    const existing = await prisma.courtReservation.findMany({
      where: {
        sessionId,
        clubId,
        startTime: cleanTime,
      },
      select: { name: true },
    });

    const existingSet = new Set(existing.map((r) => r.name.trim().toLowerCase()));
    const toCreate = uniqueNames.filter((name) => !existingSet.has(name.toLowerCase()));
    const skippedCount = uniqueNames.length - toCreate.length;

    if (toCreate.length > 0) {
      await prisma.courtReservation.createMany({
        data: toCreate.map((name) => ({
          sessionId,
          clubId,
          name,
          startTime: cleanTime,
          defaultPoolLevel: null,
        })),
      });

      // Met à jour l'heure de début de session sans toucher à session.courts
      await syncSessionStartTime(sessionId);
    }

    revalidateBookingPaths(sessionId);
    return { ok: true, addedCount: toCreate.length, skippedCount };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Erreur lors de l’enregistrement des terrains.',
    };
  }
}

export async function deleteSingleCourtReservation(
  sessionId: string,
  reservationId: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    await assertBoardUser();
    if (!sessionId || !reservationId) {
      return { ok: false, error: 'Paramètres manquants.' };
    }

    await prisma.pool.updateMany({
      where: { courtReservationId: reservationId },
      data: { courtReservationId: null },
    });

    await prisma.courtReservation.delete({
      where: { id: reservationId },
    });

    await syncSessionStartTime(sessionId);
    revalidateBookingPaths(sessionId);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Erreur lors de la suppression du terrain.',
    };
  }
}

export async function deleteSlotReservations(
  sessionId: string,
  clubId: string,
  startTime: string
): Promise<{ ok: true; deletedCount: number } | { ok: false; error: string }> {
  try {
    await assertBoardUser();
    if (!sessionId || !clubId || !startTime) {
      return { ok: false, error: 'Paramètres manquants.' };
    }

    const targets = await prisma.courtReservation.findMany({
      where: { sessionId, clubId, startTime },
      select: { id: true },
    });

    const ids = targets.map((t) => t.id);
    if (ids.length === 0) {
      return { ok: true, deletedCount: 0 };
    }

    await prisma.pool.updateMany({
      where: { courtReservationId: { in: ids } },
      data: { courtReservationId: null },
    });

    await prisma.courtReservation.deleteMany({
      where: { id: { in: ids } },
    });

    await syncSessionStartTime(sessionId);
    revalidateBookingPaths(sessionId);
    return { ok: true, deletedCount: ids.length };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Erreur lors de la suppression du créneau.',
    };
  }
}
