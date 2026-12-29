import { getSessionUser } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { redirect } from "next/navigation";
import AdminClubList from "./AdminClubList";
import SubmitButton from "@/components/SubmitButton";
import BackButton from "@/components/BackButton";
import { createClub } from "./actions";
import { Plus, ChevronDown } from "lucide-react";

export default async function AdminClubsPage() {
  const user = await getSessionUser();
  if (!user || user.role === 'JOUEUR') redirect("/");

  const clubs = await prisma.club.findMany({
    orderBy: { name: 'asc' }
  });

  return (
    <div className="flex flex-col gap-[18px] max-w-6xl mx-auto pb-12">
      <div>
        <BackButton fallback="/admin" />
        <div className="mt-2">
          <div className="section-eyebrow">Admin · Lieux de jeu</div>
          <h1 className="section-title">Clubs de Padel ({clubs.length})</h1>
        </div>
      </div>

      {/* CREATE FORM (replié par défaut) */}
      <details className="group card-club p-5 sm:p-6 rounded-3xl">
        <summary className="flex cursor-pointer items-center justify-between gap-4 list-none select-none [&::-webkit-details-marker]:hidden">
          <h2 className="font-display text-xl font-extrabold uppercase tracking-wide text-[#0E223D] flex items-center gap-2">
            <Plus size={18} className="text-[#1467A3]" />
            <span>Ajouter un nouveau club</span>
          </h2>
          <ChevronDown size={20} className="text-slate-400 transition-transform group-open:rotate-180 shrink-0" />
        </summary>

        <form action={createClub} className="mt-5 pt-4 border-t border-slate-100 grid grid-cols-1 md:grid-cols-12 gap-3.5 items-end">
          <div className="md:col-span-3 flex flex-col gap-1.5">
            <label className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">Nom du Club</label>
            <input type="text" name="name" required placeholder="Ex: BIG PADEL" className="w-full text-sm font-bold text-[#0E223D] placeholder:font-normal p-3 rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:border-[#1C82C9] outline-none transition-all" />
          </div>
          <div className="md:col-span-3 flex flex-col gap-1.5">
            <label className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">Ville (Code Postal)</label>
            <input type="text" name="city" required placeholder="Ex: Mérignac (33700)" className="w-full text-sm font-medium text-[#0E223D] p-3 rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:border-[#1C82C9] outline-none transition-all" />
          </div>
          <div className="md:col-span-3 flex flex-col gap-1.5">
            <label className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">Adresse complète</label>
            <input type="text" name="address" required placeholder="Ex: Décathlon Village, 5 Rue Hipparque" className="w-full text-sm font-medium text-[#0E223D] p-3 rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:border-[#1C82C9] outline-none transition-all" />
          </div>
          <div className="md:col-span-2 flex flex-col gap-1.5">
            <label className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">Téléphone</label>
            <input type="tel" name="phone" placeholder="Ex: 05 56 00 00 00" className="w-full text-sm font-bold text-[#0E223D] placeholder:font-normal p-3 rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:border-[#1C82C9] outline-none transition-all tabular-nums" />
          </div>

          <div className="md:col-span-1">
            <SubmitButton pendingText="..." className="bg-[#0E223D] hover:bg-[#16335A] text-white font-extrabold py-3 px-4 rounded-xl shadow-sm transition-all h-[46px] w-full text-sm cursor-pointer">
              Ajouter
            </SubmitButton>
          </div>
        </form>
      </details>

      <AdminClubList initialClubs={clubs} />
    </div>
  );
}
