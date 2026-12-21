'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { saveScoresAction, registerPlayersNextSession } from '@/app/pool/[id]/actions';
import { startManualLoading, showGlobalFeedback } from '@/components/GlobalLoadingOverlay';
import { Prisma } from '@prisma/client';
import {
  CheckCircle2,
  Save,
  ArrowRight,
  X,
  Star,
  AlertTriangle,
  MessageCircle,
  BarChart3,
  Loader2,
  Sparkles,
} from 'lucide-react';

type PoolWithDetails = Prisma.PoolGetPayload<{
  include: {
    session: true;
    players: {
      include: { user: true };
    };
    matches: {
      include: {
        team1Player1: true;
        team1Player2: true;
        team2Player1: true;
        team2Player2: true;
      };
    };
  };
}>;

type PoolScoreFormProps = {
  pool: PoolWithDetails;
  partnerPool?: PoolWithDetails | null;
  nextSession: { id: string; date: Date } | null;
  canEditScores: boolean;
};

export default function PoolScoreForm({ pool, partnerPool, nextSession, canEditScores }: PoolScoreFormProps) {
  const isPairedTournament = Boolean(pool.session.isTournament && partnerPool);
  const poolA = isPairedTournament && partnerPool
    ? (pool.level < partnerPool.level ? pool : partnerPool)
    : pool;
  const poolB = isPairedTournament && partnerPool
    ? (pool.level < partnerPool.level ? partnerPool : pool)
    : null;

  // Build ordered list of matches to display (3 for classic, 6 for paired tournament)
  const displayMatches = (() => {
    if (!isPairedTournament || !poolB) {
      return pool.matches.map((m, idx) => ({
        formIndex: idx + 1,
        match: m,
        label: `Match ${m.order}`,
        subLabel: null as string | null,
      }));
    }
    const items: {
      formIndex: number;
      match: PoolWithDetails['matches'][0];
      label: string;
      subLabel: string | null;
    }[] = [];
    const teamOffset = Math.floor((poolA.level - 1) / 2) * 4;
    const eq1 = teamOffset + 1;
    const eq2 = teamOffset + 2;
    const eq3 = teamOffset + 3;
    const eq4 = teamOffset + 4;
    for (let rot = 1; rot <= 3; rot++) {
      const mA = poolA.matches.find(m => m.order === rot);
      const mB = poolB.matches.find(m => m.order === rot);
      if (mA) {
        items.push({
          formIndex: items.length + 1,
          match: mA,
          label: `Rotation ${rot} — Terrain ${poolA.level}`,
          subLabel: rot === 1 ? `Équipe ${eq1} vs Équipe ${eq4}` : rot === 2 ? `Équipe ${eq1} vs Équipe ${eq3}` : `Équipe ${eq1} vs Équipe ${eq2}`
        });
      }
      if (mB) {
        items.push({
          formIndex: items.length + 1,
          match: mB,
          label: `Rotation ${rot} — Terrain ${poolB.level}`,
          subLabel: rot === 1 ? `Équipe ${eq2} vs Équipe ${eq3}` : rot === 2 ? `Équipe ${eq2} vs Équipe ${eq4}` : `Équipe ${eq3} vs Équipe ${eq4}`
        });
      }
    }
    return items;
  })();

  const allPlayers = isPairedTournament && poolB
    ? [...poolA.players, ...poolB.players]
    : pool.players;

  const totalExpectedMatches = displayMatches.length;
  const allMatchesFinishedInitial =
    displayMatches.length === totalExpectedMatches &&
    displayMatches.every(dm => dm.match.team1Games !== null && dm.match.team2Games !== null);

  const [currentScores, setCurrentScores] = useState<Record<number, { t1: string; t2: string }>>(() => {
    const init: Record<number, { t1: string; t2: string }> = {};
    displayMatches.forEach(dm => {
      if (dm.match.team1Games !== null && dm.match.team2Games !== null) {
        init[dm.formIndex] = { t1: String(dm.match.team1Games), t2: String(dm.match.team2Games) };
      }
    });
    return init;
  });

  const router = useRouter();
  const [hasPromptedModal, setHasPromptedModal] = useState(allMatchesFinishedInitial);
  const [showModal, setShowModal] = useState(false);
  const [finalizeStep, setFinalizeStep] = useState<'prepare' | 'saved'>('prepare');
  const [finalizeError, setFinalizeError] = useState<string | null>(null);
  const [playersNextStatus, setPlayersNextStatus] = useState<Record<string, boolean>>({});
  const [isRegistering, setIsRegistering] = useState(false);
  const [isSavingProvisional, setIsSavingProvisional] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  const syncScoresFromForm = () => {
    if (!formRef.current) return { allFilled: false, newScores: {} as Record<number, { t1: string; t2: string }> };
    const formData = new FormData(formRef.current);
    let allFilled = true;
    const newScores: Record<number, { t1: string; t2: string }> = {};
    for (let i = 1; i <= totalExpectedMatches; i++) {
      const t1 = (formData.get(`m${i}_t1`) as string) || '';
      const t2 = (formData.get(`m${i}_t2`) as string) || '';
      if (t1 === '' || t2 === '') {
        allFilled = false;
      } else {
        newScores[i] = { t1, t2 };
      }
    }
    setCurrentScores(newScores);
    return { allFilled, newScores };
  };

  const openFinalizeModal = () => {
    syncScoresFromForm();
    setFinalizeStep('prepare');
    setFinalizeError(null);
    setShowModal(true);
  };

  useEffect(() => {
    const st: Record<string, boolean> = {};
    allPlayers.forEach(p => {
      st[p.userId] = true;
    });
    setPlayersNextStatus(st);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pool.id, partnerPool?.id]);

  const handleInputBlur = () => {
    const { allFilled } = syncScoresFromForm();

    if (allFilled && !hasPromptedModal) {
      setHasPromptedModal(true);
      setFinalizeStep('prepare');
      setFinalizeError(null);
      setShowModal(true);
    }
  };

  const generateWhatsAppText = () => {
    let text = isPairedTournament && poolB
      ? `🏆 *Scores Tournoi — Poules ${poolA.level} & ${poolB.level}*\n\n`
      : `🎾 *Scores Poule ${pool.level}*\n\n`;
    displayMatches.forEach(dm => {
      const m = dm.match;
      const s = currentScores[dm.formIndex];
      if (s) {
        const p1 = m.team1Player1.nickname || m.team1Player1.name.split(' ')[0];
        const p2 = m.team1Player2.nickname || m.team1Player2.name.split(' ')[0];
        const p3 = m.team2Player1.nickname || m.team2Player1.name.split(' ')[0];
        const p4 = m.team2Player2.nickname || m.team2Player2.name.split(' ')[0];
        const isCancelled = parseInt(s.t1, 10) === 0 && parseInt(s.t2, 10) === 0;
        text += `${p1} & ${p2}  *${s.t1} - ${s.t2}*${isCancelled ? ' (annulé)' : ''}  ${p3} & ${p4}\n`;
      }
    });
    const standings = allPlayers.map(pt => {
      let sessionPoints = 0;
      let wins = 0;
      let draws = 0;
      let losses = 0;
      let validMatches = 0;

      displayMatches.forEach(dm => {
        const m = dm.match;
        const s = currentScores[dm.formIndex];
        if (!s) return;

        const isTeam1 = m.team1Player1Id === pt.userId || m.team1Player2Id === pt.userId;
        const isTeam2 = m.team2Player1Id === pt.userId || m.team2Player2Id === pt.userId;

        if (!isTeam1 && !isTeam2) return;

        const myGames = isTeam1 ? parseInt(s.t1) : parseInt(s.t2);
        const theirGames = isTeam1 ? parseInt(s.t2) : parseInt(s.t1);

        if (!isNaN(myGames) && !isNaN(theirGames)) {
          if (myGames === 0 && theirGames === 0) return;
          validMatches++;
          sessionPoints += myGames;
          if (myGames > theirGames) { sessionPoints += 30; wins++; }
          else if (myGames === theirGames) { sessionPoints += 20; draws++; }
          else { sessionPoints += 10; losses++; }
        }
      });
      const sessionAvg = validMatches > 0 ? sessionPoints / validMatches : 0;
      return { player: pt.user, wins, draws, losses, validMatches, sessionPoints, sessionAvg };
    });

    standings.sort((a, b) => b.sessionAvg - a.sessionAvg || b.sessionPoints - a.sessionPoints);
    const topPlayers = standings.filter(s => s.validMatches === 3 && (s.wins === 3 || (s.wins === 2 && s.draws === 1)));
    const flopPlayers = standings.filter(s => s.validMatches === 3 && s.losses === 3);

    if (topPlayers.length > 0 || flopPlayers.length > 0) {
      text += `\n`;
      if (topPlayers.length > 0) {
        text += `🏆 *TOP* : ${topPlayers.map(tp => `${tp.player.nickname || tp.player.name.split(' ')[0]} (Moy: ${tp.sessionAvg.toFixed(2).replace('.', ',')})`).join(', ')}\n`;
      }
      if (flopPlayers.length > 0) {
        text += `💩 *FLOP* : ${flopPlayers.map(fp => `${fp.player.nickname || fp.player.name.split(' ')[0]} (Moy: ${fp.sessionAvg.toFixed(2).replace('.', ',')})`).join(', ')}\n`;
      }
    }

    if (nextSession) {
      text += `\n📅 *Présents prochaine session (${new Date(nextSession.date).toLocaleDateString('fr-FR')})* :\n`;
      let hasPresences = false;
      allPlayers.forEach(p => {
        if (playersNextStatus[p.userId]) {
          text += `- ${p.user.nickname || p.user.name.split(' ')[0]}\n`;
          hasPresences = true;
        }
      });
      if (!hasPresences) {
        text += `(Aucun inscrit pour le moment)\n`;
      }
    }
    return text;
  };

  const handleSaveProvisional = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSavingProvisional || !formRef.current) return;

    syncScoresFromForm();
    setIsSavingProvisional(true);
    const stopLoader = startManualLoading({
      title: 'Enregistrement des scores...',
      subtitle: "Ne fermez pas l'application, transmission au serveur en cours...",
      mode: 'sending',
    });

    try {
      const formData = new FormData(formRef.current);
      formData.set('redirect', 'false');
      await saveScoresAction(formData);
      router.refresh();
      showGlobalFeedback('Scores provisoires bien enregistrés !', 'success');
    } catch (err) {
      console.error('Failed to save provisional scores', err);
      showGlobalFeedback(
        "Impossible d'enregistrer les scores (réseau faible ?). Vérifiez votre connexion et réessayez.",
        'error'
      );
    } finally {
      stopLoader();
      setIsSavingProvisional(false);
    }
  };

  const handleFinalize = async () => {
    if (isRegistering) return;
    syncScoresFromForm();
    setFinalizeError(null);
    setIsRegistering(true);

    const stopLoader = startManualLoading({
      title: 'Enregistrement des scores...',
      subtitle: "Ne fermez pas l'application, transmission au serveur en cours...",
      mode: 'sending',
    });

    try {
      if (nextSession) {
        const usersToRegister = Object.keys(playersNextStatus).filter(uid => playersNextStatus[uid]);
        await registerPlayersNextSession(nextSession.id, usersToRegister);
      }

      if (formRef.current) {
        const formData = new FormData(formRef.current);
        formData.set('redirect', 'false');
        await saveScoresAction(formData);
      }

      setFinalizeStep('saved');
      router.refresh();
      showGlobalFeedback('Scores bien enregistrés sur le serveur !', 'success');
    } catch (e) {
      console.error("Failed to finalize", e);
      setFinalizeError("Impossible de transmettre les scores au serveur (réseau faible ?). Vos scores n'ont pas été perdus : réessayez dès que vous captez.");
    } finally {
      stopLoader();
      setIsRegistering(false);
    }
  };

  const handleShareWhatsApp = () => {
    const textToShare = generateWhatsAppText();
    if (navigator.share && navigator.canShare && navigator.canShare({ text: textToShare })) {
      navigator.share({ title: "APT Padel", text: textToShare }).catch(e => console.log(e));
    } else {
      const encodedText = encodeURIComponent(textToShare);
      window.open(`https://wa.me/?text=${encodedText}`, '_blank');
    }
  };

  const isTournamentStyle = Boolean(pool.session.isTournament);

  return (
    <>
      <form ref={formRef} onSubmit={handleSaveProvisional} className="space-y-6" onBlur={handleInputBlur}>
        <input type="hidden" name="poolId" value={pool.id} />
        {partnerPool && <input type="hidden" name="partnerPoolId" value={partnerPool.id} />}
        <input type="hidden" name="sessionId" value={pool.sessionId} />

        {displayMatches.map(dm => {
          const m = dm.match;
          const isFinished = m.team1Games !== null;
          return (
            <div
              key={m.id}
              className={`border rounded-2xl overflow-hidden transition-colors shadow-xs ${
                isTournamentStyle
                  ? 'border-[#C3E1F7] hover:border-[#1C82C9]'
                  : 'border-slate-200 hover:border-[#FED7BA]'
              }`}
            >
              <div className={`px-5 py-3 font-bold text-white flex flex-wrap justify-between items-center gap-2 ${
                isTournamentStyle
                  ? 'bg-gradient-to-r from-[#0E3565] to-[#1467A3]'
                  : 'bg-gradient-to-r from-[#091628] to-[#16335A]'
              }`}>
                <div className="flex items-center gap-2.5">
                  <span className="font-display text-lg font-extrabold uppercase tracking-wide">{dm.label}</span>
                  {dm.subLabel && (
                    <span className="text-[11px] font-bold bg-white/15 text-[#C3E1F7] px-2.5 py-0.5 rounded-full border border-white/15">
                      {dm.subLabel}
                    </span>
                  )}
                </div>
                {isFinished ? (
                  <span className="inline-flex items-center gap-1 text-xs font-extrabold bg-[#0E8F5B]/90 text-white px-2.5 py-0.5 rounded-full">
                    <CheckCircle2 size={12} />
                    <span>Terminé</span>
                  </span>
                ) : (
                  <span className="text-xs font-bold text-slate-300 bg-white/10 px-2.5 py-0.5 rounded-full">
                    En attente
                  </span>
                )}
              </div>

              <div className="flex flex-col md:flex-row p-5 sm:p-6 gap-5 items-center justify-between bg-white">
                <input type="hidden" name={`m${dm.formIndex}_id`} value={m.id} />

                <div className="flex-1 text-center md:text-right w-full md:w-auto">
                  <div className={`font-extrabold text-base sm:text-lg px-4 py-2.5 rounded-xl inline-block border ${
                    isTournamentStyle
                      ? 'text-[#0E223D] bg-[#E6F3FC] border-[#C3E1F7]'
                      : 'text-[#0E223D] bg-[#FFF1E6] border-[#FED7BA]'
                  }`}>
                    {m.team1Player1.nickname || m.team1Player1.name.split(' ')[0]} <span className="text-slate-400 font-bold">&amp;</span> {m.team1Player2.nickname || m.team1Player2.name.split(' ')[0]}
                  </div>
                </div>

                {canEditScores && pool.session.status !== 'TERMINEE' ? (
                  <div className="flex items-center gap-3 bg-[#F3F6FA] p-3 rounded-2xl border border-slate-200">
                    <input
                      type="number"
                      inputMode="numeric"
                      name={`m${dm.formIndex}_t1`}
                      defaultValue={m.team1Games ?? ''}
                      min="0"
                      max="20"
                      placeholder="0"
                      required
                      className={`w-20 h-14 bg-white border-2 rounded-xl text-center font-display font-extrabold text-3xl tabular-nums focus:outline-none focus:ring-4 ${
                        isTournamentStyle
                          ? 'border-[#1C82C9] text-[#1467A3] focus:ring-[#E6F3FC]'
                          : 'border-[#F06D16] text-[#D95B09] focus:ring-[#FFF1E6]'
                      }`}
                    />
                    <span className="font-display font-extrabold text-slate-400 text-2xl">-</span>
                    <input
                      type="number"
                      inputMode="numeric"
                      name={`m${dm.formIndex}_t2`}
                      defaultValue={m.team2Games ?? ''}
                      min="0"
                      max="20"
                      placeholder="0"
                      required
                      className={`w-20 h-14 bg-white border-2 rounded-xl text-center font-display font-extrabold text-3xl tabular-nums focus:outline-none focus:ring-4 ${
                        isTournamentStyle
                          ? 'border-[#1467A3] text-[#0E223D] focus:ring-[#E6F3FC]'
                          : 'border-[#0E223D] text-[#0E223D] focus:ring-slate-200'
                      }`}
                    />
                  </div>
                ) : (
                  <div className="flex items-center gap-5 font-display font-extrabold text-4xl sm:text-5xl tabular-nums">
                    <span className={m.winningTeam === 1 ? (isTournamentStyle ? 'text-[#1467A3]' : 'text-[#D95B09]') : m.team1Games !== null ? 'text-[#0E223D]' : 'text-slate-300'}>
                      {m.team1Games ?? '-'}
                    </span>
                    <span className="text-slate-300 text-2xl">-</span>
                    <span className={m.winningTeam === 2 ? 'text-[#0E8F5B]' : m.team2Games !== null ? 'text-[#0E223D]' : 'text-slate-300'}>
                      {m.team2Games ?? '-'}
                    </span>
                  </div>
                )}

                <div className="flex-1 text-center md:text-left w-full md:w-auto">
                  <div className={`font-extrabold text-base sm:text-lg px-4 py-2.5 rounded-xl inline-block border ${
                    isTournamentStyle
                      ? 'text-[#0E223D] bg-[#F8FAFC] border-slate-200'
                      : 'text-[#0E223D] bg-[#E6F3FC] border-[#C3E1F7]'
                  }`}>
                    {m.team2Player1.nickname || m.team2Player1.name.split(' ')[0]} <span className="text-slate-400 font-bold">&amp;</span> {m.team2Player2.nickname || m.team2Player2.name.split(' ')[0]}
                  </div>
                </div>
              </div>
            </div>
          );
        })}

        {canEditScores && pool.session.status !== 'TERMINEE' && (
          <div className="text-center pt-6 border-t border-slate-200">
            {allMatchesFinishedInitial || hasPromptedModal ? (
              <div className="flex flex-col items-center gap-3">
                <button
                  type="button"
                  onClick={openFinalizeModal}
                  className={`${
                    isTournamentStyle ? 'bg-[#1467A3] hover:bg-[#0E4F80]' : 'bg-[#0E8F5B] hover:bg-[#0B7349]'
                  } text-white font-extrabold py-4 px-8 rounded-2xl shadow-lg transition-all text-base sm:text-lg w-full md:w-auto inline-flex items-center justify-center gap-2.5 cursor-pointer`}
                >
                  <CheckCircle2 size={20} />
                  <span>Finaliser la session</span>
                  <ArrowRight size={18} />
                </button>
              </div>
            ) : (
              <>
                <p className="text-slate-500 mb-4 text-xs sm:text-sm font-medium">
                  Assurez-vous que les scores des {totalExpectedMatches} matchs sont saisis.
                </p>
                <input type="hidden" name="redirect" value="false" />
                <button
                  type="submit"
                  disabled={isSavingProvisional}
                  className={`${
                    isTournamentStyle ? 'bg-[#1467A3] hover:bg-[#0E4F80]' : 'bg-[#D95B09] hover:bg-[#B84A05]'
                  } text-white font-extrabold py-4 px-8 rounded-2xl shadow-lg transition-all text-base sm:text-lg w-full md:w-auto disabled:opacity-60 inline-flex items-center justify-center gap-2.5 cursor-pointer`}
                >
                  {isSavingProvisional ? <Loader2 size={20} className="animate-spin" /> : <Save size={20} />}
                  <span>{isSavingProvisional ? 'Enregistrement en cours...' : 'Enregistrer les scores provisoires'}</span>
                </button>
              </>
            )}
          </div>
        )}
      </form>

      {/* MODAL FINALISATION */}
      {showModal && (
        <div className="fixed inset-0 bg-[#091628]/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl border border-slate-200 max-h-[90vh] flex flex-col">
            <div className={`${
              finalizeStep === 'saved'
                ? 'bg-gradient-to-r from-[#0E8F5B] to-[#0A7047]'
                : isTournamentStyle
                  ? 'hero-court-banner-tournoi'
                  : 'hero-court-banner'
            } p-6 text-white text-center relative shrink-0`}>
              <button
                onClick={() => !isRegistering && setShowModal(false)}
                type="button"
                disabled={isRegistering}
                className="absolute top-4 right-4 w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors disabled:opacity-40 cursor-pointer"
                aria-label="Fermer"
              >
                <X size={20} />
              </button>
              <div className="w-12 h-12 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center mx-auto mb-3 relative z-10">
                {finalizeStep === 'saved' ? <Sparkles size={24} /> : <CheckCircle2 size={24} />}
              </div>
              <h3 className="font-display text-2xl sm:text-3xl font-extrabold uppercase tracking-wide relative z-10">
                {finalizeStep === 'saved' ? 'Scores enregistrés !' : 'Finalisation'}
              </h3>
              {finalizeStep === 'saved' ? (
                <p className="font-medium opacity-95 mt-1 text-xs sm:text-sm relative z-10">
                  Toutes les données ont bien été reçues par le serveur.
                </p>
              ) : nextSession ? (
                <p className="font-medium opacity-90 mt-1 text-xs sm:text-sm relative z-10">
                  Inscriptions pour la session du {new Date(nextSession.date).toLocaleDateString('fr-FR')}
                </p>
              ) : null}
            </div>

            {finalizeStep === 'prepare' ? (
              <div className="p-6 space-y-3.5 overflow-y-auto">
                {nextSession && allPlayers.map(p => {
                  const isYes = playersNextStatus[p.userId] === true;
                  return (
                    <div key={p.userId} className="flex justify-between items-center p-3 sm:p-3.5 border border-slate-200 rounded-2xl bg-[#F8FAFC]">
                      <span className="font-bold text-[#0E223D] flex-1 flex items-center gap-1.5 text-sm sm:text-base">
                        {(p.user.stars || 0) > 0 && (
                          <span className="inline-flex items-center gap-0.5 text-[#E5A410]">
                            {Array.from({ length: p.user.stars }).map((_, idx) => (
                              <Star key={idx} size={13} className="fill-[#E5A410] text-[#E5A410]" />
                            ))}
                          </span>
                        )}
                        <span>{p.user.nickname || p.user.name}</span>
                      </span>
                      <div className="flex bg-white rounded-full p-1 border border-slate-200 shadow-xs shrink-0">
                        <button
                          type="button"
                          disabled={isRegistering}
                          onClick={() => setPlayersNextStatus(prev => ({ ...prev, [p.userId]: true }))}
                          className={`px-4 py-1.5 rounded-full font-bold text-xs sm:text-sm transition-colors cursor-pointer ${
                            isYes ? 'bg-[#0E8F5B] text-white' : 'text-slate-400 hover:bg-slate-100'
                          }`}
                        >
                          Oui
                        </button>
                        <button
                          type="button"
                          disabled={isRegistering}
                          onClick={() => setPlayersNextStatus(prev => ({ ...prev, [p.userId]: false }))}
                          className={`px-4 py-1.5 rounded-full font-bold text-xs sm:text-sm transition-colors cursor-pointer ${
                            !isYes ? 'bg-[#DC2626] text-white' : 'text-slate-400 hover:bg-slate-100'
                          }`}
                        >
                          Non
                        </button>
                      </div>
                    </div>
                  );
                })}

                {finalizeError && (
                  <div className="bg-[#FEECEB] border border-red-200 text-[#DC2626] text-xs sm:text-sm font-bold p-3.5 rounded-2xl flex items-start gap-2">
                    <AlertTriangle size={16} className="shrink-0 mt-0.5" />
                    <span>{finalizeError}</span>
                  </div>
                )}

                <div className="mt-4 space-y-2.5 pt-4 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={handleFinalize}
                    disabled={isRegistering}
                    className={`w-full ${
                      isTournamentStyle ? 'bg-[#1467A3] hover:bg-[#0E4F80]' : 'bg-[#0E223D] hover:bg-[#16335A]'
                    } text-white font-extrabold py-4 rounded-2xl shadow-lg transition-all disabled:opacity-50 flex items-center justify-center gap-2 text-base cursor-pointer`}
                  >
                    {isRegistering ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />}
                    <span>{isRegistering ? 'Enregistrement en cours...' : 'Enregistrer les scores'}</span>
                  </button>
                  <p className="text-center text-xs text-slate-500 font-medium">
                    Les scores sont d&apos;abord enregistrés sur le serveur, puis vous pourrez partager sur WhatsApp.
                  </p>
                </div>
              </div>
            ) : (
              <div className="p-6 space-y-3.5">
                <div className="bg-[#E6F7F0] border border-emerald-200 rounded-2xl p-4 text-center space-y-1">
                  <p className="font-extrabold text-[#0E8F5B] text-base flex items-center justify-center gap-1.5">
                    <CheckCircle2 size={18} />
                    <span>Transmission terminée</span>
                  </p>
                  <p className="text-xs font-medium text-emerald-900/80">
                    Les scores{nextSession ? ' et les inscriptions à la prochaine session' : ''} sont bien sauvegardés. Vous pouvez maintenant publier sur WhatsApp.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleShareWhatsApp}
                  className="w-full bg-[#25D366] hover:bg-[#1DA851] text-white font-extrabold py-4 rounded-2xl shadow-lg transition-all flex items-center justify-center gap-2 text-base cursor-pointer"
                >
                  <MessageCircle size={20} />
                  <span>Partager sur WhatsApp</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowModal(false);
                    router.push(`/session/${pool.sessionId}/results`);
                  }}
                  className="w-full bg-[#F3F6FA] hover:bg-slate-200 text-[#0E223D] font-bold py-3.5 rounded-2xl transition-colors text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <BarChart3 size={16} />
                  <span>Voir les résultats de la session</span>
                  <ArrowRight size={15} />
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
