'use client'

import { useState } from 'react';
import Link from 'next/link';
import UserAvatar from '@/components/UserAvatar';
import { AvatarCameraBadge } from '@/components/AvatarUploadControl';
import { Prisma } from '@prisma/client';
import { Star } from 'lucide-react';
import { formatPhoneFr, sanitizeTelHref } from '@/lib/phone';

function formatWhatsAppUrl(phone: string): string | null {
  const digits = phone.replace(/[^\d+]/g, '');
  if (!digits) return null;
  if (digits.startsWith('+')) return `https://wa.me/${digits.slice(1)}`;
  if (digits.startsWith('0') && digits.length === 10) return `https://wa.me/33${digits.slice(1)}`;
  return `https://wa.me/${digits}`;
}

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
      <input
        type="search"
        value={search}
        onChange={e => setSearch(e.target.value)}
        placeholder="Rechercher un joueur par surnom ou nom..."
        className="input-field"
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredPlayers.map(player => {
          const avatarUrl = player.id in localAvatars ? localAvatars[player.id] : player.avatarUrl;
          const canEditPhoto = player.id === user.id || isBoard;
          const isMe = player.id === user.id;
          const waUrl = player.phone ? formatWhatsAppUrl(player.phone) : null;

          return (
            <div
              key={player.id}
              className="pro-card p-5 sm:p-[22px] flex flex-col gap-3"
              style={isMe ? { borderColor: 'var(--pala-200)', boxShadow: 'var(--shadow-md)' } : undefined}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="relative shrink-0">
                    <Link href={`/profile/${player.id}`} className="block" title="Voir les statistiques">
                      <UserAvatar
                        avatarUrl={avatarUrl}
                        name={player.name}
                        nickname={player.nickname}
                        className="w-[52px] h-[52px] text-[18px]"
                      />
                    </Link>
                    {canEditPhoto && (
                      <AvatarCameraBadge
                        targetUserId={player.id}
                        currentAvatarUrl={avatarUrl}
                        playerName={player.nickname || player.name}
                        allowRemove={false}
                        onUpdated={newUrl => setLocalAvatars(prev => ({ ...prev, [player.id]: newUrl }))}
                      />
                    )}
                  </div>

                  <div className="min-w-0">
                    <div className="text-[15px] font-extrabold text-[#0E223D] flex items-center gap-1.5 flex-wrap">
                      {(player.stars || 0) > 0 && (
                        <span className="inline-flex items-center gap-0.5 text-[#E5A410] shrink-0">
                          {Array.from({ length: player.stars }).map((_, sIdx) => (
                            <Star key={sIdx} size={13} className="fill-[#E5A410] text-[#E5A410]" />
                          ))}
                        </span>
                      )}
                      <Link href={`/profile/${player.id}`} className="hover:text-[#1467A3] transition-colors truncate no-underline text-[#0E223D]">
                        {player.nickname || player.name}
                      </Link>
                      {isMe && (
                        <span className="pro-badge pro-badge-pala" style={{ fontSize: '9.5px', padding: '1px 6px' }}>
                          Vous
                        </span>
                      )}
                      {player.role !== 'JOUEUR' && (
                        <span className="pro-badge pro-badge-court" style={{ fontSize: '9.5px', padding: '1px 6px' }}>
                          {player.role === 'ORGA' ? 'Vice-Président' : player.role}
                        </span>
                      )}
                    </div>
                    {player.nickname && (
                      <div className="text-[12px] text-[#4E607A] truncate">{player.name}</div>
                    )}
                  </div>
                </div>

                <Link
                  href={`/profile/${player.id}`}
                  className="pro-btn pro-btn-outline pro-btn-sm shrink-0"
                  title="Voir les statistiques du joueur"
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <path d="M18 20V10M12 20V4M6 20v-6" />
                  </svg>
                </Link>
              </div>

              {/* Coordonnées : Téléphone (+ WA) & Email */}
              <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-[12px] px-3 py-2.5 flex flex-col gap-1.5 text-[12.5px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-bold text-[#0E223D]">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#1467A3" strokeWidth="2.2">
                      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z" />
                    </svg>
                    {player.phone ? (
                      <a href={sanitizeTelHref(player.phone)} className="hover:text-[#1467A3] hover:underline tabular-nums text-[#0E223D] no-underline">
                        {formatPhoneFr(player.phone)}
                      </a>
                    ) : (
                      <span className="text-[#7F91AA] italic font-medium">Non renseigné</span>
                    )}
                  </span>
                  {waUrl && (
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="pro-btn pro-btn-whatsapp pro-btn-sm"
                      style={{ padding: '4px 9px', fontSize: '11px' }}
                      title={`Contacter ${player.nickname || player.name} sur WhatsApp`}
                    >
                      WA
                    </a>
                  )}
                </div>

                <div className="flex items-center gap-1.5 text-[#4E607A] font-semibold break-all">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#7F91AA" strokeWidth="2.2" className="shrink-0">
                    <rect width="20" height="16" x="2" y="4" rx="2" />
                    <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                  </svg>
                  {player.email ? (
                    <a href={`mailto:${player.email}`} className="hover:text-[#1467A3] hover:underline text-[#4E607A] no-underline">
                      {player.email}
                    </a>
                  ) : (
                    <span className="text-[#7F91AA] italic font-medium">Non renseigné</span>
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
