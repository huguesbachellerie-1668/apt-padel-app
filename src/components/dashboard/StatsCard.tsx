import React from 'react';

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
    <section className="flex flex-col gap-3">
      {/* En-tête directement sur le fond (sans boîte englobante, identique à la maquette) */}
      <div className="flex items-end justify-between gap-3 flex-wrap">
        <div>
          <div className="section-eyebrow">
            {activeSeasonName ? `${activeSeasonName} · En cours` : 'Saison en cours'}
          </div>
          <h1 className="section-title">Tableau de bord</h1>
        </div>

        <div className="flex gap-2 flex-wrap">
          <a href={`/profile/${user.id}`} className="pro-btn pro-btn-outline pro-btn-sm">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 3v18h18" />
              <path d="m19 9-5 5-4-4-3 3" />
            </svg>
            Mes stats
          </a>
          <a href="/session/latest-summary" className="pro-btn pro-btn-navy pro-btn-sm">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M18 20V10M12 20V4M6 20v-6" />
            </svg>
            Stats de la session
          </a>
        </div>
      </div>

      {/* 5 tuiles Bento exactes de la maquette */}
      <div className="stats-strip">
        <a href="/ranking" className="stat-tile featured no-underline">
          <div>
            <div className="stat-label">Mon classement</div>
            <div className="stat-value tabular-nums">{rank !== '-' ? `#${rank}` : '-'}</div>
          </div>
          {totalRankedPlayers && totalRankedPlayers > 0 && rank !== '-' && (
            <div className="text-right md:text-left">
              <div className="text-[11px] text-white/55 mt-0.5 tabular-nums">
                sur {totalRankedPlayers} joueurs
              </div>
            </div>
          )}
        </a>

        <div className="stat-tile">
          <div className="stat-label">Moyenne</div>
          <div className="stat-value tabular-nums" style={{ color: 'var(--court-600)' }}>
            {user.averagePoints.toFixed(2).replace('.', ',')}
          </div>
          <div className="stat-sub">pts / match</div>
        </div>

        <div className="stat-tile">
          <div className="stat-label">Sessions</div>
          <div className="stat-value tabular-nums">{Math.floor(user.totalMatches / 3)}</div>
          <div className="stat-sub tabular-nums">{user.totalMatches} matchs joués</div>
        </div>

        <div
          className="stat-tile"
          style={{ background: 'linear-gradient(180deg, #F2FBF7, #FFFFFF)', borderColor: '#C7EEDD' }}
        >
          <div className="stat-label" style={{ color: 'var(--win-600)' }}>TOP (Invaincu)</div>
          <div className="stat-value tabular-nums" style={{ color: 'var(--win-600)' }}>{user.tops}</div>
          <div className="stat-sub">3V ou 2V-1N</div>
        </div>

        <div
          className="stat-tile"
          style={{ background: 'linear-gradient(180deg, #FFF5F5, #FFFFFF)', borderColor: '#FAD3D1' }}
        >
          <div className="stat-label" style={{ color: 'var(--loss-600)' }}>FLOP</div>
          <div className="stat-value tabular-nums" style={{ color: 'var(--loss-600)' }}>{user.flops}</div>
          <div className="stat-sub">3 défaites</div>
        </div>
      </div>
    </section>
  );
}
