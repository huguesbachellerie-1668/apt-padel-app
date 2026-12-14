"use client";

import { useState } from "react";
import SubmitButton from "@/components/SubmitButton";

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
        <h2 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
          📅 Gestion des Sessions
        </h2>
        <button
          type="button"
          onClick={() => setIsOpen(prev => !prev)}
          className={`inline-flex items-center gap-2 font-bold px-5 py-2.5 rounded-xl text-sm shadow-sm transition-all cursor-pointer ${
            isOpen
              ? "bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200"
              : "bg-club-green hover:bg-emerald-700 text-white"
          }`}
        >
          {isOpen ? (
            <>
              <span>✕</span>
              <span>Fermer</span>
            </>
          ) : (
            <>
              <span>+</span>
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
          className="mt-5 flex flex-wrap gap-4 bg-slate-50/70 p-6 rounded-2xl border border-slate-200 items-end animate-fade-in"
        >
          <input type="hidden" name="seasonId" value={seasonId} />
          <div className="flex-1 flex flex-col sm:flex-row gap-4 min-w-[250px] bg-white p-3 rounded-2xl border border-slate-200/50 shadow-[inset_0_2px_4px_rgba(0,0,0,0.02)]">
            <div className="flex-1">
              <label className="text-xs font-black text-club-green uppercase tracking-widest block mb-2 px-1">
                📅 Date
              </label>
              <input
                name="date_part"
                type="date"
                className="border-2 border-gray-100 bg-gray-50 p-2.5 rounded-xl w-full text-gray-800 font-bold focus:bg-white focus:border-blue-500 transition-colors"
                required
              />
            </div>
            <div className="flex-1">
              <label className="text-xs font-black text-club-green uppercase tracking-widest block mb-2 px-1">
                🕒 Heure
              </label>
              <input
                name="time_part"
                type="time"
                defaultValue="18:30"
                className="border-2 border-gray-100 bg-gray-50 p-2.5 rounded-xl w-full text-gray-800 font-bold focus:bg-white focus:border-blue-500 transition-colors"
                required
              />
            </div>
          </div>
          <div className="w-[140px]">
            <label className="block text-sm font-bold text-club-green mb-2">Terrains</label>
            <input
              name="courts"
              type="number"
              min="1"
              max="20"
              defaultValue="1"
              className="border-2 border-gray-200 p-3 rounded-xl w-full text-gray-700 bg-white focus:border-blue-500 focus:ring-0"
              required
            />
          </div>
          <label className="flex items-center gap-2.5 bg-blue-50 hover:bg-blue-100/70 transition-colors border-2 border-blue-200 px-4 py-3 rounded-xl cursor-pointer select-none">
            <input
              type="checkbox"
              name="isTournament"
              value="true"
              className="w-5 h-5 text-blue-700 rounded focus:ring-blue-500"
            />
            <div className="flex flex-col">
              <span className="text-xs font-black text-blue-800 uppercase tracking-wider">
                🏆 Mode Tournoi
              </span>
              <span className="text-[10px] font-bold text-blue-600">
                Paires fixes (poules 2 par 2)
              </span>
            </div>
          </label>
          <SubmitButton
            pendingText="Création..."
            className="bg-club-green text-white px-6 py-3 rounded-xl font-bold hover:bg-emerald-700 shadow-md transition-colors whitespace-nowrap"
          >
            + Créer la session
          </SubmitButton>
        </form>
      )}
    </div>
  );
}
