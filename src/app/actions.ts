'use server'

import prisma from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { revalidatePath } from "next/cache";

export async function registerForSession(sessionId: string, formData?: FormData) {
  const user = await getSessionUser();
  if (!user) return;

  const isReturningFromInjury = formData?.get('isReturningFromInjury') === 'true';

  const existing = await prisma.registration.findUnique({
    where: { userId_sessionId: { userId: user.id, sessionId } }
  });

  if (existing) {
    await prisma.registration.update({
      where: { id: existing.id },
      data: {
        status: 'INSCRIT',
        isReturningFromInjury,
        ...(existing.status === 'DESINSCRIT' ? { createdAt: new Date() } : {})
      }
    });
  } else {
    await prisma.registration.create({
      data: {
        userId: user.id,
        sessionId,
        status: 'INSCRIT',
        isReturningFromInjury
      }
    });
  }

  await prisma.activityLog.create({
    data: {
      sessionId,
      message: `${user.nickname || user.name.split(' ')[0]} - Inscription${isReturningFromInjury ? ' (Retour blessure)' : ''}`
    }
  });

  revalidatePath('/');
  revalidatePath(`/session/${sessionId}`);
}

export async function unregisterFromSession(sessionId: string) {
  const user = await getSessionUser();
  if (!user) return;

  const session = await prisma.session.findUnique({ where: { id: sessionId } });
  if (!session) return;

  if (!['PRESIDENT', 'ORGA', 'TRESORIER'].includes(user.role)) {
    const globalSettings = await prisma.settings.findUnique({ where: { id: 'global' } });
    const lockDay = globalSettings?.lockUnregisterDay ?? 5;
    const lockTime = globalSettings?.lockUnregisterTime ?? "20:00";

    const sessionDate = new Date(session.date);
    const lockdownDate = new Date(sessionDate);
    lockdownDate.setHours(0, 0, 0, 0);
    const daysToSubtract = (lockdownDate.getDay() - lockDay + 7) % 7;
    lockdownDate.setDate(lockdownDate.getDate() - daysToSubtract);
    const [hours, minutes] = lockTime.split(':').map(Number);
    lockdownDate.setHours(hours, minutes, 0, 0);

    const now = new Date();
    if (now > lockdownDate) {
      throw new Error("Désinscription verrouillée. Veuillez contacter les administrateurs.");
    }
  }

  if (session?.status === 'POULES_GENEREES') {
    await prisma.session.update({
      where: { id: sessionId },
      data: { status: 'POULES_EN_ATTENTE' }
    });
  }

  const existingReg = await prisma.registration.findUnique({
    where: { userId_sessionId: { userId: user.id, sessionId } }
  });

  if (existingReg?.hasPaid) {
    // Le joueur a déjà payé : on conserve sa trace en bas de liste avec statut DESINSCRIT
    await prisma.registration.update({
      where: { id: existingReg.id },
      data: { status: 'DESINSCRIT' }
    });
  } else {
    await prisma.registration.deleteMany({
      where: { userId: user.id, sessionId }
    });
  }
  
  await prisma.activityLog.create({
    data: {
      sessionId,
      message: `${user.nickname || user.name.split(' ')[0]} - Désinscription`
    }
  });

  revalidatePath('/');
  revalidatePath('/admin');
  revalidatePath(`/session/${sessionId}`);
}
