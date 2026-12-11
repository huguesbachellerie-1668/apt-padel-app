'use server'

import prisma from "@/lib/prisma"
import { revalidatePath } from "next/cache"
import { Prisma } from "@prisma/client"
import { getSessionUser } from "@/lib/auth"

export async function manualRegisterForSession(sessionId: string, formData: FormData) {
  const currUser = await getSessionUser();
  if (!currUser || !['PRESIDENT', 'ORGA', 'TRESORIER'].includes(currUser.role)) throw new Error("Unauthorized");

  const userId = formData.get('userId') as string;
  if (!userId) return;

  const isReturningFromInjury = formData.get('isReturningFromInjury') === 'true';

  const existing = await prisma.registration.findUnique({
    where: { userId_sessionId: { userId, sessionId } }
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
        sessionId,
        userId,
        status: 'INSCRIT',
        isReturningFromInjury
      }
    });
  }

  revalidatePath(`/session/${sessionId}`);
  revalidatePath(`/`);
  revalidatePath('/admin');
}

export async function manualUnregisterForSession(sessionId: string, formData: FormData) {
  const currUser = await getSessionUser();
  if (!currUser || !['PRESIDENT', 'ORGA', 'TRESORIER'].includes(currUser.role)) throw new Error("Unauthorized");

  const userId = formData.get('userId') as string;
  if (!userId) return;

  const existing = await prisma.registration.findUnique({
    where: { userId_sessionId: { userId, sessionId } }
  });

  if (!existing) return;

  if (existing.hasPaid && existing.status !== 'DESINSCRIT') {
    // Le joueur a payé : on le bascule en DESINSCRIT (affiché en bas de liste, case Payé toujours cochée)
    await prisma.registration.update({
      where: { id: existing.id },
      data: { status: 'DESINSCRIT' }
    });
  } else {
    await prisma.registration.delete({
      where: { id: existing.id }
    });
  }

  revalidatePath(`/session/${sessionId}`);
  revalidatePath(`/`);
  revalidatePath('/admin');
}

export async function toggleRegistrationPaid(
  sessionId: string,
  registrationId: string,
  hasPaid: boolean
): Promise<{ ok: boolean; error?: string }> {
  const currUser = await getSessionUser();
  if (!currUser || !['PRESIDENT', 'ORGA', 'TRESORIER'].includes(currUser.role)) {
    return { ok: false, error: "Action réservée aux administrateurs." };
  }

  await prisma.registration.update({
    where: { id: registrationId },
    data: { hasPaid }
  });

  revalidatePath(`/session/${sessionId}`);
  return { ok: true };
}

export async function updatePoolSettings(poolId: string, sessionId: string, formData: FormData) {
  const currUser = await getSessionUser();
  if (!currUser || !['PRESIDENT', 'ORGA', 'TRESORIER'].includes(currUser.role)) throw new Error("Unauthorized");

  const reservationId = formData.get('reservationId') as string;
  const courtNumberStr = formData.get('courtNumber') as string;
  
  const dataToUpdate: Prisma.PoolUpdateInput = {};
  if (reservationId !== undefined) {
    if (reservationId === "") {
      dataToUpdate.courtReservation = { disconnect: true };
    } else {
      dataToUpdate.courtReservation = { connect: { id: reservationId } };
    }
    
    // BUG FIX: Prevent @unique constraint violation if this reservation is already assigned to another pool.
    if (reservationId !== "") {
      await prisma.pool.updateMany({
        where: { courtReservationId: reservationId },
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        data: { courtReservationId: null } as any
      });
    }
  }
  if (courtNumberStr) {
    const courtNumber = parseInt(courtNumberStr, 10);
    if (!isNaN(courtNumber)) {
      dataToUpdate.courtNumber = courtNumber;
    }
  }

  if (Object.keys(dataToUpdate).length > 0) {
    await prisma.pool.update({
      where: { id: poolId },
      data: dataToUpdate
    });
  }

  revalidatePath(`/session/${sessionId}`);
  revalidatePath(`/pool/${poolId}`);
  revalidatePath(`/`);
}


