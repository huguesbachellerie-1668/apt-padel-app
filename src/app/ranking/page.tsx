import { getSessionUser } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { redirect } from "next/navigation";
import Link from "next/link";
import UserAvatar from "@/components/UserAvatar";
import { Trophy, BarChart3, Star, Medal, Users } from "lucide-react";

export default async function RankingPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const [players, activeSeason] = await Promise.all([
    prisma.user.findMany({
      where: {
        totalMatches: { gt: 0 }
      },
      orderBy: { averagePoints: 'desc' }
    }),
    prisma.season.findFirst({
      where: { isActive: true }
    })
  ]);

  const topThree = players.slice(0, 3);

  return (
    <div className="space-y-6 pb-10">
      {/* Hero Banner */}
      <section className="hero-court-banner rounded-3xl p-6 sm:p-7 text-white shadow-lg">
        <div className="relative z-10 flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 bg-[#E5A410] text-[#091628] text-[10px] font-extrabold px-2.5 py-0.5 rounded-full uppercase tracking-wider">
              <Trophy size={11} />
              <span>{activeSeason?.name || 'Saison en cours'}</span>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-wide text-white leading-none">
              Classement APT
            </h1>
            <p className="text-sm text-[#C3E1F7] font-medium">
              Actualisé automatiquement après chaque session validée
            </p>
          </div>
          <div className="inline-flex items-center gap-2 bg-white/10 border border-white/15 px-4 py-2 rounded-2xl text-sm font-bold text-white tabular-nums">
            <Users size={16} className="text-[#F06D16]" />
            <span>{players.length} joueurs classés</span>
          </div>
        </div>
      </section>

      {/* Podium Top 3 */}
      {topThree.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {topThree.map((player, idx) => {
            const isFirst = idx === 0;
            const isSecond = idx === 1;
            const cardStyle = isFirst
              ? 'bg-gradient-to-br from-[#FEF7E0] via-white to-[#FEF7E0]/60 border-[#FDE5A0] ring-1 ring-[#E5A410]/40'
              : isSecond
                ? 'bg-gradient-to-br from-slate-50 via-white to-slate-100/60 border-slate-300'
                : 'bg-gradient-to-br from-[#FFF1E6] via-white to-[#FFF1E6]/50 border-[#FED7BA]';
            const badgeStyle = isFirst
              ? 'bg-[#E5A410] text-[#091628]'
              : isSecond
                ? 'bg-slate-600 text-white'
                : 'bg-[#D95B09] text-white';

            return (
              <Link
                key={player.id}
                href={`/profile/${player.id}`}
                className={`rounded-3xl border p-5 shadow-sm hover:shadow-md transition-all flex flex-col justify-between gap-4 ${cardStyle}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={`inline-flex items-center gap-1.5 text-xs font-extrabold px-3 py-1 rounded-full uppercase tracking-wider ${badgeStyle}`}>
                    {isFirst ? <Trophy size={13} /> : <Medal size={13} />}
                    <span>#{idx + 1}</span>
                  </span>
                  <span className="text-[11px] font-bold text-slate-500 tabular-nums">
                    {Math.round(player.totalMatches / 3)} sess.
                  </span>
                </div>

                <div className="flex items-center gap-3.5">
                  <UserAvatar
                    avatarUrl={player.avatarUrl}
                    name={player.name}
                    nickname={player.nickname}
                    className={`w-14 h-14 text-lg border-2 shrink-0 ${
                      isFirst ? 'border-[#E5A410]' : isSecond ? 'border-slate-300' : 'border-[#F06D16]'
                    }`}
                    fallbackClassName="bg-[#0E223D] text-white"
                  />
                  <div className="min-w-0">
                    <div className="font-extrabold text-[#0E223D] text-lg uppercase truncate flex items-center gap-1">
                      {(player.stars || 0) > 0 && (
                        <span className="inline-flex items-center gap-0.5 text-[#E5A410]">
                          {Array.from({ length: player.stars }).map((_, sIdx) => (
                            <Star key={sIdx} size={12} className="fill-[#E5A410] text-[#E5A410]" />
                          ))}
                        </span>
                      )}
                      <span className="truncate">{player.nickname || player.name}</span>
                    </div>
                    {player.nickname && (
                      <p className="text-xs font-medium text-slate-500 truncate">{player.name}</p>
                    )}
                  </div>
                </div>

                <div className="flex items-end justify-between pt-3 border-t border-slate-200/70">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Moyenne</span>
                    <span className="font-display text-3xl font-extrabold text-[#1467A3] tabular-nums leading-none">
                      {player.averagePoints.toFixed(2).replace('.', ',')}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-xs font-extrabold tabular-nums">
                    <span className="bg-[#E6F7F0] text-[#0E8F5B] px-2 py-0.5 rounded-md border border-emerald-200">
                      {player.tops} TOP
                    </span>
                    <span className="bg-[#FEECEB] text-[#DC2626] px-2 py-0.5 rounded-md border border-red-200">
                      {player.flops} FLOP
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {/* Full Ranking Table */}
      <div className="card-club rounded-3xl overflow-hidden">
        <div className="overflow-x-auto overflow-y-auto max-h-[75vh]">
          <table className="min-w-full divide-y divide-slate-200">
            <thead className="sticky top-0 z-20 shadow-xs">
              <tr className="bg-[#0E223D] text-slate-200 text-[11px] font-extrabold uppercase tracking-wider">
                <th scope="col" className="px-4 py-3.5 text-left">Rang</th>
                <th scope="col" className="px-4 py-3.5 text-left">Joueur</th>
                <th scope="col" className="px-4 py-3.5 text-center text-[#C3E1F7]">Moyenne pts</th>
                <th scope="col" className="px-4 py-3.5 text-center text-emerald-300">Tops</th>
                <th scope="col" className="px-4 py-3.5 text-center text-red-300">Flops</th>
                <th scope="col" className="px-4 py-3.5 text-center">Sessions</th>
                <th scope="col" className="px-4 py-3.5 text-center">Matchs</th>
                <th scope="col" className="px-4 py-3.5 text-center">Points Totaux</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-slate-100 tabular-nums">
              {players.map((player, index: number) => {
                const isCurrentUser = player.id === user.id;

                return (
                  <tr
                    key={player.id}
                    className={`${isCurrentUser ? 'bg-[#FFF1E6]/80' : 'hover:bg-[#F8FAFC]'} transition-colors`}
                  >
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <div className={`flex items-center justify-center w-8 h-8 rounded-xl font-display font-extrabold text-base ${
                        index === 0
                          ? 'bg-[#E5A410] text-[#091628]'
                          : index === 1
                            ? 'bg-slate-200 text-[#0E223D]'
                            : index === 2
                              ? 'bg-[#FED7BA] text-[#9A3412]'
                              : 'bg-slate-100 text-slate-600'
                      }`}>
                        {index + 1}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <Link
                        href={`/profile/${player.id}`}
                        title="Voir le profil et les statistiques"
                        className="flex items-center gap-3 group"
                      >
                        <UserAvatar
                          avatarUrl={player.avatarUrl}
                          name={player.name}
                          nickname={player.nickname}
                          className="w-10 h-10 text-sm border border-slate-200 shrink-0"
                          fallbackClassName="bg-[#0E223D] text-white"
                        />
                        <div className="flex flex-col">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {(player.stars || 0) > 0 && (
                              <span className="inline-flex items-center gap-0.5 text-[#E5A410]">
                                {Array.from({ length: player.stars }).map((_, sIdx) => (
                                  <Star key={sIdx} size={12} className="fill-[#E5A410] text-[#E5A410]" />
                                ))}
                              </span>
                            )}
                            <span className={`font-extrabold uppercase tracking-tight text-sm sm:text-base transition-colors ${
                              isCurrentUser
                                ? 'text-[#D95B09] group-hover:text-[#B84A05]'
                                : 'text-[#0E223D] group-hover:text-[#1467A3]'
                            }`}>
                              {player.nickname || player.name}
                            </span>
                            {isCurrentUser && (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-[#F06D16] text-white">
                                Vous
                              </span>
                            )}
                          </div>
                          {player.nickname && (
                            <span className="text-xs font-medium text-slate-400">
                              {player.name}
                            </span>
                          )}
                        </div>
                        <span className="ml-1 shrink-0 flex items-center justify-center w-8 h-8 bg-[#F8FAFC] text-slate-400 rounded-xl border border-slate-200 group-hover:bg-[#0E223D] group-hover:text-white group-hover:border-[#0E223D] transition-all">
                          <BarChart3 size={15} />
                        </span>
                      </Link>
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap text-center">
                      <div className="font-display text-2xl font-extrabold text-[#1467A3]">
                        {player.averagePoints.toFixed(2).replace('.', ',')}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap text-center text-sm font-extrabold">
                      {player.tops > 0 ? <span className="text-[#0E8F5B]">{player.tops}</span> : <span className="text-slate-300">-</span>}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap text-center text-sm font-extrabold">
                      {player.flops > 0 ? <span className="text-[#DC2626]">{player.flops}</span> : <span className="text-slate-300">-</span>}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap text-center text-sm text-slate-600 font-bold">
                      {Math.round(player.totalMatches / 3)}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap text-center text-sm text-slate-600 font-bold">
                      {player.totalMatches}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap text-center text-sm text-slate-600 font-bold">
                      {Math.floor(player.points)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
