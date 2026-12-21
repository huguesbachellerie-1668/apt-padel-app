import { getSessionUser } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { redirect } from "next/navigation";
import AdminClubList from "./AdminClubList";
import SubmitButton from "@/components/SubmitButton";
import BackButton from "@/components/BackButton";
import { createClub } from "./actions";
import { MapPin, Plus } from "lucide-react";

export default async function AdminClubsPage() {
  const user = await getSessionUser();
  if (!user || user.role === 'JOUEUR') redirect("/");

  const clubs = await prisma.club.findMany({
    orderBy: { name: 'asc' }
  });

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-12">
      <BackButton fallback="/admin" />

      <section className="hero-court-banner rounded-3xl p-6 sm:p-7 text-white shadow-lg">
        <div className="relative z-10 flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 bg-[#D95B09] text-white text-[10px] font-extrabold px-2.5 py-0.5 rounded-full uppercase tracking-wider">
              <MapPin size={11} />
              <span>Administration</span>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-wide text-white leading-none">
              Gestion des Clubs
            </h1>
            <p className="text-sm text-[#C3E1F7] font-medium">
              Dictionnaire des lieux de réservation récurrents
            </p>
          </div>
          <div className="inline-flex items-center gap-2 bg-white/10 border border-white/15 px-4 py-2 rounded-2xl text-sm font-bold text-white tabular-nums">
            <MapPin size={16} className="text-[#E5A410]" />
            <span>{clubs.length} clubs</span>
          </div>
        </div>
      </section>

      {/* CREATE FORM */}
      <div className="card-club p-5 sm:p-6 rounded-3xl">
        <h2 className="font-display text-xl font-extrabold uppercase tracking-wide text-[#0E223D] mb-4 flex items-center gap-2">
          <Plus size={18} className="text-[#1467A3]" />
          <span>Ajouter un nouveau club</span>
        </h2>

        <form action={createClub} className="flex flex-col md:flex-row gap-3.5 items-end">
          <div className="flex-1 w-full flex flex-col gap-1.5">
            <label className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">Nom du Club</label>
            <input type="text" name="name" required placeholder="Ex: BIG PADEL" className="w-full text-sm font-bold text-[#0E223D] placeholder:font-normal p-3 rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:border-[#1C82C9] outline-none transition-all" />
          </div>
          <div className="flex-1 w-full flex flex-col gap-1.5">
            <label className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">Ville (Code Postal)</label>
            <input type="text" name="city" required placeholder="Ex: Mérignac (33700)" className="w-full text-sm font-medium text-[#0E223D] p-3 rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:border-[#1C82C9] outline-none transition-all" />
          </div>
          <div className="flex-[1.5] w-full flex flex-col gap-1.5">
            <label className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">Adresse complète</label>
            <input type="text" name="address" required placeholder="Ex: Décathlon Village, 5 Rue Hipparque" className="w-full text-sm font-medium text-[#0E223D] p-3 rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:border-[#1C82C9] outline-none transition-all" />
          </div>

          <SubmitButton pendingText="Ajout..." className="bg-[#0E223D] hover:bg-[#16335A] text-white font-extrabold py-3 px-6 rounded-xl shadow-sm transition-all h-[46px] w-full md:w-auto text-sm cursor-pointer">
            Ajouter
          </SubmitButton>
        </form>
      </div>

      <AdminClubList initialClubs={clubs} />
    </div>
  );
}
