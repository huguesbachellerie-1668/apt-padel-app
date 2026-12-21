import { getSessionUser } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { redirect } from "next/navigation";
import DirectoryList from "./DirectoryList";

export default async function DirectoryPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const playersQuery = await prisma.user.findMany();
  const players = playersQuery.sort((a, b) =>
    (a.nickname || a.name).toLowerCase().localeCompare((b.nickname || b.name).toLowerCase())
  );

  return (
    <div className="flex flex-col gap-[18px] max-w-5xl mx-auto pb-10">
      <div>
        <div className="section-eyebrow">Membres du club ({players.length})</div>
        <h1 className="section-title">Annuaire APT</h1>
      </div>

      <DirectoryList players={players} user={user} />
    </div>
  );
}
