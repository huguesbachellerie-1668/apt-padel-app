'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { unregisterFromSession } from '@/app/actions';
import { startManualLoading, showGlobalFeedback } from '@/components/GlobalLoadingOverlay';

type Props = {
  sessionId: string;
  sessionDate: string;
  userName: string;
  className?: string;
  isLocked?: boolean;
  children: React.ReactNode;
};

export default function UnregisterButtonWithWhatsApp({ sessionId, sessionDate, userName, className, isLocked, children }: Props) {
  const router = useRouter();
  const [isPending, setIsPending] = useState(false);

  const handleUnregister = async () => {
    if (isPending) return;

    if (isLocked) {
      // Direct WhatsApp redirect without unregistering
      const text = encodeURIComponent(`Salut, je souhaite me désinscrire exceptionnellement pour la session du dimanche ${sessionDate}.`);
      window.open(`https://wa.me/?text=${text}`, '_blank');
      return;
    }

    if (!confirm("Êtes-vous sûr de vouloir vous désinscrire ? Un message WhatsApp sera préparé pour informer le club.")) {
      return;
    }

    setIsPending(true);
    const stopLoader = startManualLoading({
      title: 'Désinscription en cours...',
      subtitle: "Ne fermez pas l'application, transmission au serveur...",
      mode: 'sending',
    });

    try {
      // 1. Enregistrement D'ABORD côté serveur
      await unregisterFromSession(sessionId);
      router.refresh();
      showGlobalFeedback('Désinscription bien enregistrée !', 'success');

      // 2. Préparer et ouvrir WhatsApp une fois le serveur confirmé
      const text = encodeURIComponent(`${userName} se désinscrit de la session du ${sessionDate}`);
      window.open(`https://wa.me/?text=${text}`, '_blank');
    } catch (err) {
      console.error('Failed to unregister', err);
      showGlobalFeedback(
        'Erreur de connexion lors de la désinscription. Vérifiez votre réseau et réessayez.',
        'error'
      );
    } finally {
      stopLoader();
      setIsPending(false);
    }
  };

  return (
    <button type="button" onClick={handleUnregister} disabled={isPending} className={className}>
      {isPending ? "⏳..." : children}
    </button>
  );
}
