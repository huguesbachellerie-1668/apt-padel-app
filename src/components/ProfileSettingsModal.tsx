'use client'

import { useState } from 'react';
import { createPortal } from 'react-dom';
import { updateMyProfile, updateMyPassword } from '@/app/profileActions';
import { Prisma } from '@prisma/client';
import SubmitButton from '@/components/SubmitButton';
import { ProfileAvatarUploader } from '@/components/AvatarUploadControl';
import { Eye, EyeOff, Star, X } from 'lucide-react';

export default function ProfileSettingsModal({ user }: { user: Prisma.UserGetPayload<Record<string, never>> }) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'infos' | 'security'>('infos');
  const [profileMsg, setProfileMsg] = useState({ text: '', type: '' });
  const [pwdMsg, setPwdMsg] = useState({ text: '', type: '' });
  const [showPwd, setShowPwd] = useState(false);

  const displayName = user.nickname || user.name.split(' ')[0];
  const initials = (user.nickname || user.name).slice(0, 2).toUpperCase();

  async function handleProfile(formData: FormData) {
    setProfileMsg({ text: '', type: '' });
    const res = await updateMyProfile(formData);
    if (res.error) {
      setProfileMsg({ text: res.error, type: 'error' });
    } else {
      setProfileMsg({ text: 'Profil mis à jour !', type: 'success' });
      setTimeout(() => setIsOpen(false), 1600);
    }
  }

  async function handlePassword(formData: FormData) {
    setPwdMsg({ text: '', type: '' });
    const res = await updateMyPassword(formData);
    if (res.error) {
      setPwdMsg({ text: res.error, type: 'error' });
    } else {
      setPwdMsg({ text: res.message || 'Mot de passe modifié !', type: 'success' });
      (document.getElementById('pwdForm') as HTMLFormElement | null)?.reset();
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="flex items-center gap-2 bg-slate-50 hover:bg-white border border-slate-200 hover:border-slate-300 pl-1.5 pr-3 py-1 rounded-full transition-all shadow-2xs cursor-pointer"
        title="Mon Espace Joueur (modifier mes infos, photo, mot de passe)"
      >
        <div className="w-7 h-7 rounded-full overflow-hidden shrink-0 bg-gradient-to-br from-[#D95B09] to-[#E5A410] text-white flex items-center justify-center font-extrabold text-[11px] shadow-2xs">
          {user.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={user.avatarUrl} alt={displayName} className="w-full h-full object-cover" />
          ) : (
            initials
          )}
        </div>
        <span className="text-[13px] font-bold text-[#0E223D] max-w-[92px] sm:max-w-[130px] truncate flex items-center gap-1">
          <span className="truncate">{displayName}</span>
          {(user.stars || 0) > 0 && (
            <span className="inline-flex items-center text-[#E5A410] shrink-0">
              {Array.from({ length: Math.min(3, user.stars) }).map((_, i) => (
                <Star key={i} size={11} className="fill-[#E5A410] text-[#E5A410]" />
              ))}
            </span>
          )}
        </span>
      </button>

      {isOpen && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-[#091628]/60 backdrop-blur-xs animate-fade-in"
          onClick={e => {
            if (e.target === e.currentTarget) setIsOpen(false);
          }}
        >
          <div className="bg-white rounded-3xl w-full max-w-md shadow-2xl overflow-hidden flex flex-col text-[#0F1D32] max-h-[88dvh] border border-slate-200">
            <div className="hero-court-banner text-white px-6 py-5 flex justify-between items-center shrink-0">
              <div className="relative z-10">
                <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#93D5FF]">
                  Paramètres personnels
                </p>
                <h2 className="font-display font-extrabold text-2xl tracking-wide uppercase leading-tight mt-0.5">
                  Mon Espace Joueur
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Fermer"
                className="relative z-10 w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex border-b border-slate-200 bg-slate-50 shrink-0">
              <button
                type="button"
                onClick={() => setActiveTab('infos')}
                className={`flex-1 py-3 font-bold text-xs uppercase tracking-wider transition-colors cursor-pointer ${
                  activeTab === 'infos'
                    ? 'text-[#0E223D] border-b-2 border-[#F06D16] bg-white'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                Mes Infos
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('security')}
                className={`flex-1 py-3 font-bold text-xs uppercase tracking-wider transition-colors cursor-pointer ${
                  activeTab === 'security'
                    ? 'text-[#0E223D] border-b-2 border-[#F06D16] bg-white'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                Mot de passe
              </button>
            </div>

            <div className="p-6 overflow-y-auto">
              {activeTab === 'infos' && (
                <div className="flex flex-col gap-4">
                  <ProfileAvatarUploader
                    userId={user.id}
                    initialAvatarUrl={user.avatarUrl}
                    name={user.name}
                    nickname={user.nickname}
                  />
                  <form action={handleProfile} className="flex flex-col gap-3.5">
                    {profileMsg.text && (
                      <div
                        className={`p-3 rounded-xl text-sm font-bold text-center ${
                          profileMsg.type === 'error'
                            ? 'bg-red-50 text-red-600 border border-red-200'
                            : 'bg-[#E6F7F0] text-[#0E8F5B] border border-[#BCE9D6]'
                        }`}
                      >
                        {profileMsg.text}
                      </div>
                    )}
                    <div>
                      <label className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wider block mb-1">
                        Prénom & Nom *
                      </label>
                      <input
                        name="name"
                        type="text"
                        defaultValue={user.name}
                        required
                        className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl focus:border-[#1C82C9] focus:ring-2 focus:ring-[#1C82C9]/15 focus:outline-none bg-white text-[#0E223D] font-semibold text-sm transition-colors"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wider block mb-1">
                        Surnom
                      </label>
                      <input
                        name="nickname"
                        type="text"
                        defaultValue={user.nickname || ''}
                        className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl focus:border-[#1C82C9] focus:ring-2 focus:ring-[#1C82C9]/15 focus:outline-none bg-white text-[#0E223D] font-semibold text-sm transition-colors"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wider block mb-1">
                        Email pour la connexion
                      </label>
                      <input
                        name="email"
                        type="email"
                        defaultValue={user.email || ''}
                        className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl focus:border-[#1C82C9] focus:ring-2 focus:ring-[#1C82C9]/15 focus:outline-none bg-white text-[#0E223D] font-semibold text-sm transition-colors"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wider block mb-1">
                        Téléphone
                      </label>
                      <input
                        name="phone"
                        type="tel"
                        defaultValue={user.phone || ''}
                        className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl focus:border-[#1C82C9] focus:ring-2 focus:ring-[#1C82C9]/15 focus:outline-none bg-white text-[#0E223D] font-semibold text-sm transition-colors"
                      />
                    </div>
                    <SubmitButton
                      pendingText="Enregistrement..."
                      className="mt-2 w-full bg-gradient-to-r from-[#F06D16] to-[#D95B09] hover:brightness-105 text-white font-bold py-3.5 rounded-xl shadow-md transition-all cursor-pointer"
                    >
                      Sauvegarder mes informations
                    </SubmitButton>
                  </form>
                </div>
              )}

              {activeTab === 'security' && (
                <form id="pwdForm" action={handlePassword} className="flex flex-col gap-4">
                  {pwdMsg.text && (
                    <div
                      className={`p-3 rounded-xl text-sm font-bold text-center ${
                        pwdMsg.type === 'error'
                          ? 'bg-red-50 text-red-600 border border-red-200'
                          : 'bg-[#E6F7F0] text-[#0E8F5B] border border-[#BCE9D6]'
                      }`}
                    >
                      {pwdMsg.text}
                    </div>
                  )}
                  <div className="relative">
                    <label className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wider block mb-1">
                      Mot de passe actuel *
                    </label>
                    <input
                      name="currentPassword"
                      type={showPwd ? 'text' : 'password'}
                      required
                      className="w-full px-3.5 py-2.5 pr-11 border border-slate-200 rounded-xl focus:border-[#1C82C9] focus:ring-2 focus:ring-[#1C82C9]/15 focus:outline-none bg-white text-[#0E223D] font-semibold text-sm transition-colors"
                    />
                  </div>
                  <div className="relative">
                    <label className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wider block mb-1">
                      Nouveau mot de passe *
                    </label>
                    <input
                      name="newPassword"
                      type={showPwd ? 'text' : 'password'}
                      required
                      minLength={6}
                      className="w-full px-3.5 py-2.5 pr-11 border border-slate-200 rounded-xl focus:border-[#1C82C9] focus:ring-2 focus:ring-[#1C82C9]/15 focus:outline-none bg-white text-[#0E223D] font-semibold text-sm transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPwd(!showPwd)}
                      className="absolute bottom-2.5 right-3 text-slate-400 hover:text-[#0E223D] transition-colors cursor-pointer"
                      title={showPwd ? 'Cacher' : 'Afficher'}
                    >
                      {showPwd ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                  <div className="bg-[#FFF1E6] border border-[#FED7BA] p-3 rounded-xl">
                    <p className="text-xs text-[#D95B09] font-semibold leading-relaxed">
                      En cas d&apos;oubli critique, un membre du Bureau peut toujours réinitialiser votre compte sur le mot de passe standard.
                    </p>
                  </div>
                  <SubmitButton
                    pendingText="Modification..."
                    className="mt-1 w-full bg-gradient-to-r from-[#F06D16] to-[#D95B09] hover:brightness-105 text-white font-bold py-3.5 rounded-xl shadow-md transition-all cursor-pointer"
                  >
                    Changer le mot de passe
                  </SubmitButton>
                </form>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
