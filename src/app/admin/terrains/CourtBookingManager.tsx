'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Calendar,
  Check,
  Clock,
  MapPin,
  Phone,
  Plus,
  Trash2,
  X,
  AlertCircle,
  Trophy,
  Settings2,
} from 'lucide-react';
import {
  addCourtReservationsBatch,
  deleteSingleCourtReservation,
  deleteSlotReservations,
} from './actions';
import { startManualLoading, showGlobalFeedback } from '@/components/GlobalLoadingOverlay';

export interface BookingClub {
  id: string;
  name: string;
  city: string;
  address: string;
  phone: string | null;
}

export interface BookingReservation {
  id: string;
  clubId: string;
  name: string;
  startTime: string;
  club: {
    id: string;
    name: string;
    city: string;
    phone: string | null;
  };
}

export interface BookingSession {
  id: string;
  dateIso: string;
  status: string;
  courts: number;
  isTournament: boolean;
  registeredCount: number;
  reservations: BookingReservation[];
}

const QUICK_TIMES = [
  '17:30',
  '18:00',
  '18:15',
  '18:30',
  '19:00',
  '19:30',
  '19:45',
  '20:00',
  '20:15',
  '20:30',
];

const QUICK_COURT_NUMBERS = Array.from({ length: 16 }, (_, idx) => String(idx + 1));

function formatTimeFr(hhmm: string) {
  return hhmm.replace(':', 'h');
}

