'use client'

import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

export default function PasswordInput() {
  const [showPwd, setShowPwd] = useState(false);

  return (
    <div className="relative">
      <input
        type={showPwd ? "text" : "password"}
        id="password"
        name="password"
        placeholder="••••••••"
        className="w-full pr-11 border border-slate-200 rounded-xl focus:border-[#1C82C9] focus:ring-2 focus:ring-[#1C82C9]/15 focus:outline-none px-3.5 py-3 bg-white text-[#0E223D] font-semibold text-sm transition-colors"
        required
      />
      <button
        type="button"
        onClick={() => setShowPwd(!showPwd)}
        className="absolute inset-y-0 right-3 flex items-center text-slate-400 hover:text-[#0E223D] focus:outline-none z-20 cursor-pointer"
        title={showPwd ? "Cacher" : "Afficher"}
        aria-label={showPwd ? "Cacher le mot de passe" : "Afficher le mot de passe"}
      >
        {showPwd ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </div>
  );
}
