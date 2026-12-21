import { getSessionUser } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { redirect } from "next/navigation";
import { createPlayer } from "./actions";
import AdminPlayerList from "./AdminPlayerList";
import BackButton from "@/components/BackButton";
import SubmitButton from "@/components/SubmitButton";
import { Users, UserPlus, ChevronDown } from "lucide-react";

export default async function AdminPlayersPage() {
  const user = await getSessionUser();
  if (!user || user.role === 'JOUEUR') redirect("/");

  const playersQuery = await prisma.user.findMany();
  const players = playersQuery.sort((a, b) =>
    (a.nickname || a.name).toLowerCase().localeCompare((b.nickname || b.name).toLowerCase())
  );

  return (
    <div className="flex flex-col gap-[18px] max-w-6xl mx-auto pb-12">
      <div>
        <BackButton fallback="/admin" />
        <div className="mt-2">
          <div className="section-eyebrow">Admin · Annuaire &amp; Droits</div>
          <h1 className="section-title">Gestion des Joueurs ({players.length})</h1>
        </div>
      </div>

      {/* CREATE FORM (replié par défaut) */}
      <details className="card-club rounded-3xl overflow-hidden group border-2 border-emerald-200">
        <summary className="p-5 sm:px-6 cursor-pointer list-none flex items-center justify-between font-extrabold text-base sm:text-lg text-[#0E8F5B] bg-[#E6F7F0]/50 hover:bg-[#E6F7F0] transition-colors [&::-webkit-details-marker]:hidden">
          <div className="flex items-center gap-2.5">
            <UserPlus size={20} />
            <span>Inscrire un nouveau joueur</span>
          </div>
          <ChevronDown size={20} className="group-open:rotate-180 transition-transform duration-200" />
        </summary>
        <div className="p-5 sm:p-6 bg-white border-t border-emerald-100">
          <form action={createPlayer} className="flex flex-wrap gap-3.5 items-end">
            <div className="flex-1 min-w-[160px]">
              <label className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 block mb-1">Prénom &amp; Nom</label>
              <input name="name" type="text" required className="w-full p-2.5 border border-slate-200 bg-[#F8FAFC] rounded-xl focus:bg-white focus:border-[#1C82C9] font-bold text-sm text-[#0E223D] focus:outline-none" />
            </div>
            <div className="w-32 min-w-[110px]">
              <label className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 block mb-1">Surnom</label>
              <input name="nickname" type="text" className="w-full p-2.5 border border-slate-200 bg-[#F8FAFC] rounded-xl focus:bg-white focus:border-[#1C82C9] text-sm font-bold text-[#0E223D] focus:outline-none" />
            </div>
            <div className="flex-1 min-w-[160px]">
              <label className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 block mb-1">Email <span className="font-normal lowercase text-slate-400">(optionnel)</span></label>
              <input name="email" type="email" placeholder="Généré par défaut" className="w-full p-2.5 border border-slate-200 bg-[#F8FAFC] rounded-xl focus:bg-white focus:border-[#1C82C9] focus:outline-none text-sm" />
            </div>
            <div className="w-36 min-w-[130px]">
              <label className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 block mb-1">Téléphone</label>
              <input name="phone" type="tel" className="w-full p-2.5 border border-slate-200 bg-[#F8FAFC] rounded-xl focus:bg-white focus:border-[#1C82C9] focus:outline-none text-sm" />
            </div>
            <div className="w-32">
              <label className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 block mb-1">Rôle</label>
              <select name="role" className="w-full p-2.5 border border-slate-200 rounded-xl text-sm font-bold text-[#0E223D] focus:outline-none focus:border-[#1C82C9] bg-white">
                <option value="JOUEUR">Joueur</option>
                <option value="ORGA">Vice-Président</option>
                <option value="TRESORIER">Trésorier</option>
                {user.role === 'PRESIDENT' && <option value="PRESIDENT">Président</option>}
              </select>
            </div>
            <div className="w-24">
              <label className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 block mb-1">Points</label>
              <input name="points" type="number" step="0.01" defaultValue="0" className="w-full p-2.5 border border-slate-200 rounded-xl font-extrabold text-center text-[#D95B09] text-sm focus:outline-none focus:border-[#1C82C9]" />
            </div>
            <div className="w-20">
              <label className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 block mb-1">Sessions</label>
              <input name="sessions" type="number" defaultValue="0" className="w-full p-2.5 border border-slate-200 rounded-xl text-center font-bold text-sm focus:outline-none focus:border-[#1C82C9]" />
            </div>
            <div className="w-36">
              <label className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 block mb-1">Inscription</label>
              <input name="createdAt" type="date" defaultValue={new Date().toISOString().split('T')[0]} className="w-full p-2.5 border border-slate-200 rounded-xl text-xs text-[#0E223D] bg-white font-bold focus:outline-none focus:border-[#1C82C9]" />
            </div>
            <SubmitButton pendingText="Création..." className="bg-[#0E8F5B] hover:bg-[#0B7349] text-white font-extrabold py-2.5 px-6 rounded-xl shadow-sm transition-colors text-sm h-[42px] cursor-pointer">
              Créer
            </SubmitButton>
          </form>
        </div>
      </details>

      <AdminPlayerList initialPlayers={players} initialClubs={[]} currentUserRole={user.role} />
    </div>
  );
}
