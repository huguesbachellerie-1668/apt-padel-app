'use client';

import React, { createContext, useContext, useState, useEffect, useTransition } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import { swapPoolPlayers } from '@/app/session/[id]/actions';

export interface SwappablePlayerInfo {
  userId: string;
  nickname: string | null;
  name: string;
  averagePoints: number;
  lastCalculatedLevel: number | null;
  stars: number;
  seed: number;
  poolId: string;
  poolLevel: number;
  isReturningFromInjury: boolean;
  poolHasScores: boolean;
}

export interface SwappablePoolInfo {
  poolId: string;
  level: number;
  hasScores: boolean;
  players: SwappablePlayerInfo[];
}

interface SwapContextValue {
  canSwap: boolean;
  openSwapFor: (userId: string) => void;
}

const SwapContext = createContext<SwapContextValue>({
  canSwap: false,
  openSwapFor: () => {}
});

const RedCrossSmall = () => (
  <svg
    className="w-3.5 h-3.5 text-red-600 inline-block shrink-0"
    viewBox="0 0 24 24"
    fill="currentColor"
    aria-label="Retour blessure"
  >
    <path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6V3z" />
  </svg>
);

export function AdminSwapProvider({
  sessionId,
  isTournament,
  canSwap,
  pools,
  children
}: {
  sessionId: string;
  isTournament: boolean;
  canSwap: boolean;
  pools: SwappablePoolInfo[];
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [step, setStep] = useState<'closed' | 'confirm' | 'pick' | 'summary'>('closed');
  const [playerA, setPlayerA] = useState<SwappablePlayerInfo | null>(null);
  const [playerB, setPlayerB] = useState<SwappablePlayerInfo | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    setMounted(true);
  }, []);

  const closeModal = () => {
    if (isPending) return;
    setStep('closed');
    setPlayerA(null);
    setPlayerB(null);
    setSearchQuery('');
    setErrorMsg(null);
  };

  useEffect(() => {
    if (step === 'closed') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeModal();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, isPending]);

  const openSwapFor = (userId: string) => {
    if (!canSwap) return;
    for (const pool of pools) {
      const found = pool.players.find(p => p.userId === userId);
      if (found) {
        setPlayerA(found);
        setPlayerB(null);
        setSearchQuery('');
        setErrorMsg(null);
        setStep('confirm');
        return;
      }
    }
  };

  const handleConfirmSwap = () => {
    if (!playerA || !playerB) return;
    setErrorMsg(null);
    startTransition(async () => {
      const res = await swapPoolPlayers(sessionId, playerA.userId, playerB.userId);
      if (!res.ok) {
        setErrorMsg(res.error || "Une erreur est survenue lors de l'échange.");
        return;
      }
      setStep('closed');
      setPlayerA(null);
      setPlayerB(null);
      setSearchQuery('');
      router.refresh();
    });
  };

  const headerBg = isTournament
    ? 'bg-gradient-to-r from-blue-800 to-indigo-900'
    : 'bg-gradient-to-r from-club-green to-emerald-800';
  const accentBtn = isTournament
    ? 'bg-blue-700 hover:bg-blue-800'
    : 'bg-club-green hover:bg-emerald-700';

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const modalContent =
    mounted && step !== 'closed' && playerA ? (
      <div
        className="fixed inset-0 z-50 bg-gray-900/60 backdrop-blur-sm flex items-center justify-center p-4"
        onClick={e => {
          if (e.target === e.currentTarget) closeModal();
        }}
      >
        <div className="bg-white rounded-3xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
          {/* En-tête de la modale avec croix d'annulation */}
          <div className={`${headerBg} px-6 py-5 text-white flex items-center justify-between gap-4 shrink-0`}>
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-white/75">
                Administration • Échange manuel
              </p>
              <h3 className="text-lg sm:text-xl font-black truncate mt-0.5">
                {step === 'confirm' && (playerA.nickname || playerA.name)}
                {step === 'pick' && `Échanger ${playerA.nickname || playerA.name} avec...`}
                {step === 'summary' && "Récapitulatif de l'échange"}
              </h3>
            </div>
            <button
              type="button"
              onClick={closeModal}
              disabled={isPending}
              aria-label="Annuler et fermer"
              title="Annuler"
              className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors shrink-0 disabled:opacity-50 cursor-pointer"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* ÉTAPE 1 : Confirmation d'intention ("Échanger la place avec" ou croix pour annuler) */}
          {step === 'confirm' && (
            <div className="p-6 space-y-5">
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className={`w-9 h-9 rounded-full font-black text-sm flex items-center justify-center shrink-0 ${isTournament ? 'bg-blue-100 text-blue-800' : 'bg-emerald-100 text-emerald-800'}`}>
                    #{playerA.seed}
                  </span>
                  <div className="min-w-0">
                    <div className="font-black text-gray-900 text-base flex items-center gap-1.5 flex-wrap">
                      {playerA.isReturningFromInjury && <RedCrossSmall />}
                      <span>{playerA.nickname || playerA.name}</span>
                      {playerA.nickname && (
                        <span className="text-xs font-medium text-gray-500">{playerA.name}</span>
                      )}
                      <span className="text-xs font-bold text-indigo-600">
                        (Niv. {playerA.lastCalculatedLevel ?? '-'})
                      </span>
                    </div>
                    <p className="text-xs font-bold text-gray-500 mt-0.5">
                      Actuellement en <span className="text-gray-800">Poule #{playerA.poolLevel}</span> • {playerA.averagePoints.toFixed(2).replace('.', ',')} pts
                    </p>
                  </div>
                </div>
              </div>

              {playerA.poolHasScores ? (
                <div className="bg-amber-50 border border-amber-200 text-amber-900 text-sm font-medium p-4 rounded-2xl">
                  ⚠️ Des scores ont déjà été saisis dans la <strong>Poule #{playerA.poolLevel}</strong>. Il n&apos;est plus possible d&apos;échanger ce joueur.
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setStep('pick')}
                  className={`w-full ${accentBtn} text-white font-black py-3.5 px-5 rounded-2xl shadow-md transition-all flex items-center justify-center gap-2 text-base cursor-pointer`}
                >
                  <span>⇄</span>
                  <span>Échanger la place avec...</span>
                </button>
              )}

              <button
                type="button"
                onClick={closeModal}
                className="w-full bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold py-3 px-5 rounded-2xl transition-colors text-sm cursor-pointer"
              >
                ✕ Annuler
              </button>
            </div>
          )}

          {/* ÉTAPE 2 : Sélectionner l'autre joueur */}
          {step === 'pick' && (
            <>
              <div className="px-6 pt-4 pb-3 border-b border-gray-100 shrink-0">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="🔍 Filtrer par surnom ou nom..."
                  autoFocus
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:border-blue-500 focus:outline-none text-sm font-medium"
                />
              </div>

              <div className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1">
                {pools.map(pool => {
                  const matchingPlayers = pool.players.filter(p => {
                    if (p.userId === playerA.userId) return false;
                    if (!normalizedQuery) return true;
                    return (
                      (p.nickname || '').toLowerCase().includes(normalizedQuery) ||
                      p.name.toLowerCase().includes(normalizedQuery)
                    );
                  });

                  if (matchingPlayers.length === 0) return null;

                  return (
                    <div key={pool.poolId} className="space-y-1.5">
                      <div className="flex items-center justify-between px-2">
                        <span className={`text-xs font-black uppercase tracking-wider ${isTournament ? 'text-blue-800' : 'text-club-green'}`}>
                          Poule #{pool.level}
                          {pool.poolId === playerA.poolId ? ' (même poule)' : ''}
                        </span>
                        {pool.hasScores && (
                          <span className="text-[10px] font-bold bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full">
                            Scores saisis
                          </span>
                        )}
                      </div>
                      <div className="space-y-1.5">
                        {matchingPlayers.map(candidate => (
                          <button
                            key={candidate.userId}
                            type="button"
                            disabled={pool.hasScores}
                            onClick={() => {
                              setPlayerB(candidate);
                              setErrorMsg(null);
                              setStep('summary');
                            }}
                            className={`w-full text-left flex items-center justify-between gap-3 p-3 rounded-xl border transition-all ${
                              pool.hasScores
                                ? 'bg-gray-50 border-gray-100 opacity-50 cursor-not-allowed'
                                : 'bg-white border-gray-200 hover:border-indigo-400 hover:bg-indigo-50/40 cursor-pointer'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className="w-6 h-6 rounded-full bg-slate-100 text-slate-700 font-bold text-xs flex items-center justify-center shrink-0">
                                {candidate.seed}
                              </span>
                              <div className="min-w-0">
                                <div className="font-bold text-gray-900 text-sm flex items-center gap-1.5 flex-wrap">
                                  {candidate.isReturningFromInjury && <RedCrossSmall />}
                                  <span>{candidate.nickname || candidate.name}</span>
                                  {candidate.nickname && (
                                    <span className="text-xs font-medium text-gray-500">{candidate.name}</span>
                                  )}
                                  <span className="text-xs font-bold text-indigo-600">
                                    (Niv. {candidate.lastCalculatedLevel ?? '-'})
                                  </span>
                                </div>
                              </div>
                            </div>
                            <span className="text-xs font-bold text-blue-600 bg-slate-100 px-2 py-1 rounded-lg shrink-0">
                              {candidate.averagePoints.toFixed(2).replace('.', ',')} pts
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="px-6 py-3.5 border-t border-gray-100 bg-gray-50 flex items-center justify-between gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => setStep('confirm')}
                  className="text-sm font-bold text-gray-600 hover:text-gray-900 px-3 py-2 rounded-xl cursor-pointer"
                >
                  ← Retour
                </button>
                <button
                  type="button"
                  onClick={closeModal}
                  className="text-sm font-bold text-red-600 hover:bg-red-50 px-4 py-2 rounded-xl transition-colors cursor-pointer"
                >
                  ✕ Annuler
                </button>
              </div>
            </>
          )}

          {/* ÉTAPE 3 : Récapitulatif et validation */}
          {step === 'summary' && playerB && (
            <div className="p-6 space-y-5">
              <div className="space-y-3">
                {/* Joueur A -> Poule B */}
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-black text-gray-900 text-base flex items-center gap-1.5 flex-wrap">
                      {playerA.isReturningFromInjury && <RedCrossSmall />}
                      <span>{playerA.nickname || playerA.name}</span>
                      <span className="text-xs font-bold text-indigo-600">
                        (Niv. {playerA.lastCalculatedLevel ?? '-'})
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 font-medium mt-0.5">
                      {playerA.averagePoints.toFixed(2).replace('.', ',')} pts
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 font-black text-sm">
                    <span className="bg-gray-200 text-gray-700 px-2.5 py-1 rounded-lg">
                      {playerA.poolId === playerB.poolId ? `Pos. #${playerA.seed}` : `Poule #${playerA.poolLevel}`}
                    </span>
                    <span className="text-indigo-600">→</span>
                    <span className={`${isTournament ? 'bg-blue-700' : 'bg-club-green'} text-white px-2.5 py-1 rounded-lg`}>
                      {playerA.poolId === playerB.poolId ? `Pos. #${playerB.seed}` : `Poule #${playerB.poolLevel}`}
                    </span>
                  </div>
                </div>

                <div className="text-center text-xl font-black text-indigo-500 leading-none">⇅</div>

                {/* Joueur B -> Poule A */}
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-black text-gray-900 text-base flex items-center gap-1.5 flex-wrap">
                      {playerB.isReturningFromInjury && <RedCrossSmall />}
                      <span>{playerB.nickname || playerB.name}</span>
                      <span className="text-xs font-bold text-indigo-600">
                        (Niv. {playerB.lastCalculatedLevel ?? '-'})
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 font-medium mt-0.5">
                      {playerB.averagePoints.toFixed(2).replace('.', ',')} pts
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 font-black text-sm">
                    <span className="bg-gray-200 text-gray-700 px-2.5 py-1 rounded-lg">
                      {playerA.poolId === playerB.poolId ? `Pos. #${playerB.seed}` : `Poule #${playerB.poolLevel}`}
                    </span>
                    <span className="text-indigo-600">→</span>
                    <span className={`${isTournament ? 'bg-blue-700' : 'bg-club-green'} text-white px-2.5 py-1 rounded-lg`}>
                      {playerA.poolId === playerB.poolId ? `Pos. #${playerA.seed}` : `Poule #${playerA.poolLevel}`}
                    </span>
                  </div>
                </div>
              </div>

              <div className="bg-blue-50/70 border border-blue-100 rounded-xl p-3 text-xs text-blue-900 font-medium">
                ℹ️ Les matchs des poules concernées seront automatiquement mis à jour. Cet échange est manuel et ne sera pas conservé en cas de réinitialisation des poules.
              </div>

              {errorMsg && (
                <div className="bg-red-50 border border-red-200 text-red-700 text-xs font-bold p-3 rounded-xl">
                  ❌ {errorMsg}
                </div>
              )}

              <div className="flex flex-col gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleConfirmSwap}
                  disabled={isPending}
                  className={`w-full ${accentBtn} text-white font-black py-3.5 px-5 rounded-2xl shadow-md transition-all text-base disabled:opacity-60 cursor-pointer`}
                >
                  {isPending ? 'Échange en cours...' : "✅ Valider l'échange"}
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => setStep('pick')}
                    className="flex-1 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold py-2.5 px-4 rounded-xl transition-colors text-xs cursor-pointer disabled:opacity-50"
                  >
                    ← Changer de joueur
                  </button>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={closeModal}
                    className="flex-1 bg-red-50 hover:bg-red-100 text-red-600 font-bold py-2.5 px-4 rounded-xl transition-colors text-xs cursor-pointer disabled:opacity-50"
                  >
                    ✕ Annuler
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    ) : null;

  return (
    <SwapContext.Provider value={{ canSwap, openSwapFor }}>
      {children}
      {modalContent && createPortal(modalContent, document.body)}
    </SwapContext.Provider>
  );
}

export function AdminSwappablePlayerRow({
  userId,
  className,
  children
}: {
  userId: string;
  className: string;
  children: React.ReactNode;
}) {
  const { canSwap, openSwapFor } = useContext(SwapContext);

  if (!canSwap) {
    return <div className={className}>{children}</div>;
  }

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => openSwapFor(userId)}
      onKeyDown={e => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openSwapFor(userId);
        }
      }}
      title="Cliquer pour échanger ce joueur avec un autre"
      className={`${className} cursor-pointer hover:border-indigo-400 hover:shadow-sm transition-all group`}
    >
      {children}
      <span
        data-html2canvas-ignore
        className="text-xs font-black text-indigo-400 group-hover:text-indigo-600 px-1 transition-colors shrink-0"
        aria-hidden="true"
      >
        ⇄
      </span>
    </div>
  );
}
