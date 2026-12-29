'use server'

import prisma from "@/lib/prisma"
import { getSessionUser } from "@/lib/auth"
import { revalidatePath } from "next/cache"
import { formatPhoneFr } from "@/lib/phone"

export async function createClub(formData: FormData) {
  const currUser = await getSessionUser();
  if (!currUser || !['PRESIDENT', 'ORGA', 'TRESORIER'].includes(currUser.role)) throw new Error("Unauthorized");

  const name = (formData.get('name') as string)?.trim();
  const city = (formData.get('city') as string)?.trim();
  const address = (formData.get('address') as string)?.trim();
  const phoneRaw = ((formData.get('phone') as string) || '').trim();
  const phone = phoneRaw ? formatPhoneFr(phoneRaw) : null;

  if (!name) return;

  await prisma.club.create({
    data: {
      name,
      city,
      address,
      phone
    }
  });

  revalidatePath('/admin/clubs');
  revalidatePath('/admin/terrains');
  revalidatePath('/admin');
}

export async function updateClub(formData: FormData) {
  const currUser = await getSessionUser();
  if (!currUser || !['PRESIDENT', 'ORGA', 'TRESORIER'].includes(currUser.role)) throw new Error("Unauthorized");

  const id = formData.get('id') as string;
  const name = (formData.get('name') as string)?.trim();
  const city = (formData.get('city') as string)?.trim();
  const address = (formData.get('address') as string)?.trim();
  const phoneRaw = ((formData.get('phone') as string) || '').trim();
  const phone = phoneRaw ? formatPhoneFr(phoneRaw) : null;

  if (!id || !name) return;

  await prisma.club.update({
    where: { id },
    data: { name, city, address, phone }
  });

  revalidatePath('/admin/clubs');
  revalidatePath('/admin/terrains');
  revalidatePath('/admin');
}

export async function deleteClub(formData: FormData) {
  const currUser = await getSessionUser();
  if (!currUser || !['PRESIDENT', 'ORGA', 'TRESORIER'].includes(currUser.role)) throw new Error("Unauthorized");

  const id = formData.get('id') as string;
  if (!id) return;

  // Verify if it is used in existing reservations
  const count = await prisma.courtReservation.count({
    where: { clubId: id }
  });

  if (count > 0) {
    throw new Error('Impossible de supprimer ce club car il est lié à des réservations existantes.');
  }

  await prisma.club.delete({
    where: { id }
  });

  revalidatePath('/admin/clubs');
  revalidatePath('/admin/terrains');
  revalidatePath('/admin');
}
