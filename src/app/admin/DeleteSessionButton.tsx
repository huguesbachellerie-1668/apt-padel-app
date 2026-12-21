'use client';

import SubmitButton from "@/components/SubmitButton";
import { Trash2 } from "lucide-react";

export default function DeleteSessionButton() {
  return (
    <SubmitButton
      pendingText="Suppression..."
      className="w-full inline-flex items-center justify-center gap-2 bg-[#FEECEB] text-[#DC2626] hover:bg-[#DC2626] hover:text-white px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold border border-red-200 hover:border-[#DC2626] transition-all cursor-pointer"
      onClick={(e) => {
        if (!confirm("Êtes-vous sûr de vouloir supprimer définitivement cette session ? Toutes les données associées seront perdues.")) {
          e.preventDefault();
        }
      }}
    >
      <Trash2 size={15} />
      <span>Supprimer</span>
    </SubmitButton>
  );
}
