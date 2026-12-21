import { getSessionUser } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { redirect } from "next/navigation";
import Link from "next/link";
import {
  Landmark,
  Trophy,
  Calendar,
  Activity,
  Users,
  Flame,
  Archive,
  ChevronDown,
  ArrowRight,
  Inbox,
} from "lucide-react";

export default async function HistoryPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const pastSessions = await prisma.session.findMany({
    where: { status: 'TERMINEE' },
    orderBy: { date: 'desc' },
    include: {
      pools: true,
      registrations: { where: { status: { not: 'DESINSCRIT' } } },
      season: true
    }
  });

  const sessionsBySeason = pastSessions.reduce((acc, session) => {
    const sName = session.season?.name || "Saison Inconnue";
    if (!acc[sName]) acc[sName] = [];
    acc[sName].push(session);
    return acc;
  }, {} as Record<string, typeof pastSessions>);

  let histSessions = 0;
  let histMatches = 0;
  const histPlayers = new Set<string>();

  const allUsers = await prisma.user.findMany();
  const seasonMaxSessions: Record<string, number> = {};

  allUsers.forEach(u => {
    let playedHistorically = false;
    if (u.historicalStats && typeof u.historicalStats === 'object') {
      Object.entries(u.historicalStats).forEach(([key, val]) => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const v = val as any;
        if (v && typeof v === 'object' && v.totalMatches) {
          histMatches += v.totalMatches;
          playedHistorically = true;

          if (v.sessionsCount) {
            seasonMaxSessions[key] = Math.max(seasonMaxSessions[key] || 0, v.sessionsCount);
          }
        }
      });
    }
    if (playedHistorically) {
      histPlayers.add(u.id);
    }
  });

  histSessions = Object.values(seasonMaxSessions).reduce((a, b) => a + b, 0);
  histMatches = Math.round(histMatches / 4);

  const [dbSessionsCount, dbMatchesCount, uniquePlayersRaw, allPoolPlayers] = await Promise.all([
    prisma.session.count({
      where: { status: 'TERMINEE', isCounted: true, season: { name: { not: 'Saison 2025-2026' } } }
    }),
    prisma.match.count({
      where: { pool: { session: { status: 'TERMINEE', isCounted: true, season: { name: { not: 'Saison 2025-2026' } } } } }
    }),
    prisma.poolPlayer.findMany({
      where: { pool: { session: { status: 'TERMINEE', isCounted: true, season: { name: { not: 'Saison 2025-2026' } } } } },
      select: { userId: true },
      distinct: ['userId']
    }),
    prisma.poolPlayer.findMany({
      where: { pool: { session: { status: 'TERMINEE', isCounted: true, season: { name: { not: 'Saison 2025-2026' } } } } },
      include: { user: true }
    })
  ]);

  const totalSessions = dbSessionsCount + histSessions;
  const totalMatches = dbMatchesCount + histMatches;

  uniquePlayersRaw.forEach(p => histPlayers.add(p.userId));
  const totalUniquePlayers = histPlayers.size;

  const participationCount = new Map<string, { count: number; user: Prisma.UserGetPayload<Record<string, never>> }>();

  for (const u of allUsers) {
    if (u.historicalStats && typeof u.historicalStats === 'object') {
      let histCount = 0;
      Object.values(u.historicalStats).forEach(val => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const v = val as any;
        if (v && typeof v === 'object' && v.sessionsCount) {
          histCount += v.sessionsCount;
        }
      });
      if (histCount > 0) {
        participationCount.set(u.id, { count: histCount, user: u });
      }
    }
  }

  for (const pp of allPoolPlayers) {
    const existing = participationCount.get(pp.userId) || { count: 0, user: pp.user };
    existing.count++;
    participationCount.set(pp.userId, existing);
  }

  const topPlayers = Array.from(participationCount.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 3);

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-20">
      {/* Hero Banner */}
      <section className="hero-court-banner rounded-3xl p-6 sm:p-7 text-white shadow-lg">
        <div className="relative z-10 flex flex-col md:flex-row justify-between md:items-end gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 bg-white/10 border border-white/15 text-[#C3E1F7] text-[10px] font-extrabold px-2.5 py-0.5 rounded-full uppercase tracking-wider">
              <Landmark size={12} className="text-[#F06D16]" />
              <span>Mémoire du Club</span>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-wide text-white leading-none">
              Statistiques &amp; Historique APT
            </h1>
            <p className="text-sm text-[#C3E1F7] font-medium">
              L&apos;archive complète des sessions et des records du club
            </p>
          </div>
          <Link
            href="/history/archives"
            className="inline-flex items-center justify-center gap-2 bg-[#E5A410] hover:bg-[#D0930C] text-[#091628] font-extrabold py-2.5 px-5 rounded-xl transition-colors shadow-md text-sm shrink-0"
          >
            <Trophy size={16} />
            <span>Classements annuels</span>
            <ArrowRight size={15} />
          </Link>
        </div>
      </section>

      {/* KPI Section */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-gradient-to-br from-[#091628] via-[#0E223D] to-[#16335A] p-5 sm:p-6 rounded-3xl text-white shadow-md flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-300">Sessions</span>
            <Calendar size={18} className="text-[#C3E1F7]" />
          </div>
          <span className="font-display text-5xl font-extrabold tabular-nums leading-none">{totalSessions}</span>
        </div>

        <div className="bg-gradient-to-br from-[#D95B09] to-[#F06D16] p-5 sm:p-6 rounded-3xl text-white shadow-md flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#FFF1E6]">Matchs Joués</span>
            <Activity size={18} className="text-[#FFF1E6]" />
          </div>
          <span className="font-display text-5xl font-extrabold tabular-nums leading-none">{totalMatches}</span>
        </div>

        <div className="bg-gradient-to-br from-[#0E3565] to-[#1C82C9] p-5 sm:p-6 rounded-3xl text-white shadow-md flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#C3E1F7]">Membres Actifs</span>
            <Users size={18} className="text-[#C3E1F7]" />
          </div>
          <span className="font-display text-5xl font-extrabold tabular-nums leading-none">{totalUniquePlayers}</span>
        </div>

        <div className="card-club p-4 sm:p-5 rounded-3xl flex flex-col justify-between gap-2.5">
          <h3 className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
            <Flame size={15} className="text-[#F06D16]" />
            <span>Assiduité · Top 3</span>
          </h3>
          <div className="w-full space-y-1.5">
            {topPlayers.map((tp, idx) => (
              <div key={tp.user.id} className="flex justify-between items-center text-xs font-bold bg-[#F8FAFC] border border-slate-200/80 px-2.5 py-1.5 rounded-xl">
                <span className="flex items-center gap-2 min-w-0">
                  <span className={`w-5 h-5 rounded-md flex items-center justify-center text-[10px] font-extrabold shrink-0 ${
                    idx === 0 ? 'bg-[#E5A410] text-[#091628]' : idx === 1 ? 'bg-slate-200 text-[#0E223D]' : 'bg-[#FED7BA] text-[#9A3412]'
                  }`}>
                    {idx + 1}
                  </span>
                  <Link href={`/profile/${tp.user.id}`} className="hover:text-[#1467A3] transition-colors truncate text-[#0E223D]" title={tp.user.name}>
                    {tp.user.nickname || tp.user.name.split(' ')[0]}
                  </Link>
                </span>
                <span className="text-[#1467A3] font-extrabold tabular-nums shrink-0 ml-1">{tp.count}</span>
              </div>
            ))}
            {topPlayers.length === 0 && <span className="text-xs text-slate-400">Aucun historique</span>}
          </div>
        </div>
      </div>

      {/* Archives des Dimanches */}
      <div className="space-y-4 pt-2">
        <h2 className="font-display text-2xl sm:text-3xl font-extrabold uppercase tracking-wide text-[#0E223D] flex items-center gap-2.5">
          <Archive size={22} className="text-[#1467A3]" />
          <span>Archives des Dimanches</span>
        </h2>

        {pastSessions.length === 0 ? (
          <div className="card-club p-10 rounded-3xl text-center text-slate-500 font-medium space-y-2">
            <Inbox size={36} className="mx-auto text-slate-300" />
            <p>Aucune session n&apos;a encore été clôturée !</p>
          </div>
        ) : (
          <div className="space-y-5">
            {Object.entries(sessionsBySeason).map(([seasonName, sessionsForSeason], index) => (
              <details key={seasonName} className="card-club rounded-3xl overflow-hidden group" open={index === 0}>
                <summary className="p-5 sm:px-7 cursor-pointer list-none flex items-center justify-between hover:bg-[#F8FAFC] transition-colors [&::-webkit-details-marker]:hidden border-l-4 border-[#F06D16]">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-[#E6F3FC] text-[#1467A3] flex items-center justify-center">
                      <Calendar size={18} />
                    </div>
                    <div>
                      <span className="font-display text-2xl font-extrabold uppercase tracking-wide text-[#0E223D]">
                        {seasonName}
                      </span>
                      <span className="ml-2.5 text-xs font-bold text-slate-500 tabular-nums">
                        ({sessionsForSeason.length} session{sessionsForSeason.length > 1 ? 's' : ''})
                      </span>
                    </div>
                  </div>
                  <ChevronDown size={20} className="text-slate-400 group-open:rotate-180 transition-transform duration-200" />
                </summary>

                <div className="px-5 pb-6 sm:px-7 pt-2 border-t border-slate-100">
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pt-3">
                    {sessionsForSeason.map(session => {
                      const rawDate = new Date(session.date).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
                      const formattedDate = rawDate.charAt(0).toUpperCase() + rawDate.slice(1);
                      const poolCount = session.pools?.length || 0;

                      return (
                        <Link
                          key={session.id}
                          href={`/session/${session.id}/results`}
                          className="flex flex-col justify-between bg-[#F8FAFC] hover:bg-white p-5 rounded-2xl border border-slate-200 hover:border-[#1C82C9] hover:shadow-md transition-all group/card"
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2 mb-3">
                              {session.isTournament ? (
                                <span className="text-[10px] font-extrabold uppercase tracking-wider bg-[#E6F3FC] text-[#1467A3] border border-[#C3E1F7] px-2 py-0.5 rounded-full">
                                  Tournoi
                                </span>
                              ) : (
                                <span className="text-[10px] font-extrabold uppercase tracking-wider bg-slate-200/80 text-slate-600 px-2 py-0.5 rounded-full">
                                  Classique
                                </span>
                              )}
                              <Trophy size={15} className="text-slate-300 group-hover/card:text-[#E5A410] transition-colors" />
                            </div>
                            <div className="font-extrabold text-base text-[#0E223D] mb-3 leading-snug">
                              {formattedDate}
                            </div>
                            {!session.isCounted && (
                              <div className="mb-3 inline-block bg-[#FEECEB] text-[#DC2626] text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-md border border-red-200">
                                Non comptabilisée
                              </div>
                            )}
                          </div>

                          <div className="space-y-3">
                            <div className="grid grid-cols-2 gap-2.5 tabular-nums">
                              <div className="bg-white px-3 py-2 rounded-xl text-center border border-slate-200">
                                <div className="font-display text-2xl font-extrabold text-[#1467A3] leading-none">{poolCount}</div>
                                <div className="text-[10px] uppercase font-bold text-slate-400 mt-0.5">Terrains</div>
                              </div>
                              <div className="bg-white px-3 py-2 rounded-xl text-center border border-slate-200">
                                <div className="font-display text-2xl font-extrabold text-[#D95B09] leading-none">{poolCount * 4}</div>
                                <div className="text-[10px] uppercase font-bold text-slate-400 mt-0.5">Joueurs</div>
                              </div>
                            </div>
                            <div className="flex items-center justify-center gap-1.5 text-xs font-extrabold text-[#0E223D] bg-white border border-slate-200 py-2 rounded-xl group-hover/card:bg-[#0E223D] group-hover/card:text-white group-hover/card:border-[#0E223D] transition-colors">
                              <span>Voir le palmarès complet</span>
                              <ArrowRight size={13} />
                            </div>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              </details>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
