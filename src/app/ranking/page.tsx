import { getSessionUser } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { redirect } from "next/navigation";
import Link from "next/link";
import UserAvatar from "@/components/UserAvatar";
import { Star } from "lucide-react";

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

  // Ordre olympique du podium (exact maquette : #2 à gauche, #1 au centre surélevé, #3 à droite)
  const podiumOrder = players.length >= 3
    ? [
        { p: players[1], rank: 2 },
        { p: players[0], rank: 1 },
        { p: players[2], rank: 3 },
      ]
    : players.map((p, i) => ({ p, rank: i + 1 }));

  return (
    <div className="flex flex-col gap-[18px] pb-10">
      <div>
        <div className="section-eyebrow">
          {activeSeason?.name || 'Saison en cours'} · Actualisé après chaque session
        </div>
        <h1 className="section-title">Classement Officiel APT</h1>
      </div>

      {/* PODIUM TOP 3 EXACT MAQUETTE */}
      {podiumOrder.length > 0 && (
        <div className="grid grid-cols-3 gap-2 sm:gap-3.5 items-end">
          {podiumOrder.map(({ p, rank }) => {
            const isFirst = rank === 1;
            return (
              <Link
                key={p.id}
                href={`/profile/${p.id}`}
                className="rounded-[20px] border text-center flex flex-col items-center gap-1.5 transition-all hover:shadow-md no-underline"
                style={
                  isFirst
                    ? {
                        background: 'linear-gradient(180deg, #FFFDF5 0%, #FFFFFF 100%)',
                        borderColor: 'var(--gold-200)',
                        padding: '22px 12px 20px',
                        boxShadow: '0 12px 26px -10px rgba(229, 164, 16, 0.32)'
                      }
                    : {
                        background: '#fff',
                        borderColor: 'var(--border)',
                        padding: '16px 12px',
                        boxShadow: 'var(--shadow-sm)'
                      }
                }
              >
                <span
                  className="font-display text-[13px] font-extrabold px-2.5 py-0.5 rounded-full tracking-[0.06em]"
                  style={
                    rank === 1
                      ? { background: 'var(--gold-500)', color: 'var(--navy-950)' }
                      : rank === 2
                        ? { background: '#E2E8F0', color: '#334155' }
                        : { background: '#FED7BA', color: '#9A3412' }
                  }
                >
                  #{rank}
                </span>

                <UserAvatar
                  avatarUrl={p.avatarUrl}
                  name={p.name}
                  nickname={p.nickname}
                  className={isFirst ? 'w-14 h-14 sm:w-[68px] sm:h-[68px] text-xl' : 'w-11 h-11 sm:w-[52px] sm:h-[52px] text-base'}
                  fallbackClassName={isFirst ? 'bg-gradient-to-br from-[#B47B05] to-[#F4C430] text-white' : 'bg-[#0E223D] text-white'}
                />

                <div className="text-[13px] sm:text-[15px] font-extrabold text-[#0E223D] mt-0.5 truncate max-w-full">
                  {p.nickname || p.name.split(' ')[0]}
                </div>
                <div
                  className="font-display tabular-nums text-[24px] sm:text-[28px] font-extrabold leading-none"
                  style={{ color: isFirst ? '#B47B05' : 'var(--court-600)' }}
                >
                  {p.averagePoints.toFixed(2).replace('.', ',')}
                </div>
                <div className="text-[10.5px] sm:text-[11px] text-[#7F91AA] font-semibold tabular-nums">
                  {p.tops} TOP · {Math.round(p.totalMatches / 3)} sess.
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {/* TABLEAU COMPLET EXACT MAQUETTE */}
      <div className="pro-table-wrap">
        <div className="overflow-x-auto overflow-y-auto max-h-[75vh]">
          <table className="pro-table">
            <thead className="sticky top-0 z-20">
              <tr>
                <th>Rang</th>
                <th>Joueur</th>
                <th className="text-center">Moyenne</th>
                <th className="text-center">Tops</th>
                <th className="text-center">Flops</th>
                <th className="text-center">Sessions</th>
                <th className="text-center">Matchs</th>
                <th className="text-right">Pts totaux</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {players.map((player, index: number) => {
                const isCurrentUser = player.id === user.id;

                return (
                  <tr key={player.id} className={isCurrentUser ? 'is-me-row' : ''}>
                    <td>
                      <span
                        className="font-display inline-flex items-center justify-center w-7 h-7 rounded-[9px] font-extrabold text-[15px]"
                        style={{
                          background: index < 3 ? 'var(--navy-900)' : 'var(--surface-soft)',
                          color: index < 3 ? '#fff' : 'var(--navy-900)'
                        }}
                      >
                        {index + 1}
                      </span>
                    </td>
                    <td>
                      <Link href={`/profile/${player.id}`} className="flex items-center gap-2.5 group no-underline">
                        <UserAvatar
                          avatarUrl={player.avatarUrl}
                          name={player.name}
                          nickname={player.nickname}
                          className="w-8 h-8 text-xs shrink-0"
                          fallbackClassName="bg-[#0E223D] text-white"
                        />
                        <div>
                          <div className="font-extrabold text-[#0E223D] group-hover:text-[#1467A3] transition-colors flex items-center gap-1.5">
                            {(player.stars || 0) > 0 && (
                              <span className="inline-flex items-center gap-0.5 text-[#E5A410]">
                                {Array.from({ length: player.stars }).map((_, sIdx) => (
                                  <Star key={sIdx} size={12} className="fill-[#E5A410] text-[#E5A410]" />
                                ))}
                              </span>
                            )}
                            <span>{player.nickname || player.name}</span>
                            {isCurrentUser && (
                              <span className="pro-badge pro-badge-pala" style={{ padding: '1px 6px', fontSize: '10px' }}>
                                Vous
                              </span>
                            )}
                          </div>
                          {player.nickname && (
                            <div className="text-[11.5px] text-[#7F91AA]">{player.name}</div>
                          )}
                        </div>
                      </Link>
                    </td>
                    <td className="text-center font-extrabold text-[16px]" style={{ color: 'var(--court-600)' }}>
                      {player.averagePoints.toFixed(2).replace('.', ',')}
                    </td>
                    <td className="text-center font-bold" style={{ color: player.tops > 0 ? 'var(--win-600)' : '#CBD5E1' }}>
                      {player.tops || '–'}
                    </td>
                    <td className="text-center font-bold" style={{ color: player.flops > 0 ? 'var(--loss-600)' : '#CBD5E1' }}>
                      {player.flops || '–'}
                    </td>
                    <td className="text-center font-semibold text-[#4E607A]">
                      {Math.round(player.totalMatches / 3)}
                    </td>
                    <td className="text-center font-semibold text-[#4E607A]">
                      {player.totalMatches}
                    </td>
                    <td className="text-right font-bold text-[#0E223D]">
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