export async function swapRegistrationOrder(sessionId: string, formData: FormData) {
  const currUser = await getSessionUser();
  if (!currUser || !['PRESIDENT', 'ORGA', 'TRESORIER'].includes(currUser.role)) throw new Error("Unauthorized");

  const userId = formData.get('userId') as string;
  const direction = formData.get('direction') as string; // 'up' or 'down'
  
  if (!userId || !direction) return;

  const registrations = await prisma.registration.findMany({
    where: { sessionId, status: { not: 'DESINSCRIT' } },
    include: { user: true },
    orderBy: { createdAt: 'asc' }
  });

  const lastSession = await prisma.session.findFirst({
    where: { status: 'TERMINEE' },
    orderBy: { date: 'desc' },
    include: { pools: { include: { players: true } } }
  });
  const lastSessionUserIds = new Set<string>();
  if (lastSession) {
    lastSession.pools.forEach(p => p.players.forEach(pp => lastSessionUserIds.add(pp.userId)));
  }

  type RegistrationWithPriority = typeof registrations[0] & { priorityType?: number };
  const regs = registrations as RegistrationWithPriority[];

  regs.forEach(reg => {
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

  regs.sort((a, b) => {
      if (a.priorityType !== b.priorityType) return (a.priorityType || 3) - (b.priorityType || 3);
      return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
  });


  const currentIndex = regs.findIndex(r => r.userId === userId);
  if (currentIndex === -1) return;

  const targetIndex = direction === 'up' ? currentIndex - 1 : currentIndex + 1;
  
  if (targetIndex >= 0 && targetIndex < regs.length) {
    const currentReg = regs[currentIndex];
    const targetReg = regs[targetIndex];

    let newCurrentCreatedAt = new Date(targetReg.createdAt.getTime());
    const newTargetCreatedAt = new Date(currentReg.createdAt.getTime());

    // Anti-collision au cas où les dates seraient identiques à la milliseconde près
    if (newCurrentCreatedAt.getTime() === newTargetCreatedAt.getTime()) {
       if (direction === 'up') newCurrentCreatedAt = new Date(newCurrentCreatedAt.getTime() - 1000);
       else newCurrentCreatedAt = new Date(newCurrentCreatedAt.getTime() + 1000);
    }

    await prisma.$transaction([
      prisma.registration.update({
        where: { id: currentReg.id },
        data: { createdAt: newCurrentCreatedAt }
      }),
      prisma.registration.update({
        where: { id: targetReg.id },
        data: { createdAt: newTargetCreatedAt }
      })
    ]);
  }

  revalidatePath(`/session/${sessionId}`);
}

export async function swapPoolPlayers(
  sessionId: string,
  userIdA: string,
  userIdB: string
): Promise<{ ok: boolean; error?: string }> {
  const currUser = await getSessionUser();
  if (!currUser || !['PRESIDENT', 'ORGA', 'TRESORIER'].includes(currUser.role)) {
    return { ok: false, error: "Action réservée aux administrateurs." };
  }

  if (!userIdA || !userIdB || userIdA === userIdB) {
    return { ok: false, error: "Veuillez sélectionner deux joueurs différents." };
  }

  const session = await prisma.session.findUnique({
    where: { id: sessionId },
    include: {
      pools: {
        orderBy: { level: 'asc' },
        include: {
          players: {
            orderBy: { seed: 'asc' },
            include: { user: true }
          },
          matches: {
            orderBy: { order: 'asc' }
          }
        }
      }
    }
  });

  if (!session) {
    return { ok: false, error: "Session introuvable." };
  }

  if (session.status !== 'POULES_GENEREES') {
    return {
      ok: false,
      error: "L'échange n'est possible que lorsque les poules sont générées et la session non terminée."
    };
  }

  const poolA = session.pools.find(p => p.players.some(pp => pp.userId === userIdA));
  const poolB = session.pools.find(p => p.players.some(pp => pp.userId === userIdB));

  if (!poolA || !poolB) {
    return { ok: false, error: "Un des deux joueurs est introuvable dans les poules." };
  }

  const ppA = poolA.players.find(pp => pp.userId === userIdA)!;
  const ppB = poolB.players.find(pp => pp.userId === userIdB)!;

  // Détermine toutes les poules dont les matchs doivent être reconstruits
  const affectedPoolIds = new Set<string>([poolA.id, poolB.id]);
  if (session.isTournament) {
    const totalPools = session.pools.length;
    for (const p of [poolA, poolB]) {
      const isOrphan = totalPools % 2 === 1 && p.level === totalPools;
      if (!isOrphan) {
        const partnerLevel = p.level % 2 === 1 ? p.level + 1 : p.level - 1;
        const partnerPool = session.pools.find(other => other.level === partnerLevel);
        if (partnerPool) affectedPoolIds.add(partnerPool.id);
      }
    }
  }

  const affectedPools = session.pools.filter(p => affectedPoolIds.has(p.id));

  // Sécurité : empêche d'écraser des scores déjà saisis
  const hasAnyScore = affectedPools.some(p =>
    p.matches.some(m => m.team1Games !== null || m.team2Games !== null)
  );
  if (hasAnyScore) {
    return {
      ok: false,
      error: "Impossible d'échanger : des scores ont déjà été saisis dans une des poules concernées."
    };
  }

  // Calcule la nouvelle liste de joueurs par poule
  const newPlayersByPoolId = new Map<string, { userId: string; seed: number }[]>();
  for (const p of session.pools) {
    newPlayersByPoolId.set(
      p.id,
      p.players.map(pp => ({ userId: pp.userId, seed: pp.seed }))
    );
  }

  if (poolA.id === poolB.id) {
    // Échange de position (seed) au sein de la même poule
    const updated = poolA.players
      .map(pp => {
        if (pp.userId === userIdA) return { userId: pp.userId, seed: ppB.seed };
        if (pp.userId === userIdB) return { userId: pp.userId, seed: ppA.seed };
        return { userId: pp.userId, seed: pp.seed };
      })
      .sort((a, b) => a.seed - b.seed);
    newPlayersByPoolId.set(poolA.id, updated);
  } else {
    // Échange entre deux poules différentes, puis tri par moyenne descendante dans chaque poule
    const newPoolAUsers = poolA.players
      .map(pp => (pp.userId === userIdA ? ppB.user : pp.user))
      .sort((a, b) => b.averagePoints - a.averagePoints);
    const newPoolBUsers = poolB.players
      .map(pp => (pp.userId === userIdB ? ppA.user : pp.user))
      .sort((a, b) => b.averagePoints - a.averagePoints);

    newPlayersByPoolId.set(
      poolA.id,
      newPoolAUsers.map((u, idx) => ({ userId: u.id, seed: idx + 1 }))
    );
    newPlayersByPoolId.set(
      poolB.id,
      newPoolBUsers.map((u, idx) => ({ userId: u.id, seed: idx + 1 }))
    );
  }

  // Reconstruit la BDD dans une transaction atomique
  await prisma.$transaction(async tx => {
    const poolsToRewritePlayers = poolA.id === poolB.id ? [poolA.id] : [poolA.id, poolB.id];

    await tx.poolPlayer.deleteMany({
      where: { poolId: { in: poolsToRewritePlayers } }
    });

    for (const pid of poolsToRewritePlayers) {
      const entries = newPlayersByPoolId.get(pid) || [];
      for (const entry of entries) {
        await tx.poolPlayer.create({
          data: { poolId: pid, userId: entry.userId, seed: entry.seed }
        });
      }
    }

    // Supprime et recrée les matchs des poules impactées
    await tx.match.deleteMany({
      where: { poolId: { in: affectedPools.map(p => p.id) } }
    });

    if (!session.isTournament) {
      for (const p of affectedPools) {
        const pU = newPlayersByPoolId.get(p.id) || [];
        if (pU.length === 4) {
          await tx.match.create({ data: { poolId: p.id, order: 1, team1Player1Id: pU[0].userId, team1Player2Id: pU[3].userId, team2Player1Id: pU[1].userId, team2Player2Id: pU[2].userId } });
          await tx.match.create({ data: { poolId: p.id, order: 2, team1Player1Id: pU[0].userId, team1Player2Id: pU[2].userId, team2Player1Id: pU[1].userId, team2Player2Id: pU[3].userId } });
          await tx.match.create({ data: { poolId: p.id, order: 3, team1Player1Id: pU[0].userId, team1Player2Id: pU[1].userId, team2Player1Id: pU[2].userId, team2Player2Id: pU[3].userId } });
        }
      }
    } else {
      const totalPools = session.pools.length;
      const handledPairBases = new Set<number>();

      for (const p of affectedPools) {
        const isOrphan = totalPools % 2 === 1 && p.level === totalPools;
        if (isOrphan) {
          const pU = newPlayersByPoolId.get(p.id) || [];
          if (pU.length === 4) {
            await tx.match.create({ data: { poolId: p.id, order: 1, team1Player1Id: pU[0].userId, team1Player2Id: pU[3].userId, team2Player1Id: pU[1].userId, team2Player2Id: pU[2].userId } });
            await tx.match.create({ data: { poolId: p.id, order: 2, team1Player1Id: pU[0].userId, team1Player2Id: pU[2].userId, team2Player1Id: pU[1].userId, team2Player2Id: pU[3].userId } });
            await tx.match.create({ data: { poolId: p.id, order: 3, team1Player1Id: pU[0].userId, team1Player2Id: pU[1].userId, team2Player1Id: pU[2].userId, team2Player2Id: pU[3].userId } });
          }
          continue;
        }

        const baseLevel = p.level % 2 === 1 ? p.level : p.level - 1;
        if (handledPairBases.has(baseLevel)) continue;
        handledPairBases.add(baseLevel);

        const pOdd = session.pools.find(x => x.level === baseLevel);
        const pEven = session.pools.find(x => x.level === baseLevel + 1);
        if (!pOdd || !pEven) continue;

        const pA = newPlayersByPoolId.get(pOdd.id) || [];
        const pB = newPlayersByPoolId.get(pEven.id) || [];
        if (pA.length === 4 && pB.length === 4) {
          const eq1 = { p1: pA[0].userId, p2: pB[3].userId };
          const eq2 = { p1: pA[1].userId, p2: pB[2].userId };
          const eq3 = { p1: pA[2].userId, p2: pB[1].userId };
          const eq4 = { p1: pA[3].userId, p2: pB[0].userId };

          await tx.match.create({ data: { poolId: pOdd.id, order: 1, team1Player1Id: eq1.p1, team1Player2Id: eq1.p2, team2Player1Id: eq4.p1, team2Player2Id: eq4.p2 } });
          await tx.match.create({ data: { poolId: pOdd.id, order: 2, team1Player1Id: eq1.p1, team1Player2Id: eq1.p2, team2Player1Id: eq3.p1, team2Player2Id: eq3.p2 } });
          await tx.match.create({ data: { poolId: pOdd.id, order: 3, team1Player1Id: eq1.p1, team1Player2Id: eq1.p2, team2Player1Id: eq2.p1, team2Player2Id: eq2.p2 } });

          await tx.match.create({ data: { poolId: pEven.id, order: 1, team1Player1Id: eq2.p1, team1Player2Id: eq2.p2, team2Player1Id: eq3.p1, team2Player2Id: eq3.p2 } });
          await tx.match.create({ data: { poolId: pEven.id, order: 2, team1Player1Id: eq2.p1, team1Player2Id: eq2.p2, team2Player1Id: eq4.p1, team2Player2Id: eq4.p2 } });
          await tx.match.create({ data: { poolId: pEven.id, order: 3, team1Player1Id: eq3.p1, team1Player2Id: eq3.p2, team2Player1Id: eq4.p1, team2Player2Id: eq4.p2 } });
        }
      }
    }

    const nameA = ppA.user.nickname || ppA.user.name;
    const nameB = ppB.user.nickname || ppB.user.name;
    await tx.activityLog.create({
      data: {
        sessionId,
        message: `Admin - Échange manuel : ${nameA} (Poule #${poolA.level}) ↔ ${nameB} (Poule #${poolB.level})`
      }
    });
  });

  revalidatePath(`/session/${sessionId}`);
  revalidatePath(`/`);
  revalidatePath(`/admin`);
  for (const p of affectedPools) {
    revalidatePath(`/pool/${p.id}`);
  }

  return { ok: true };
}
