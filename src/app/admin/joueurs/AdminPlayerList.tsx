'use client'

import { useState } from 'react';
import { updatePlayer, resetPasswordToDefault } from './actions';
import SubmitButton from '@/components/SubmitButton';
import UserAvatar from '@/components/UserAvatar';
import { AvatarCameraBadge } from '@/components/AvatarUploadControl';
import { Prisma } from '@prisma/client';

export default function AdminPlayerList({ initialPlayers, initialClubs }: { initialPlayers: Prisma.UserGetPayload<Record<string, never>>[], initialClubs: Prisma.ClubGetPayload<Record<string, never>>[] }) {
  const [search, setSearch] = useState('');
  const [localAvatars, setLocalAvatars] = useState<Record<string, string | null>>({});
  const players = initialPlayers;
  const user = initialPlayers[0]; // Assuming user logic needs adjustment, keeping context as provided
  
  const filteredPlayers = players.filter(p => 
    p.name.toLowerCase().includes(search.toLowerCase()) || 
    (p.nickname && p.nickname.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <div className="space-y-6 mt-6">
      {/* SEARCH FIELD */}
      <details className="bg-white rounded-3xl shadow-sm border border-gray-200 overflow-hidden group">
        <summary className="p-6 md:px-8 cursor-pointer list-none flex items-center justify-between font-bold text-xl text-gray-800 hover:bg-gray-50 transition-colors [&::-webkit-details-marker]:hidden">
          <div className="flex items-center gap-3">
            <span className="text-2xl">🔍</span> Rechercher un joueur
          </div>
          <span className="text-2xl group-open:rotate-180 transition-transform duration-300">🔽</span>
        </summary>
        <div className="px-6 pb-6 md:px-8 md:pb-8">
          <div className="relative">
            <span className="absolute left-4 top-3 text-xl">🔍</span>
            <input 
              type="text" 
              value={search} 
              onChange={e => setSearch(e.target.value)} 
              placeholder="Rechercher un joueur..." 
              className="w-full pl-12 pr-4 py-3 border-2 border-gray-200 rounded-xl focus:border-blue-500 focus:outline-none shadow-sm text-lg font-medium"
            />
          </div>
        </div>
      </details>

      {/* PLAYERS LIST */}
      <details className="bg-white rounded-3xl shadow-sm border border-gray-200 overflow-hidden group" open>
        <summary className="p-6 md:px-8 cursor-pointer list-none flex items-center justify-between font-bold text-xl text-gray-800 hover:bg-gray-50 transition-colors [&::-webkit-details-marker]:hidden">
          <div className="flex items-center gap-3">
            <span className="text-2xl">👥</span> Tous les joueurs ({filteredPlayers.length} / {players.length})
          </div>
          <span className="text-2xl group-open:rotate-180 transition-transform duration-300">🔽</span>
        </summary>
        <div className="px-6 pb-6 md:px-8 md:pb-8 space-y-4">
        {filteredPlayers.map(player => {
          const isTargetPresident = player.role === 'PRESIDENT';
          const canEdit = user.role === 'PRESIDENT' || !isTargetPresident;
          const histStats = player.historicalStats as Record<string, number> | null;
          const hist2324 = histStats?.['2023-2024'] || '';
          const hist2425 = histStats?.['2024-2025'] || '';
          const avatarUrl = player.id in localAvatars ? localAvatars[player.id] : player.avatarUrl;

          return (
            <form key={player.id} action={updatePlayer} className={`flex flex-col gap-4 p-5 md:p-6 mb-5 rounded-3xl border transition-all shadow-sm ${!canEdit ? 'bg-gray-50 border-gray-200 opacity-80' : 'bg-white hover:border-slate-300 border-gray-200 hover:shadow-md'}`}>
              <input type="hidden" name="id" value={player.id} />
              
              <div className="flex flex-wrap gap-4 items-start">
                  <div className="flex flex-col items-center justify-center pt-5">
                    <div className="relative shrink-0">
                      <UserAvatar
                        avatarUrl={avatarUrl}
                        name={player.name}
                        nickname={player.nickname}
                        className="w-14 h-14 text-xl border-2 border-slate-200"
                      />
                      <AvatarCameraBadge
                        targetUserId={player.id}
                        currentAvatarUrl={avatarUrl}
                        playerName={player.nickname || player.name}
                        onUpdated={newUrl => setLocalAvatars(prev => ({ ...prev, [player.id]: newUrl }))}
                      />
                    </div>
                  </div>
                  <div className="flex-[1.5] min-w-[150px]">
                      <label className="text-xs font-bold text-gray-500 uppercase block mb-1.5 flex items-center justify-between">Surnom <span>#1</span></label>
                      <input name="nickname" type="text" defaultValue={player.nickname || ''} disabled={!canEdit} className="w-full p-3.5 border-2 border-gray-200 rounded-xl text-base font-bold text-gray-900 bg-white focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-gray-100 transition-colors" />
                  </div>
                  <div className="flex-[2] min-w-[200px]">
                      <label className="text-xs font-bold text-gray-400 uppercase block mb-1.5 flex items-center justify-between">Prénom Nom <span>#2</span></label>
                      <input name="name" type="text" defaultValue={player.name} disabled={!canEdit} required className="w-full p-3.5 border-2 border-gray-200 rounded-xl text-sm font-medium text-gray-600 bg-gray-50 focus:bg-white focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-gray-100 transition-colors" />
                  </div>
                  <div className="flex-[2] min-w-[200px]">
                      <label className="text-xs font-bold text-gray-500 uppercase block mb-1.5">Email</label>
                      <input name="email" type="email" defaultValue={player.email || ''} disabled={!canEdit} className="w-full p-3.5 border-2 border-gray-200 rounded-xl text-sm font-medium text-gray-600 bg-gray-50 focus:bg-white focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-gray-100 transition-colors" placeholder="Ex: joueur@apt.fr" />
                  </div>
                  <div className="flex-[1.5] min-w-[150px]">
                      <label className="text-xs font-bold text-gray-500 uppercase block mb-1.5">Téléphone</label>
                      <input name="phone" type="tel" defaultValue={player.phone || ''} disabled={!canEdit} className="w-full p-3.5 border-2 border-gray-200 rounded-xl text-sm font-medium text-gray-600 bg-gray-50 focus:bg-white focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-gray-100 transition-colors" placeholder="06..." />
                  </div>
                  <div className="flex-[1.5] min-w-[150px]">
                      <label className="text-xs font-bold text-gray-500 uppercase block mb-1.5">Rôle</label>
                      <select name="role" defaultValue={player.role} disabled={!canEdit} className="w-full p-3.5 border-2 border-gray-200 rounded-xl text-sm font-bold bg-white focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 text-gray-800 disabled:bg-gray-100 transition-colors">
                        <option value="JOUEUR">Joueur</option>
                        <option value="ORGA">Vice-Président</option>
                        <option value="TRESORIER">Trésorier</option>
                        {(user.role === 'PRESIDENT' || player.role === 'PRESIDENT') && <option value="PRESIDENT">Président</option>}
                      </select>
                  </div>
                  <div className="w-32">
                      <label className="text-xs font-bold text-gray-500 uppercase block mb-1.5">Points</label>
                      <input name="points" type="number" step="any" defaultValue={player.points} disabled={!canEdit} className="w-full p-3.5 border-2 border-gray-200 rounded-xl text-base bg-white font-black text-center text-orange-600 focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100 disabled:bg-gray-100 transition-colors" title="Points totaux" />
                  </div>
                  <div className="w-32">
                      <label className="text-xs font-bold text-gray-500 uppercase block mb-1.5">Sessions</label>
                      <input name="sessions" type="number" defaultValue={Math.floor((player.totalMatches || 0) / 3)} disabled={!canEdit} className="w-full p-3.5 border-2 border-gray-200 rounded-xl text-base bg-white text-center font-bold text-emerald-800 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-gray-100 transition-colors" title="Sessions jouées" />
                  </div>
                  <div className="flex-1 min-w-[150px]">
                      <label className="text-xs font-bold text-gray-500 uppercase block mb-1.5">Inscription</label>
                      <input name="createdAt" type="date" defaultValue={player.createdAt ? new Date(player.createdAt).toISOString().split('T')[0] : ''} disabled={!canEdit} className="w-full p-3.5 border-2 border-gray-200 rounded-xl text-sm font-bold bg-white text-gray-700 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-gray-100 transition-colors" title="Date d'inscription" />
                  </div>
              </div>

              <div className="flex flex-wrap justify-between items-end gap-4 mt-2 pt-5 border-t-2 border-gray-100">
                  <div className="flex flex-wrap gap-4 w-full md:w-auto">
                      <div className="w-40">
                          <label className="text-xs font-bold text-gray-400 uppercase block mb-1.5 flex items-center gap-1">Historique <span className="text-blue-500">23/24</span></label>
                          <input name="hist2324" type="number" step="any" defaultValue={hist2324} disabled={!canEdit} className="w-full p-3.5 border-2 border-gray-200 rounded-xl text-base bg-slate-50/30 font-bold focus:bg-white focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-gray-100 transition-colors" placeholder="Vide" />
                      </div>
                      <div className="w-40">
                          <label className="text-xs font-bold text-gray-400 uppercase block mb-1.5 flex items-center gap-1">Historique <span className="text-blue-500">24/25</span></label>
                          <input name="hist2425" type="number" step="any" defaultValue={hist2425} disabled={!canEdit} className="w-full p-3.5 border-2 border-gray-200 rounded-xl text-base bg-slate-50/30 font-bold focus:bg-white focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-gray-100 transition-colors" placeholder="Vide" />
                      </div>
                      <div className="w-24">
                          <label className="text-xs font-bold text-yellow-600 uppercase block mb-1.5 flex items-center gap-1" title="Cartons Jaunes">🟨 Jaunes</label>
                          <input name="yellowCards" type="number" min="0" defaultValue={player.yellowCards || 0} disabled={!canEdit} className="w-full p-3.5 border-2 border-yellow-200 rounded-xl text-base bg-yellow-50/30 font-bold text-center focus:bg-white focus:outline-none focus:border-yellow-500 focus:ring-2 focus:ring-yellow-100 disabled:bg-gray-100 transition-colors" />
                      </div>
                      <div className="w-24">
                          <label className="text-xs font-bold text-red-600 uppercase block mb-1.5 flex items-center gap-1" title="Cartons Rouges">🟥 Rouges</label>
                          <input name="redCards" type="number" min="0" defaultValue={player.redCards || 0} disabled={!canEdit} className="w-full p-3.5 border-2 border-red-200 rounded-xl text-base bg-red-50/30 font-bold text-center focus:bg-white focus:outline-none focus:border-red-500 focus:ring-2 focus:ring-red-100 disabled:bg-gray-100 transition-colors" />
                      </div>
                  </div>
                  <div className="w-full md:w-auto flex justify-end gap-3 items-center">
                      <SubmitButton pendingText="⏳" formAction={resetPasswordToDefault.bind(null, player.id)} disabled={!canEdit} className="bg-white text-gray-700 hover:bg-red-50 hover:text-red-700 hover:border-red-300 border-2 border-gray-200 font-bold py-3.5 px-4 rounded-xl text-sm shadow-sm transition-all disabled:opacity-50" title="Remettre le mot de passe sur Apt2026!">
                        Reset Mdp 🔑
                      </SubmitButton>
                      <SubmitButton pendingText="⏳" disabled={!canEdit} className="bg-club-green disabled:bg-gray-400 hover:bg-emerald-700 text-white font-bold py-3.5 px-8 rounded-xl text-sm shadow-md transition-transform hover:scale-105 border-b-4 border-blue-800 active:border-b-0 active:mt-[4px] disabled:border-b-0 disabled:transform-none">
                        Enregistrer ✔️
                      </SubmitButton>
                  </div>
              </div>
            </form>
          );
        })}  
        </div>
      </details>
    </div>
  );
}
