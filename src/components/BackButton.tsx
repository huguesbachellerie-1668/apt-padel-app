'use client'

import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';

export default function BackButton({ fallback = '/' }: { fallback?: string }) {
  const router = useRouter();

  const handleBack = (e: React.MouseEvent) => {
    e.preventDefault();
    if (window.history.length > 2) {
      router.back();
    } else {
      router.push(fallback);
    }
  };

  return (
    <button
      type="button"
      onClick={handleBack}
      className="pro-btn pro-btn-outline pro-btn-sm mb-3"
    >
      <ArrowLeft size={14} strokeWidth={2.4} />
      <span>Retour</span>
    </button>
  );
}
