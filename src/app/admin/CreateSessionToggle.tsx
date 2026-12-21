"use client";

import { useState } from "react";
import SubmitButton from "@/components/SubmitButton";
import { Calendar, Clock, Plus, X, Trophy } from "lucide-react";

export default function CreateSessionToggle({
  seasonId,
  createSessionAction
}: {
  seasonId: string;
  createSessionAction: (formData: FormData) => Promise<void>;
}) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="mb-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="font-display text-2xl sm:text-3xl font-extrabold uppercase tracking-wide text-[#0E223D] flex items-center gap-2.5">
          <Calendar size={22} className="text-[#1467A3]" />
          <span>Gestion des Sessions</span>
        </h2>
        <button
          type="button"
          onClick={() => setIsOpen(prev => !prev)}
          className={`inline-flex items-center gap-2 font-extrabold px-5 py-2.5 rounded-xl text-sm shadow-sm transition-all cursor-pointer ${
            isOpen
              ? "bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200"
              : "bg-[#D95B09] hover:bg-[#B84A05] text-white"
          }`}
        >
          {isOpen ? (
            <>
              <X size={16} />
              <span>Fermer</span>
            </>
          ) : (
            <>
              <Plus size={16} />
              <span>Créer nouvelle session</span>
            </>
          )}
        </button>
      </div>

      {isOpen && (
        <form
          action={async (formData: FormData) => {
            await createSessionAction(formData);
            setIsOpen(false);
          }}
          className="mt-5 flex flex-wrap gap-4 bg-[#F8FAFC] p-5 rounded-2xl border border-slate-200 items-end animate-fade-in"
        >
          <input type="hidden" name="seasonId" value={seasonId} />
          <div className="flex-1 flex flex-col sm:flex-row gap-3.5 min-w-[250px] bg-white p-3.5 rounded-2xl border border-slate-200">
            <div className="flex-1">
              <label className="text-[11px] font-extrabold text-[#0E223D] uppercase tracking-wider flex items-center gap-1.5 mb-1.5">
                <Calendar size={13} className="text-[#1467A3]" />
                <span>Date</span>
              </label>
              <input
                name="date_part"
                type="date"
                className="border border-slate-200 bg-[#F8FAFC] p-2.5 rounded-xl w-full text-[#0E223D] font-bold text-sm focus:bg-white focus:border-[#1C82C9] focus:outline-none transition-colors"
                required
              />
            </div>
            <div className="flex-1">
              <label className="text-[11px] font-extrabold text-[#0E223D] uppercase tracking-wider flex items-center gap-1.5 mb-1.5">
                <Clock size={13} className="text-[#D95B09]" />
                <span>Heure</span>
              </label>
              <input
                name="time_part"
                type="time"
                defaultValue="18:30"
                className="border border-slate-200 bg-[#F8FAFC] p-2.5 rounded-xl w-full text-[#0E223D] font-bold text-sm focus:bg-white focus:border-[#1C82C9] focus:outline-none transition-colors"
                required
              />
            </div>
          </div>

          <div className="w-[120px]">
            <label className="block text-[11px] font-extrabold text-slate-500 uppercase tracking-wider mb-1.5">Terrains</label>
            <input
              name="courts"
              type="number"
              min="1"
              max="20"
              defaultValue="1"
              className="border border-slate-200 p-3 rounded-xl w-full text-[#0E223D] font-extrabold text-center bg-white focus:border-[#1C82C9] focus:outline-none tabular-nums"
              required
            />
          </div>

          <label className="flex items-center gap-2.5 bg-[#E6F3FC] hover:bg-[#C3E1F7]/60 transition-colors border border-[#C3E1F7] px-4 py-3 rounded-xl cursor-pointer select-none">
            <input
              type="checkbox"
              name="isTournament"
              value="true"
              className="w-4 h-4 accent-[#1467A3] rounded"
            />
            <div className="flex flex-col">
              <span className="text-xs font-extrabold text-[#0E223D] uppercase tracking-wider flex items-center gap-1">
                <Trophy size={12} className="text-[#1467A3]" />
                <span>Mode Tournoi</span>
              </span>
              <span className="text-[10px] font-semibold text-[#1467A3]">
                Paires fixes (poules 2 par 2)
              </span>
            </div>
          </label>

          <SubmitButton
            pendingText="Création..."
            className="bg-[#0E223D] hover:bg-[#16335A] text-white px-6 py-3 rounded-xl font-extrabold text-sm shadow-md transition-colors whitespace-nowrap inline-flex items-center gap-2 cursor-pointer"
          >
            <Plus size={16} />
            <span>Créer la session</span>
          </SubmitButton>
        </form>
      )}
    </div>
  );
}
