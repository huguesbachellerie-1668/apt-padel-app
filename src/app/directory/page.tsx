import { getSessionUser } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { redirect } from "next/navigation";
import DirectoryList from "./DirectoryList";
import { Users } from "lucide-react";

export default async function DirectoryPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const playersQuery = await prisma.user.findMany();
  const players = playersQuery.sort((a, b) =>
    (a.nickname || a.name).toLowerCase().localeCompare((b.nickname || b.name).toLowerCase())
  );

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-10">
      <section className="hero-court-banner rounded-3xl p-6 sm:p-7 text-white shadow-lg">
        <div className="relative z-10 flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 bg-white/10 border border-white/15 text-[#C3E1F7] text-[10px] font-extrabold px-2.5 py-0.5 rounded-full uppercase tracking-wider">
              <Users size={12} className="text-[#F06D16]" />
              <span>Communauté APT Bordeaux</span>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-wide text-white leading-none">
              Annuaire APT
            </h1>
            <p className="text-sm text-[#C3E1F7] font-medium">
              Coordonnées et profils de tous les joueurs du club
            </p>
          </div>
          <div className="inline-flex items-center gap-2 bg-white/10 border border-white/15 px-4 py-2 rounded-2xl text-sm font-bold text-white tabular-nums">
            <Users size={16} className="text-[#E5A410]" />
            <span>{players.length} membres</span>
          </div>
        </div>
      </section>

      <DirectoryList players={players} user={user} />
    </div>
  );
}
