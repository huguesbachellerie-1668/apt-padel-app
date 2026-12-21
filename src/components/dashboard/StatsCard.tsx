import React from 'react';
import { BarChart2, User as UserIcon, Trophy, TrendingUp, TrendingDown, CalendarCheck, Award } from 'lucide-react';

interface StatsCardProps {
  user: {
    id: string;
    averagePoints: number;
    totalMatches: number;
    tops: number;
    flops: number;
  };
  rank: string;
  totalRankedPlayers?: number;
  activeSeasonName?: string;
}

export default function StatsCard({ user, rank, totalRankedPlayers, activeSeasonName }: StatsCardProps) {
  return (
    <section className="card-club rounded-3xl p-5 sm:p-6 relative overflow-hidden">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#1467A3] mb-0.5">
            {activeSeasonName || 'Saison en cours'}
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold uppercase tracking-wide text-[#0E223D] leading-none">
            Tableau de bord
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={`/profile/${user.id}`}
            className="inline-flex items-center gap-1.5 bg-[#E6F3FC] hover:bg-[#C3E1F7] text-[#0E223D] border border-[#C3E1F7] font-bold text-xs sm:text-sm py-2 px-3.5 rounded-xl transition-colors"
          >
            <UserIcon size={15} className="text-[#1467A3]" />
            <span>Mes stats</span>
          </a>
          <a
            href="/session/latest-summary"
            className="inline-flex items-center gap-1.5 bg-[#0E223D] hover:bg-[#16335A] text-white font-bold text-xs sm:text-sm py-2 px-3.5 rounded-xl shadow-sm transition-colors"
          >
            <BarChart2 size={15} className="text-[#F06D16]" />
            <span>Stats de la session</span>
          </a>
        </div>
      </div>

      {/* Bento KPI Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {/* Featured Rank Tile */}
        <a
          href="/ranking"
          className="col-span-2 sm:col-span-1 rounded-2xl p-4 bg-gradient-to-br from-[#091628] via-[#0E223D] to-[#16335A] text-white shadow-md hover:shadow-lg transition-all flex flex-col justify-between group relative overflow-hidden"
        >
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-300">Classement</span>
            <Trophy size={16} className="text-[#E5A410] group-hover:scale-110 transition-transform" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-display text-4xl font-extrabold tracking-tight tabular-nums leading-none">
              {rank !== '-' ? `#${rank}` : '-'}
            </span>
            {totalRankedPlayers && totalRankedPlayers > 0 && rank !== '-' && (
              <span className="text-[11px] font-semibold text-slate-300 tabular-nums">
                / {totalRankedPlayers}
              </span>
            )}
          </div>
        </a>

        {/* Moyenne */}
        <div className="bg-[#F8FAFC] rounded-2xl p-4 border border-slate-200 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Moyenne</span>
            <Award size={16} className="text-[#1C82C9]" />
          </div>
          <span className="font-display text-4xl font-extrabold text-[#1467A3] tabular-nums leading-none">
            {user.averagePoints.toFixed(2).replace('.', ',')}
          </span>
        </div>

        {/* Sessions */}
        <div className="bg-[#F8FAFC] rounded-2xl p-4 border border-slate-200 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Sessions</span>
            <CalendarCheck size={16} className="text-[#0E223D]" />
          </div>
          <span className="font-display text-4xl font-extrabold text-[#0E223D] tabular-nums leading-none">
            {Math.floor(user.totalMatches / 3)}
          </span>
        </div>

        {/* TOP */}
        <div className="bg-[#E6F7F0] rounded-2xl p-4 border border-emerald-200 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#0E8F5B]">TOP</span>
            <TrendingUp size={16} className="text-[#0E8F5B]" />
          </div>
          <div className="flex items-baseline justify-between gap-1">
            <span className="font-display text-4xl font-extrabold text-[#0E8F5B] tabular-nums leading-none">
              {user.tops}
            </span>
            <span className="text-[10px] font-bold text-[#0E8F5B]/80 uppercase">Invaincu</span>
          </div>
        </div>

        {/* FLOP */}
        <div className="bg-[#FEECEB] rounded-2xl p-4 border border-red-200 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#DC2626]">FLOP</span>
            <TrendingDown size={16} className="text-[#DC2626]" />
          </div>
          <div className="flex items-baseline justify-between gap-1">
            <span className="font-display text-4xl font-extrabold text-[#DC2626] tabular-nums leading-none">
              {user.flops}
            </span>
            <span className="text-[10px] font-bold text-[#DC2626]/80 uppercase">3 défaites</span>
          </div>
        </div>
      </div>
    </section>
  );
}
