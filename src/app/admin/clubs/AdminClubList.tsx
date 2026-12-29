'use client'

import { useState } from "react";
import SubmitButton from "@/components/SubmitButton";
import { updateClub, deleteClub } from "./actions";
import { Prisma } from '@prisma/client';
import { Edit3, Trash2, MapPin, Phone } from "lucide-react";

function sanitizeTelHref(phone: string) {
  return `tel:${phone.replace(/[^\d+]/g, '')}`;
}

export default function AdminClubList({ initialClubs }: { initialClubs: Prisma.ClubGetPayload<Record<string, never>>[] }) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const clubs = initialClubs;

  return (
    <div className="card-club rounded-3xl overflow-hidden">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200">
          <thead>
            <tr className="bg-[#F8FAFC] text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
              <th scope="col" className="px-6 py-3.5 text-left">Identité / Lieu</th>
              <th scope="col" className="px-6 py-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {clubs.length === 0 && (
              <tr>
                <td colSpan={2} className="px-6 py-12 text-center text-slate-500 font-medium italic">
                  Aucun club enregistré pour le moment.
                </td>
              </tr>
            )}

            {clubs.map(club => {
              const editMode = editingId === club.id;

              if (editMode) {
                return (
                  <tr key={club.id} className="bg-[#F8FAFC]">
                    <td colSpan={2} className="p-4 sm:p-6">
                      <form
                        action={async (formData) => {
                          await updateClub(formData);
                          setEditingId(null);
                        }}
                        className="flex flex-col gap-4"
                      >
                        <input type="hidden" name="id" value={club.id} />

                        <div className="flex flex-wrap gap-3.5 items-start">
                          <div className="flex-[1.5] w-full min-w-[200px]">
                            <label className="text-[11px] font-extrabold text-slate-500 uppercase block mb-1">Nom du Club</label>
                            <input name="name" type="text" defaultValue={club.name} required className="w-full p-3 border border-slate-200 rounded-xl text-sm font-bold text-[#0E223D] bg-white focus:outline-none focus:border-[#1C82C9]" />
                          </div>
                          <div className="flex-1 w-full min-w-[150px]">
                            <label className="text-[11px] font-extrabold text-slate-500 uppercase block mb-1">Ville (CP)</label>
                            <input name="city" type="text" defaultValue={club.city} required className="w-full p-3 border border-slate-200 rounded-xl text-sm font-medium text-[#0E223D] bg-white focus:outline-none focus:border-[#1C82C9]" />
                          </div>
                          <div className="flex-[2] w-full min-w-[220px]">
                            <label className="text-[11px] font-extrabold text-slate-500 uppercase block mb-1">Adresse Complète</label>
                            <input name="address" type="text" defaultValue={club.address} required className="w-full p-3 border border-slate-200 rounded-xl text-sm font-medium text-[#0E223D] bg-white focus:outline-none focus:border-[#1C82C9]" />
                          </div>
                          <div className="flex-1 w-full min-w-[160px]">
                            <label className="text-[11px] font-extrabold text-slate-500 uppercase block mb-1">Téléphone</label>
                            <input name="phone" type="tel" defaultValue={club.phone || ""} placeholder="Ex: 05 56 00 00 00" className="w-full p-3 border border-slate-200 rounded-xl text-sm font-bold text-[#0E223D] bg-white focus:outline-none focus:border-[#1C82C9] tabular-nums" />
                          </div>
                        </div>

                        <div className="flex gap-2 justify-end">
                          <button type="button" onClick={() => setEditingId(null)} className="px-5 py-2.5 rounded-xl font-bold text-xs sm:text-sm text-slate-600 bg-slate-200 hover:bg-slate-300 transition-colors cursor-pointer">
                            Annuler
                          </button>
                          <SubmitButton pendingText="Enregistrement..." className="px-5 py-2.5 rounded-xl font-extrabold text-xs sm:text-sm text-white bg-[#0E223D] hover:bg-[#16335A] transition-colors cursor-pointer">
                            Enregistrer les modifications
                          </SubmitButton>
                        </div>
                      </form>
                    </td>
                  </tr>
                );
              }

              return (
                <tr key={club.id} className="hover:bg-[#F8FAFC] transition-colors">
                  <td className="px-6 py-4">
                    <div className="flex gap-3.5 items-center">
                      <div className="w-11 h-11 rounded-2xl bg-[#E6F3FC] text-[#1467A3] border border-[#C3E1F7] flex items-center justify-center font-display font-extrabold text-xl shrink-0">
                        {club.name.charAt(0)}
                      </div>
                      <div>
                        <div className="font-extrabold text-base text-[#0E223D] leading-tight">{club.name}</div>
                        <div className="text-xs font-bold text-[#1467A3] mt-0.5 inline-flex items-center gap-1">
                          <MapPin size={12} />
                          <span>{club.city}</span>
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">{club.address}</div>
                        {club.phone && (
                          <a
                            href={sanitizeTelHref(club.phone)}
                            className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-extrabold text-[#0E8F5B] bg-[#E6F7F0] hover:bg-[#0E8F5B] hover:text-white border border-emerald-200 px-2.5 py-1 rounded-full transition-colors tabular-nums"
                          >
                            <Phone size={12} />
                            <span>{club.phone}</span>
                          </a>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right">
                    <div className="flex gap-2 justify-end">
                      <button
                        type="button"
                        onClick={() => setEditingId(club.id)}
                        className="bg-[#F8FAFC] hover:bg-[#E6F3FC] text-[#0E223D] border border-slate-200 hover:border-[#C3E1F7] p-2.5 rounded-xl transition-colors cursor-pointer"
                        title="Modifier ce club"
                      >
                        <Edit3 size={16} />
                      </button>
                      <form
                        action={async (formData) => {
                          const ok = window.confirm('Êtes-vous sûr de vouloir supprimer définitivement ce club ?');
                          if (ok) {
                            try {
                              await deleteClub(formData);
                            } catch (e) {
                              alert(e instanceof Error ? e.message : String(e));
                            }
                          }
                        }}
                      >
                        <input type="hidden" name="id" value={club.id} />
                        <SubmitButton pendingText="..." className="bg-[#FEECEB] hover:bg-[#DC2626] text-[#DC2626] hover:text-white border border-red-200 hover:border-[#DC2626] p-2.5 rounded-xl transition-colors cursor-pointer" title="Supprimer">
                          <Trash2 size={16} />
                        </SubmitButton>
                      </form>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
