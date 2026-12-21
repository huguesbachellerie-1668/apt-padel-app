'use client'

import { useState } from 'react';
import Link from 'next/link';
import UserAvatar from '@/components/UserAvatar';
import { AvatarCameraBadge } from '@/components/AvatarUploadControl';
import { Prisma } from '@prisma/client';
import { Search, BarChart3, Phone, Mail, Star } from 'lucide-react';

export default function DirectoryList({
  players,
  user
}: {
  players: Prisma.UserGetPayload<Record<string, never>>[];
  user: Prisma.UserGetPayload<Record<string, never>>;
}) {
  const [search, setSearch] = useState('');
  const [localAvatars, setLocalAvatars] = useState<Record<string, string | null>>({});
  const isBoard = ['PRESIDENT', 'ORGA', 'TRESORIER'].includes(user.role);

  const filteredPlayers = players.filter(p =>
    p.name.toLowerCase().includes(search.toLowerCase()) ||
    (p.nickname && p.nickname.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <>
      <div className="relative">
        <Search size={19} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
        <input
          type="text"
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Rechercher un joueur (nom, surnom)..."
          className="w-full pl-11 pr-4 py-3.5 bg-white border border-slate-200 rounded-2xl focus:border-[#1C82C9] focus:ring-4 focus:ring-[#E6F3FC] focus:outline-none shadow-xs text-sm sm:text-base font-medium text-[#0E223D] placeholder:text-slate-400 transition-all"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredPlayers.map(player => {
          const avatarUrl = player.id in localAvatars ? localAvatars[player.id] : player.avatarUrl;
          const canEditPhoto = player.id === user.id || isBoard;
          const isMe = player.id === user.id;

          return (
            <div
              key={player.id}
              className={`bg-white rounded-3xl border p-5 transition-all ${
                isMe
                  ? 'border-[#F06D16] ring-2 ring-[#FFF1E6] shadow-sm'
                  : 'border-slate-200 hover:border-[#C3E1F7] hover:shadow-md'
              }`}
            >
              <div className="flex items-center gap-3.5 mb-4">
                <div className="relative shrink-0">
                  <Link href={`/profile/${player.id}`} className="block hover:scale-105 transition-transform" title="Voir le profil">
                    <UserAvatar
                      avatarUrl={avatarUrl}
                      name={player.name}
                      nickname={player.nickname}
                      className="w-14 h-14 text-lg border-2 border-slate-200"
                      fallbackClassName="bg-[#0E223D] text-white border-2 border-slate-200"
                    />
                  </Link>
                  {canEditPhoto && (
                    <AvatarCameraBadge
                      targetUserId={player.id}
                      currentAvatarUrl={avatarUrl}
                      playerName={player.nickname || player.name}
                      onUpdated={newUrl => setLocalAvatars(prev => ({ ...prev, [player.id]: newUrl }))}
                    />
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <h3 className="font-extrabold text-[#0E223D] flex flex-wrap items-center gap-1.5">
                    <Link href={`/profile/${player.id}`} className="hover:text-[#1467A3] transition-colors flex items-baseline gap-1.5 min-w-0">
                      <span className="text-base sm:text-lg flex items-center gap-1 truncate">
                        {(player.stars || 0) > 0 && (
                          <span className="inline-flex items-center gap-0.5 text-[#E5A410] shrink-0">
                            {Array.from({ length: player.stars }).map((_, sIdx) => (
                              <Star key={sIdx} size={12} className="fill-[#E5A410] text-[#E5A410]" />
                            ))}
                          </span>
                        )}
                        <span className="truncate">{player.nickname || player.name}</span>
                      </span>
                    </Link>
                    {isMe && (
                      <span className="text-[10px] font-extrabold bg-[#F06D16] text-white px-2 py-0.5 rounded-full uppercase">
                        Vous
                      </span>
                    )}
                  </h3>
                  {player.nickname && (
                    <p className="text-xs font-medium text-slate-500 truncate">{player.name}</p>
                  )}
                  {player.role !== 'JOUEUR' && (
                    <span className="inline-block mt-1 px-2 py-0.5 bg-[#FFF1E6] text-[#D95B09] border border-[#FED7BA] text-[10px] font-extrabold uppercase rounded-md">
                      {player.role === 'ORGA' ? 'Vice-Président' : player.role}
                    </span>
                  )}
                </div>

                <Link
                  href={`/profile/${player.id}`}
                  className="shrink-0 w-10 h-10 bg-[#F8FAFC] hover:bg-[#0E223D] border border-slate-200 hover:border-[#0E223D] text-[#1467A3] hover:text-white rounded-xl flex items-center justify-center transition-all"
                  title="Voir les statistiques"
                >
                  <BarChart3 size={18} />
                </Link>
              </div>

              <div className="grid grid-cols-3 gap-2 mb-4 text-center tabular-nums">
                <div className="bg-[#F8FAFC] p-2 rounded-xl border border-slate-200/80">
                  <div className="font-display text-2xl font-extrabold text-[#0E223D] leading-none">
                    {Math.floor((player.totalMatches || 0) / 3)}
                  </div>
                  <div className="text-[10px] font-bold text-slate-500 uppercase mt-1">Sessions</div>
                </div>
                <div className="bg-[#E6F3FC]/70 p-2 rounded-xl border border-[#C3E1F7]">
                  <div className="font-display text-2xl font-extrabold text-[#1467A3] leading-none">
                    {(player.averagePoints || 0).toFixed(2).replace('.', ',')}
                  </div>
                  <div className="text-[10px] font-bold text-[#1467A3] uppercase mt-1">Moyenne</div>
                </div>
                <div className="bg-[#F8FAFC] p-2 rounded-xl border border-slate-200/80 flex flex-col justify-center">
                  <div className="text-xs font-extrabold text-[#0E223D] leading-6">
                    {player.createdAt ? new Date(player.createdAt).toLocaleDateString('fr-FR', { month: 'short', year: '2-digit' }) : 'N/A'}
                  </div>
                  <div className="text-[10px] font-bold text-slate-500 uppercase mt-0.5">Inscrit</div>
                </div>
              </div>

              <div className="space-y-2 text-xs sm:text-sm bg-[#F8FAFC] border border-slate-200/70 rounded-2xl p-3">
                <div className="flex items-center gap-2.5 text-slate-700">
                  <Phone size={15} className="text-[#1467A3] shrink-0" />
                  {player.phone ? (
                    <a href={`tel:${player.phone}`} className="hover:text-[#1467A3] hover:underline font-semibold tabular-nums">
                      {player.phone}
                    </a>
                  ) : (
                    <span className="text-slate-400 italic text-xs">Non renseigné</span>
                  )}
                </div>
                <div className="flex items-center gap-2.5 text-slate-700">
                  <Mail size={15} className="text-[#D95B09] shrink-0" />
                  {player.email ? (
                    <a href={`mailto:${player.email}`} className="hover:text-[#1467A3] hover:underline font-semibold break-all">
                      {player.email}
                    </a>
                  ) : (
                    <span className="text-slate-400 italic text-xs">Non renseigné</span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
