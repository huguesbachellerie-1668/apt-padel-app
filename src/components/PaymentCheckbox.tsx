'use client';

import React, { useState, useEffect, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toggleRegistrationPaid } from '@/app/session/[id]/actions';

export default function PaymentCheckbox({
  sessionId,
  registrationId,
  initialHasPaid,
  playerName,
  isUnregistered = false
}: {
  sessionId: string;
  registrationId: string;
  initialHasPaid: boolean;
  playerName: string;
  isUnregistered?: boolean;
}) {
  const router = useRouter();
  const [checked, setChecked] = useState(initialHasPaid);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    setChecked(initialHasPaid);
  }, [initialHasPaid]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextVal = e.target.checked;
    setChecked(nextVal);
    startTransition(async () => {
      const res = await toggleRegistrationPaid(sessionId, registrationId, nextVal);
      if (!res.ok) {
        setChecked(!nextVal);
        return;
      }
      router.refresh();
    });
  };

  return (
    <label
      data-html2canvas-ignore
      title={checked ? `${playerName} a payé (cliquer pour décocher)` : `Marquer ${playerName} comme payé`}
      className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl border transition-all select-none cursor-pointer ${
        isPending ? 'opacity-60 cursor-wait' : ''
      } ${
        checked
          ? isUnregistered
            ? 'bg-red-100 border-red-300 text-red-800 shadow-sm'
            : 'bg-emerald-50 border-emerald-300 text-emerald-800 shadow-sm'
          : 'bg-white border-gray-200 text-gray-500 hover:border-blue-300 hover:bg-blue-50/40'
      }`}
    >
      <input
        type="checkbox"
        checked={checked}
        onChange={handleChange}
        disabled={isPending}
        aria-label={`Payé pour ${playerName}`}
        className={`w-4 h-4 rounded cursor-pointer ${
          isUnregistered ? 'accent-red-600' : 'accent-emerald-600'
        }`}
      />
      <span className="text-xs font-bold whitespace-nowrap hidden sm:inline">
        {checked ? 'Payé' : 'À payer'}
      </span>
    </label>
  );
}
