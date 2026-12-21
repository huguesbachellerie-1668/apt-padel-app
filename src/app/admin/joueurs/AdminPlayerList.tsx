'use client'

import { useState } from 'react';
import { updatePlayer, resetPasswordToDefault } from './actions';
import SubmitButton from '@/components/SubmitButton';
import UserAvatar from '@/components/UserAvatar';
import { AvatarCameraBadge } from '@/components/AvatarUploadControl';
import { Prisma } from '@prisma/client';
import { Search, Edit3, X, KeyRound, Save, Users, Phone, Mail } from 'lucide-react';

export default function AdminPlayerList({
  initialPlayers,
  currentUserRole,
}: {
  initialPlayers: Prisma.UserGetPayload<Record<string, never>>[];
  initialClubs: Prisma.ClubGetPayload<Record<string, never>>[];
  currentUserRole?: string;
}) {
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [localAvatars, setLocalAvatars] = useState<Record<string, string | null>>({});
  const players = initialPlayers;
  const actorRole = currentUserRole || initialPlayers[0]?.role || 'ORGA';

  const filteredPlayers = players.filter(p =>
    p.name.toLowerCase().includes(search.toLowerCase()) ||
    (p.nickname && p.nickname.toLowerCase().includes(search.toLowerCase())) ||
    (p.email && p.email.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <div className="space-y-4">
      {/* Direct Search Bar */}
      <div className="relative">
        <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
        <input
          type="text"
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Rechercher un joueur (nom, surnom, email)..."
          className="w-full pl-11 pr-4 py-3.5 bg-white border border-slate-200 rounded-2xl focus:border-[#1C82C9] focus:ring-4 focus:ring-[#E6F3FC] focus:outline-none shadow-xs text-sm sm:text-base font-medium text-[#0E223D] placeholder:text-slate-400 transition-all"
        />
      </div>

      {/* Players List */}
      <div className="card-club rounded-3xl overflow-hidden">
        <div className="px-5 sm:px-6 py-4 bg-[#F8FAFC] border-b border-slate-200 flex items-center justify-between">
          <h2 className="font-display text-xl font-extrabold uppercase tracking-wide text-[#0E223D] flex items-center gap-2">
            <Users size={18} className="text-[#1467A3]" />
            <span>Tous les joueurs ({filteredPlayers.length} / {players.length})</span>
          </h2>
          <span className="text-xs font-semibold text-slate-500 hidden sm:inline">
            Cliquez sur &laquo; Modifier &raquo; pour éditer la fiche complète
          </span>
        </div>

        <div className="divide-y divide-slate-100">
          {filteredPlayers.map(player => {
            const isTargetPresident = player.role === 'PRESIDENT';
            const canEdit = actorRole === 'PRESIDENT' || !isTargetPresident;
            const histStats = player.historicalStats as Record<string, number> | null;
            const hist2324 = histStats?.['2023-2024'] || '';
            const hist2425 = histStats?.['2024-2025'] || '';
            const avatarUrl = player.id in localAvatars ? localAvatars[player.id] : player.avatarUrl;
            const isExpanded = expandedId === player.id;

            return (
              <div key={player.id} className={`transition-colors ${isExpanded ? 'bg-[#F8FAFC]' : 'bg-white hover:bg-[#F8FAFC]/60'}`}>
                {/* Compact summary row */}
                <div className="p-4 sm:px-6 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3.5 min-w-0 flex-1">
                    <div className="relative shrink-0">
                      <UserAvatar
                        avatarUrl={avatarUrl}
                        name={player.name}
                        nickname={player.nickname}
                        className="w-11 h-11 text-sm border border-slate-200"
                        fallbackClassName="bg-[#0E223D] text-white"
                      />
                      {canEdit && (
                        <AvatarCameraBadge
                          targetUserId={player.id}
                          currentAvatarUrl={avatarUrl}
                          playerName={player.nickname || player.name}
                          onUpdated={newUrl => setLocalAvatars(prev => ({ ...prev, [player.id]: newUrl }))}
                        />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-extrabold text-[#0E223D] text-base">
                          {player.nickname || player.name}
                        </span>
                        {player.nickname && (
                          <span className="text-xs font-medium text-slate-500">{player.name}</span>
                        )}
                        {player.role !== 'JOUEUR' && (
                          <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-md bg-[#FFF1E6] text-[#D95B09] border border-[#FED7BA]">
                            {player.role === 'ORGA' ? 'Vice-Président' : player.role}
                          </span>
                        )}
                        {(player.yellowCards || 0) > 0 && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-extrabold bg-[#FEF7E0] text-[#92400E] border border-[#FDE5A0] px-1.5 py-0.5 rounded tabular-nums">
                            <span className="w-2 h-2.5 rounded-[1px] bg-[#E5A410] inline-block" />
                            {player.yellowCards}
                          </span>
                        )}
                        {(player.redCards || 0) > 0 && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-extrabold bg-[#FEECEB] text-[#DC2626] border border-red-200 px-1.5 py-0.5 rounded tabular-nums">
                            <span className="w-2 h-2.5 rounded-[1px] bg-[#DC2626] inline-block" />
                            {player.redCards}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-0.5 text-xs text-slate-500 mt-0.5">
                        {player.phone && (
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <Phone size={11} className="text-[#1467A3]" />
                            {player.phone}
                          </span>
                        )}
                        {player.email && (
                          <span className="inline-flex items-center gap-1 truncate max-w-[220px]">
                            <Mail size={11} className="text-slate-400" />
                            {player.email}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <div className="hidden sm:flex items-center gap-2 text-xs font-extrabold tabular-nums">
                      <span className="bg-[#E6F3FC] text-[#1467A3] border border-[#C3E1F7] px-2.5 py-1 rounded-lg">
                        {(player.averagePoints || 0).toFixed(2).replace('.', ',')} pts
                      </span>
                      <span className="bg-slate-100 text-slate-600 px-2.5 py-1 rounded-lg">
                        {Math.floor((player.totalMatches || 0) / 3)} sess.
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : player.id)}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold border transition-colors cursor-pointer ${
                        isExpanded
                          ? 'bg-[#0E223D] text-white border-[#0E223D]'
                          : 'bg-white hover:bg-[#E6F3FC] text-[#0E223D] border-slate-200 hover:border-[#C3E1F7]'
                      }`}
                    >
                      {isExpanded ? <X size={14} /> : <Edit3 size={14} />}
                      <span>{isExpanded ? 'Fermer' : 'Modifier'}</span>
                    </button>
                  </div>
                </div>

                {/* Expanded full edit form */}
                {isExpanded && (
                  <form
                    action={updatePlayer}
                    className="px-4 sm:px-6 pb-6 pt-2 border-t border-slate-200/80 space-y-4 animate-fade-in"
                  >
                    <input type="hidden" name="id" value={player.id} />

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                      <div>
                        <label className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wider block mb-1">Surnom</label>
                        <input name="nickname" type="text" defaultValue={player.nickname || ''} disabled={!canEdit} className="w-full p-2.5 border border-slate-200 rounded-xl text-sm font-bold text-[#0E223D] bg-white focus:outline-none focus:border-[#1C82C9] disabled:bg-slate-100" />
                      </div>
                      <div>
                        <label className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wider block mb-1">Prénom Nom</label>
                        <input name="name" type="text" defaultValue={player.name} disabled={!canEdit} required className="w-full p-2.5 border border-slate-200 rounded-xl text-sm font-semibold text-[#0E223D] bg-white focus:outline-none focus:border-[#1C82C9] disabled:bg-slate-100" />
                      </div>
                      <div>
                        <label className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wider block mb-1">Email</label>
                        <input name="email" type="email" defaultValue={player.email || ''} disabled={!canEdit} placeholder="Ex: joueur@apt.fr" className="w-full p-2.5 border border-slate-200 rounded-xl text-sm font-medium text-[#0E223D] bg-white focus:outline-none focus:border-[#1C82C9] disabled:bg-slate-100" />
                      </div>
                      <div>
                        <label className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wider block mb-1">Téléphone</label>
                        <input name="phone" type="tel" defaultValue={player.phone || ''} disabled={!canEdit} placeholder="06..." className="w-full p-2.5 border border-slate-200 rounded-xl text-sm font-medium text-[#0E223D] bg-white focus:outline-none focus:border-[#1C82C9] disabled:bg-slate-100" />
                      </div>

                      <div>
                        <label className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wider block mb-1">Rôle</label>
                        <select name="role" defaultValue={player.role} disabled={!canEdit} className="w-full p-2.5 border border-slate-200 rounded-xl text-sm font-bold bg-white text-[#0E223D] focus:outline-none focus:border-[#1C82C9] disabled:bg-slate-100">
                          <option value="JOUEUR">Joueur</option>
                          <option value="ORGA">Vice-Président</option>
                          <option value="TRESORIER">Trésorier</option>
                          {(actorRole === 'PRESIDENT' || player.role === 'PRESIDENT') && <option value="PRESIDENT">Président</option>}
                        </select>
                      </div>
                      <div>
                        <label className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wider block mb-1">Points totaux</label>
                        <input name="points" type="number" step="any" defaultValue={player.points} disabled={!canEdit} className="w-full p-2.5 border border-slate-200 rounded-xl text-sm bg-white font-extrabold text-center text-[#D95B09] focus:outline-none focus:border-[#1C82C9] disabled:bg-slate-100 tabular-nums" />
                      </div>
                      <div>
                        <label className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wider block mb-1">Sessions jouées</label>
                        <input name="sessions" type="number" defaultValue={Math.floor((player.totalMatches || 0) / 3)} disabled={!canEdit} className="w-full p-2.5 border border-slate-200 rounded-xl text-sm bg-white text-center font-extrabold text-[#1467A3] focus:outline-none focus:border-[#1C82C9] disabled:bg-slate-100 tabular-nums" />
                      </div>
                      <div>
                        <label className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wider block mb-1">Date d&apos;inscription</label>
                        <input name="createdAt" type="date" defaultValue={player.createdAt ? new Date(player.createdAt).toISOString().split('T')[0] : ''} disabled={!canEdit} className="w-full p-2.5 border border-slate-200 rounded-xl text-sm font-bold bg-white text-[#0E223D] focus:outline-none focus:border-[#1C82C9] disabled:bg-slate-100" />
                      </div>
                    </div>

                    <div className="flex flex-wrap justify-between items-end gap-4 pt-4 border-t border-slate-200">
                      <div className="flex flex-wrap gap-3">
                        <div className="w-32">
                          <label className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wider block mb-1">Hist. 23/24</label>
                          <input name="hist2324" type="number" step="any" defaultValue={hist2324} disabled={!canEdit} placeholder="Vide" className="w-full p-2.5 border border-slate-200 rounded-xl text-sm bg-white font-bold focus:outline-none focus:border-[#1C82C9] disabled:bg-slate-100 tabular-nums" />
                        </div>
                        <div className="w-32">
                          <label className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wider block mb-1">Hist. 24/25</label>
                          <input name="hist2425" type="number" step="any" defaultValue={hist2425} disabled={!canEdit} placeholder="Vide" className="w-full p-2.5 border border-slate-200 rounded-xl text-sm bg-white font-bold focus:outline-none focus:border-[#1C82C9] disabled:bg-slate-100 tabular-nums" />
                        </div>
                        <div className="w-24">
                          <label className="text-[11px] font-extrabold text-[#B45309] uppercase tracking-wider flex items-center gap-1 mb-1">
                            <span className="w-2 h-3 rounded-[1px] bg-[#E5A410] inline-block" />
                            Jaunes
                          </label>
                          <input name="yellowCards" type="number" min="0" defaultValue={player.yellowCards || 0} disabled={!canEdit} className="w-full p-2.5 border border-[#FDE5A0] rounded-xl text-sm bg-[#FEF7E0]/50 font-extrabold text-center text-[#92400E] focus:bg-white focus:outline-none focus:border-[#E5A410] disabled:bg-slate-100 tabular-nums" />
                        </div>
                        <div className="w-24">
                          <label className="text-[11px] font-extrabold text-[#DC2626] uppercase tracking-wider flex items-center gap-1 mb-1">
                            <span className="w-2 h-3 rounded-[1px] bg-[#DC2626] inline-block" />
                            Rouges
                          </label>
                          <input name="redCards" type="number" min="0" defaultValue={player.redCards || 0} disabled={!canEdit} className="w-full p-2.5 border border-red-200 rounded-xl text-sm bg-[#FEECEB]/50 font-extrabold text-center text-[#DC2626] focus:bg-white focus:outline-none focus:border-[#DC2626] disabled:bg-slate-100 tabular-nums" />
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5 w-full md:w-auto justify-end">
                        <SubmitButton
                          pendingText="..."
                          formAction={resetPasswordToDefault.bind(null, player.id)}
                          disabled={!canEdit}
                          className="inline-flex items-center gap-1.5 bg-white text-slate-700 hover:bg-[#FEECEB] hover:text-[#DC2626] hover:border-red-300 border border-slate-300 font-bold py-2.5 px-4 rounded-xl text-xs sm:text-sm transition-colors disabled:opacity-50 cursor-pointer"
                          title="Remettre le mot de passe sur Apt2026!"
                        >
                          <KeyRound size={14} />
                          <span>Reset Mdp</span>
                        </SubmitButton>
                        <SubmitButton
                          pendingText="Sauvegarde..."
                          disabled={!canEdit}
                          className="inline-flex items-center gap-1.5 bg-[#0E223D] hover:bg-[#16335A] disabled:bg-slate-400 text-white font-extrabold py-2.5 px-6 rounded-xl text-xs sm:text-sm shadow-sm transition-colors cursor-pointer"
                        >
                          <Save size={15} />
                          <span>Enregistrer</span>
                        </SubmitButton>
                      </div>
                    </div>
                  </form>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