function formatDateFr(iso: string) {
  const raw = new Date(iso).toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

function sanitizeTelHref(phone: string) {
  return `tel:${phone.replace(/[^\d+]/g, '')}`;
}

function compareCourtNames(a: string, b: string) {
  return a.localeCompare(b, 'fr', { numeric: true, sensitivity: 'base' });
}

export default function CourtBookingManager({
  sessions,
  clubs,
  initialSessionId,
}: {
  sessions: BookingSession[];
  clubs: BookingClub[];
  initialSessionId?: string;
}) {
  const router = useRouter();

  const defaultSessionId =
    (initialSessionId && sessions.some((s) => s.id === initialSessionId)
      ? initialSessionId
      : sessions[0]?.id) || '';

  const [selectedSessionId, setSelectedSessionId] = useState<string>(defaultSessionId);

  const selectedSession = useMemo(
    () => sessions.find((s) => s.id === selectedSessionId) || sessions[0] || null,
    [sessions, selectedSessionId]
  );

  // Pré-sélectionne le dernier club utilisé sur la session ou le premier club de la liste
  const defaultClubId = useMemo(() => {
    if (selectedSession && selectedSession.reservations.length > 0) {
      return selectedSession.reservations[selectedSession.reservations.length - 1].clubId;
    }
    return clubs[0]?.id || '';
  }, [selectedSession, clubs]);

  const [selectedClubId, setSelectedClubId] = useState<string>(defaultClubId);
  const [selectedTime, setSelectedTime] = useState<string>('18:15');
  const [selectedCourts, setSelectedCourts] = useState<string[]>([]);
  const [customCourtInput, setCustomCourtInput] = useState<string>('');
  const [isBusy, setIsBusy] = useState<boolean>(false);

  // Si on change de session et que le club sélectionné n'existe pas, réinitialiser proprement
  useEffect(() => {
    if (!selectedClubId && clubs[0]?.id) {
      setSelectedClubId(clubs[0].id);
    }
  }, [selectedClubId, clubs]);

  // Vide les cases cochées si on change de session, de club ou d'heure pour éviter toute confusion
  const handleSelectSession = (id: string) => {
    setSelectedSessionId(id);
    setSelectedCourts([]);
  };

  const handleSelectClub = (clubId: string) => {
    setSelectedClubId(clubId);
    setSelectedCourts([]);
  };

  const handleSelectTime = (time: string) => {
    setSelectedTime(time);
    setSelectedCourts([]);
  };

  const selectedClub = useMemo(
    () => clubs.find((c) => c.id === selectedClubId) || null,
    [clubs, selectedClubId]
  );

  // Terrains déjà réservés pour la combinaison (session, club, heure) actuellement sélectionnée
  const alreadyBookedAtSlot = useMemo(() => {
    const set = new Set<string>();
    if (!selectedSession || !selectedClubId || !selectedTime) return set;
    for (const r of selectedSession.reservations) {
      if (r.clubId === selectedClubId && r.startTime === selectedTime) {
        set.add(r.name.trim().toLowerCase());
      }
    }
    return set;
  }, [selectedSession, selectedClubId, selectedTime]);

  const toggleCourt = (courtLabel: string) => {
    const clean = courtLabel.trim();
    if (!clean) return;
    if (alreadyBookedAtSlot.has(clean.toLowerCase())) return;
    setSelectedCourts((prev) =>
      prev.includes(clean)
        ? prev.filter((c) => c !== clean)
        : [...prev, clean].sort(compareCourtNames)
    );
  };

  const handleAddCustomCourt = () => {
    const clean = customCourtInput.trim();
    if (!clean) return;
    if (alreadyBookedAtSlot.has(clean.toLowerCase())) {
      showGlobalFeedback(`Le terrain ${clean} est déjà réservé à ${formatTimeFr(selectedTime)}.`, 'error');
      return;
    }
    setSelectedCourts((prev) =>
      prev.some((c) => c.toLowerCase() === clean.toLowerCase())
        ? prev
        : [...prev, clean].sort(compareCourtNames)
    );
    setCustomCourtInput('');
  };

  const handleSubmitBatch = async () => {
    if (!selectedSession || !selectedClub || !selectedTime || selectedCourts.length === 0) return;

    setIsBusy(true);
    const stopLoading = startManualLoading({
      title: 'Enregistrement des terrains...',
      subtitle: `${selectedClub.name} · ${formatTimeFr(selectedTime)}`,
      mode: 'sending',
    });

    try {
      const res = await addCourtReservationsBatch(
        selectedSession.id,
        selectedClub.id,
        selectedTime,
        selectedCourts
      );

      if (!res.ok) {
        showGlobalFeedback(res.error, 'error');
        return;
      }

      setSelectedCourts([]);
      router.refresh();
      const plural = res.addedCount > 1 ? 'terrains ajoutés' : 'terrain ajouté';
      showGlobalFeedback(
        `${res.addedCount} ${plural} — ${selectedClub.name} à ${formatTimeFr(selectedTime)}`,
        'success'
      );
    } catch {
      showGlobalFeedback("Impossible d'enregistrer les terrains. Réessayez.", 'error');
    } finally {
      stopLoading();
      setIsBusy(false);
    }
  };

  const handleDeleteSingle = async (resItem: BookingReservation) => {
    if (!selectedSession) return;
    const confirmed = window.confirm(
      `Annuler le Terrain ${resItem.name} (${resItem.club.name} à ${formatTimeFr(resItem.startTime)}) ?`
    );
    if (!confirmed) return;

    setIsBusy(true);
    const stopLoading = startManualLoading({
      title: 'Suppression du terrain...',
      subtitle: `${resItem.club.name} · Terrain ${resItem.name}`,
      mode: 'sending',
    });

    try {
      const res = await deleteSingleCourtReservation(selectedSession.id, resItem.id);
      if (!res.ok) {
        showGlobalFeedback(res.error, 'error');
        return;
      }
      router.refresh();
      showGlobalFeedback(
        `Terrain ${resItem.name} (${formatTimeFr(resItem.startTime)}) annulé.`,
        'success'
      );
    } catch {
      showGlobalFeedback('Erreur lors de la suppression.', 'error');
    } finally {
      stopLoading();
      setIsBusy(false);
    }
  };

  const handleDeleteSlot = async (
    clubId: string,
    clubName: string,
    startTime: string,
    count: number
  ) => {
    if (!selectedSession) return;
    const confirmed = window.confirm(
      `Annuler les ${count} terrain(s) de ${clubName} à ${formatTimeFr(startTime)} ?`
    );
    if (!confirmed) return;

    setIsBusy(true);
    const stopLoading = startManualLoading({
      title: 'Suppression du créneau...',
      subtitle: `${clubName} · ${formatTimeFr(startTime)}`,
      mode: 'sending',
    });

    try {
      const res = await deleteSlotReservations(selectedSession.id, clubId, startTime);
      if (!res.ok) {
        showGlobalFeedback(res.error, 'error');
        return;
      }
      router.refresh();
      showGlobalFeedback(
        `Créneau ${formatTimeFr(startTime)} (${clubName}) annulé.`,
        'success'
      );
    } catch {
      showGlobalFeedback('Erreur lors de la suppression du créneau.', 'error');
    } finally {
      stopLoading();
      setIsBusy(false);
    }
  };

  // Groupement des réservations par Club -> Créneau horaire (triés proprement)
  const groupedByClub = useMemo(() => {
    if (!selectedSession) return [];
    const clubMap = new Map<
      string,
      {
        clubId: string;
        clubName: string;
        clubCity: string;
        clubPhone: string | null;
        totalCount: number;
        slots: Map<string, BookingReservation[]>;
      }
    >();

    for (const r of selectedSession.reservations) {
      let entry = clubMap.get(r.clubId);
      if (!entry) {
        entry = {
          clubId: r.clubId,
          clubName: r.club.name,
          clubCity: r.club.city,
          clubPhone: r.club.phone,
          totalCount: 0,
          slots: new Map(),
        };
        clubMap.set(r.clubId, entry);
      }
      entry.totalCount += 1;
      const list = entry.slots.get(r.startTime) || [];
      list.push(r);
      entry.slots.set(r.startTime, list);
    }

    return Array.from(clubMap.values())
      .sort((a, b) => a.clubName.localeCompare(b.clubName, 'fr'))
      .map((entry) => ({
        ...entry,
        sortedSlots: Array.from(entry.slots.entries())
          .sort(([tA], [tB]) => tA.localeCompare(tB))
          .map(([time, items]) => ({
            time,
            items: [...items].sort((a, b) => compareCourtNames(a.name, b.name)),
          })),
      }));
  }, [selectedSession]);

  if (sessions.length === 0) {
    return (
      <div className="pro-card p-8 text-center space-y-3">
        <Calendar size={32} className="mx-auto text-slate-300" />
        <p className="text-base font-extrabold text-[#0E223D]">
          Aucune session à venir pour le moment.
        </p>
        <p className="text-sm text-[#4E607A]">
          Créez d&apos;abord une session dans l&apos;administration avant de saisir les réservations de terrains.
        </p>
        <div className="pt-2">
          <Link href="/admin" className="pro-btn pro-btn-navy pro-btn-sm">
            Retour à l&apos;Admin
          </Link>
        </div>
      </div>
    );
  }

  if (clubs.length === 0) {
    return (
      <div className="pro-card p-8 text-center space-y-3">
        <MapPin size={32} className="mx-auto text-slate-300" />
        <p className="text-base font-extrabold text-[#0E223D]">
          Aucun club de padel n&apos;est enregistré.
        </p>
        <div className="pt-2">
          <Link href="/admin/clubs" className="pro-btn pro-btn-primary pro-btn-sm">
            Ajouter un club
          </Link>
        </div>
      </div>
    );
  }

  const bookedCount = selectedSession?.reservations.length || 0;
  const openCourts = selectedSession?.courts || 0;
  const registeredCount = selectedSession?.registeredCount || 0;
  const possiblePools = Math.floor(registeredCount / 4);
  const referenceNeeded = openCourts > 0 ? openCourts : possiblePools;
  const surplusCount = bookedCount - referenceNeeded;

  return (
    <div className="flex flex-col gap-5">
      {/* 1. CHOIX DE LA SESSION + COMPTEURS */}
      <div className="pro-card p-4 sm:p-5 space-y-4">
        <div className="flex flex-col gap-2.5">
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#64748B]">
            Session concernée
          </div>
          <div className="flex flex-wrap gap-2">
            {sessions.map((s) => {
              const isSelected = s.id === selectedSession?.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => handleSelectSession(s.id)}
                  className={`px-4 py-2.5 rounded-xl text-sm font-extrabold border-2 transition-all inline-flex items-center gap-2 cursor-pointer ${
                    isSelected
                      ? 'bg-[#0E223D] text-white border-[#0E223D] shadow-sm'
                      : 'bg-[#F8FAFC] text-[#0E223D] border-slate-200 hover:border-[#1C82C9]'
                  }`}
                >
                  <Calendar size={15} />
                  <span>{formatDateFr(s.dateIso)}</span>
                  {s.isTournament && (
                    <span className="inline-flex items-center gap-1 text-[10px] uppercase tracking-wider bg-[#1467A3] text-white px-2 py-0.5 rounded-full">
                      <Trophy size={10} />
                      Tournoi
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* 3 compteurs repères (sans synchro automatique de session.courts) */}
        <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
          <div className="stat-tile !p-3 sm:!p-4">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#64748B]">
              Terrains réservés
            </div>
            <div className="font-display text-3xl sm:text-4xl font-extrabold text-[#1467A3] tabular-nums leading-none mt-1">
              {bookedCount}
            </div>
          </div>
          <div className="stat-tile !p-3 sm:!p-4">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#64748B]">
              Terrains ouverts
            </div>
            <div className="font-display text-3xl sm:text-4xl font-extrabold text-[#0E223D] tabular-nums leading-none mt-1">
              {openCourts > 0 ? openCourts : '—'}
            </div>
          </div>
          <div className="stat-tile !p-3 sm:!p-4">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#64748B]">
              Inscrits
            </div>
            <div className="font-display text-3xl sm:text-4xl font-extrabold text-[#0E8F5B] tabular-nums leading-none mt-1">
              {registeredCount}
            </div>
            <div className="text-[11px] font-bold text-[#64748B] mt-0.5">
              {possiblePools} poule{possiblePools > 1 ? 's' : ''}
            </div>
          </div>
        </div>

        {bookedCount > 0 && referenceNeeded > 0 && surplusCount > 0 && (
          <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-[#FFF7ED] border border-[#FED7AA] text-[#9A3412] text-xs sm:text-sm font-bold">
            <AlertCircle size={16} className="shrink-0 text-[#F06D16]" />
            <span>
              <strong>{surplusCount} terrain{surplusCount > 1 ? 's' : ''}</strong> réservé{surplusCount > 1 ? 's' : ''} en plus par rapport aux{' '}
              {openCourts > 0 ? `${openCourts} terrains ouverts` : `${possiblePools} poules actuelles`} (pratique pour annuler le vendredi).
            </span>
          </div>
        )}
      </div>

      {/* 2. AJOUT RAPIDE EN 3 ÉTAPES */}
      <div className="pro-card p-4 sm:p-6 space-y-6">
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
          <div>
            <div className="section-eyebrow">Saisie rapide</div>
            <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-[#0E223D]">
              Ajouter des terrains
            </h2>
          </div>
          <Link
            href="/admin/clubs"
            className="text-xs font-extrabold text-[#1467A3] hover:text-[#0E223D] inline-flex items-center gap-1"
          >
            <Settings2 size={14} />
            <span>Numéros des clubs</span>
          </Link>
        </div>

        {/* ÉTAPE 1 : CLUB + APPEL DIRECT */}
        <div className="space-y-2.5">
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-[#0E223D] text-white text-xs font-extrabold flex items-center justify-center shrink-0">
              1
            </span>
            <span className="text-sm font-extrabold uppercase tracking-wide text-[#0E223D]">
              Choisir le club
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {clubs.map((club) => {
              const isSelected = club.id === selectedClubId;
              return (
                <div
                  key={club.id}
                  onClick={() => handleSelectClub(club.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleSelectClub(club.id);
                    }
                  }}
                  className={`p-4 rounded-2xl border-2 transition-all flex items-center justify-between gap-3 cursor-pointer select-none ${
                    isSelected
                      ? 'border-[#1C82C9] bg-[#E6F3FC]/60 shadow-sm'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-extrabold text-base text-[#0E223D] truncate">
                        {club.name}
                      </span>
                      {isSelected && (
                        <span className="w-5 h-5 rounded-full bg-[#1C82C9] text-white flex items-center justify-center shrink-0">
                          <Check size={12} strokeWidth={3} />
                        </span>
                      )}
                    </div>
                    <div className="text-xs font-semibold text-[#4E607A] mt-0.5 truncate">
                      {club.city}
                    </div>
                  </div>

                  {club.phone ? (
                    <a
                      href={sanitizeTelHref(club.phone)}
                      onClick={(e) => e.stopPropagation()}
                      className="shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#0E8F5B] hover:bg-[#0B7349] text-white font-extrabold text-xs shadow-xs transition-colors tabular-nums"
                      title={`Appeler ${club.name}`}
                    >
                      <Phone size={14} />
                      <span>{club.phone}</span>
                    </a>
                  ) : (
                    <Link
                      href="/admin/clubs"
                      onClick={(e) => e.stopPropagation()}
                      className="shrink-0 text-[11px] font-bold text-[#64748B] hover:text-[#1467A3] underline"
                    >
                      + Tél.
                    </Link>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* ÉTAPE 2 : HEURE */}
        <div className="space-y-2.5">
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-[#0E223D] text-white text-xs font-extrabold flex items-center justify-center shrink-0">
              2
            </span>
            <span className="text-sm font-extrabold uppercase tracking-wide text-[#0E223D]">
              Choisir l&apos;heure du créneau
            </span>
          </div>

          <div className="flex flex-wrap gap-2 items-center">
            {QUICK_TIMES.map((time) => {
              const isSelected = selectedTime === time;
              return (
                <button
                  key={time}
                  type="button"
                  onClick={() => handleSelectTime(time)}
                  className={`min-w-[74px] px-3.5 py-2.5 rounded-xl font-extrabold text-sm tabular-nums border-2 transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-[#1467A3] text-white border-[#1467A3] shadow-xs'
                      : 'bg-[#F8FAFC] text-[#0E223D] border-slate-200 hover:border-[#1C82C9]'
                  }`}
                >
                  {formatTimeFr(time)}
                </button>
              );
            })}

            <label className="inline-flex items-center gap-2 bg-[#F8FAFC] border-2 border-slate-200 rounded-xl px-3 py-1.5 ml-0 sm:ml-1">
              <Clock size={15} className="text-[#4E607A]" />
              <span className="text-xs font-extrabold text-[#4E607A]">Autre :</span>
              <input
                type="time"
                value={selectedTime}
                onChange={(e) => handleSelectTime(e.target.value)}
                className="font-extrabold text-sm text-[#0E223D] bg-transparent outline-none tabular-nums"
              />
            </label>
          </div>
        </div>

        {/* ÉTAPE 3 : NUMÉROS DE TERRAINS */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-[#0E223D] text-white text-xs font-extrabold flex items-center justify-center shrink-0">
                3
              </span>
              <span className="text-sm font-extrabold uppercase tracking-wide text-[#0E223D]">
                Toucher les numéros de terrains
              </span>
            </div>
            {selectedCourts.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedCourts([])}
                className="text-xs font-extrabold text-[#DC2626] hover:underline cursor-pointer"
              >
                Tout décocher ({selectedCourts.length})
              </button>
            )}
          </div>

          <div className="grid grid-cols-4 sm:grid-cols-8 gap-2.5">
            {QUICK_COURT_NUMBERS.map((num) => {
              const isBooked = alreadyBookedAtSlot.has(num.toLowerCase());
              const isSelected = selectedCourts.includes(num);

              return (
                <button
                  key={num}
                  type="button"
                  disabled={isBooked || isBusy}
                  onClick={() => toggleCourt(num)}
                  className={`h-14 rounded-2xl font-display text-2xl font-extrabold tabular-nums border-2 transition-all flex flex-col items-center justify-center leading-none ${
                    isBooked
                      ? 'bg-[#E6F7F0] border-[#86EFAC] text-[#0E8F5B] cursor-not-allowed'
                      : isSelected
                        ? 'bg-[#F06D16] border-[#D95B09] text-white shadow-md scale-[1.03] cursor-pointer'
                        : 'bg-white border-slate-200 text-[#0E223D] hover:border-[#F06D16] hover:bg-[#FFF7ED] cursor-pointer'
                  }`}
                  title={
                    isBooked
                      ? `Terrain ${num} déjà réservé à ${formatTimeFr(selectedTime)}`
                      : `Terrain ${num}`
                  }
                >
                  <span>{num}</span>
                  {isBooked && (
                    <span className="text-[9px] font-sans font-extrabold uppercase tracking-wider mt-0.5 inline-flex items-center gap-0.5">
                      <Check size={10} strokeWidth={3} /> Pris
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Numéros personnalisés éventuellement sélectionnés (hors 1..16) */}
          {selectedCourts.some((c) => !QUICK_COURT_NUMBERS.includes(c)) && (
            <div className="flex flex-wrap gap-2 pt-1">
              {selectedCourts
                .filter((c) => !QUICK_COURT_NUMBERS.includes(c))
                .map((custom) => (
                  <button
                    key={custom}
                    type="button"
                    onClick={() => toggleCourt(custom)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F06D16] text-white text-xs font-extrabold cursor-pointer"
                  >
                    <span>Terrain {custom}</span>
                    <X size={14} />
                  </button>
                ))}
            </div>
          )}

          {/* Champ optionnel pour un autre n° (ex: 17 ou Central) */}
          <div className="flex items-center gap-2 pt-1">
            <input
              type="text"
              value={customCourtInput}
              onChange={(e) => setCustomCourtInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddCustomCourt();
                }
              }}
              placeholder="Autre n° de terrain (ex: 17 ou Central)..."
              className="flex-1 max-w-xs p-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm font-bold text-[#0E223D] placeholder:font-normal focus:bg-white focus:border-[#1C82C9] outline-none"
            />
            <button
              type="button"
              onClick={handleAddCustomCourt}
              disabled={!customCourtInput.trim()}
              className="pro-btn pro-btn-outline pro-btn-sm disabled:opacity-40 cursor-pointer"
            >
              <Plus size={15} />
              <span>Sélectionner</span>
            </button>
          </div>
        </div>

        {/* BOUTON DE VALIDATION PRINCIPAL */}
        <div className="pt-2">
          <button
            type="button"
            disabled={isBusy || selectedCourts.length === 0 || !selectedClub || !selectedTime}
            onClick={handleSubmitBatch}
            className="w-full py-4 px-5 rounded-2xl bg-[#F06D16] hover:bg-[#D95B09] disabled:bg-slate-200 disabled:text-slate-400 text-white font-extrabold text-base shadow-sm transition-all flex items-center justify-center gap-2.5 cursor-pointer disabled:cursor-not-allowed"
          >
            <Plus size={20} strokeWidth={2.5} />
            {selectedCourts.length > 0 && selectedClub ? (
              <span>
                Enregistrer {selectedCourts.length} terrain{selectedCourts.length > 1 ? 's' : ''} —{' '}
                {selectedClub.name} à {formatTimeFr(selectedTime)}
              </span>
            ) : (
              <span>Sélectionnez un ou plusieurs numéros de terrain ci-dessus</span>
            )}
          </button>
        </div>
      </div>

      {/* 3. RÉCAPITULATIF DES TERRAINS RÉSERVÉS & ANNULATIONS DU VENDREDI */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <div className="section-eyebrow">Récapitulatif &amp; annulations</div>
            <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-[#0E223D]">
              Terrains réservés ({bookedCount})
            </h2>
          </div>
          {bookedCount > 0 && (
            <span className="text-xs font-semibold text-[#4E607A]">
              Appuyez sur <strong>×</strong> pour annuler un terrain en trop
            </span>
          )}
        </div>

        {groupedByClub.length === 0 ? (
          <div className="pro-card p-8 text-center text-slate-500 border-dashed">
            <p className="font-bold text-[#0E223D]">Aucun terrain enregistré pour cette session.</p>
            <p className="text-xs mt-1">
              Choisissez un club, une heure et touchez les numéros de terrains ci-dessus.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {groupedByClub.map((clubGroup) => (
              <div key={clubGroup.clubId} className="pro-card overflow-hidden">
                {/* En-tête du club avec bouton Appeler en 1 clic */}
                <div className="p-4 sm:p-5 bg-[#F8FAFC] border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2.5">
                      <span className="font-display text-2xl font-extrabold uppercase text-[#0E223D] leading-none">
                        {clubGroup.clubName}
                      </span>
                      <span className="pro-badge pro-badge-blue tabular-nums">
                        {clubGroup.totalCount} terrain{clubGroup.totalCount > 1 ? 's' : ''}
                      </span>
                    </div>
                    <div className="text-xs font-semibold text-[#4E607A] mt-1 inline-flex items-center gap-1">
                      <MapPin size={12} />
                      <span>{clubGroup.clubCity}</span>
                    </div>
                  </div>

                  {clubGroup.clubPhone ? (
                    <a
                      href={sanitizeTelHref(clubGroup.clubPhone)}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0E8F5B] hover:bg-[#0B7349] text-white font-extrabold text-sm shadow-xs transition-colors tabular-nums"
                    >
                      <Phone size={16} />
                      <span>Appeler · {clubGroup.clubPhone}</span>
                    </a>
                  ) : (
                    <Link
                      href="/admin/clubs"
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-extrabold text-[#1467A3] hover:bg-[#E6F3FC] transition-colors"
                    >
                      <Phone size={14} />
                      <span>Ajouter le n° de téléphone</span>
                    </Link>
                  )}
                </div>

                {/* Liste des créneaux horaires du club */}
                <div className="divide-y divide-slate-100">
                  {clubGroup.sortedSlots.map((slot) => (
                    <div key={slot.time} className="p-4 sm:p-5 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="inline-flex items-center gap-2">
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#0E223D] text-white font-extrabold text-sm tabular-nums">
                            <Clock size={14} />
                            <span>{formatTimeFr(slot.time)}</span>
                          </span>
                          <span className="text-xs font-extrabold text-[#4E607A] uppercase tracking-wider">
                            {slot.items.length} terrain{slot.items.length > 1 ? 's' : ''}
                          </span>
                        </div>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            handleDeleteSlot(
                              clubGroup.clubId,
                              clubGroup.clubName,
                              slot.time,
                              slot.items.length
                            )
                          }
                          className="inline-flex items-center gap-1 text-xs font-bold text-[#DC2626] hover:bg-[#FEECEB] px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer"
                        >
                          <Trash2 size={13} />
                          <span>Supprimer ce créneau</span>
                        </button>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {slot.items.map((item) => (
                          <div
                            key={item.id}
                            className="inline-flex items-center gap-2 pl-3.5 pr-1.5 py-1.5 rounded-xl bg-[#F8FAFC] border border-slate-200 text-[#0E223D] font-extrabold text-sm"
                          >
                            <span className="tabular-nums">Terrain {item.name}</span>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleDeleteSingle(item)}
                              aria-label={`Annuler Terrain ${item.name} à ${formatTimeFr(slot.time)}`}
                              title="Annuler ce terrain"
                              className="w-7 h-7 rounded-lg bg-[#FEECEB] hover:bg-[#DC2626] text-[#DC2626] hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                            >
                              <X size={15} strokeWidth={2.5} />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
