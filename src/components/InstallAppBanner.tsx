'use client';

import React, { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export default function InstallAppBanner() {
  const [visible, setVisible] = useState(false);
  const [platform, setPlatform] = useState<'ios' | 'android' | null>(null);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    // Ne pas afficher si déjà en mode PWA plein écran (installé)
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      // @ts-expect-error Safari iOS standalone property
      Boolean(window.navigator.standalone);
    if (isStandalone) return;

    // Ne pas afficher si l'utilisateur l'a déjà fermé
    try {
      if (localStorage.getItem('apt_pwa_banner_dismissed') === 'true') return;
    } catch {
      // ignore storage errors
    }

    const ua = window.navigator.userAgent || '';
    const isIOS = /iPhone|iPad|iPod/i.test(ua);
    const isAndroid = /Android/i.test(ua);

    if (isIOS) {
      setPlatform('ios');
      setVisible(true);
      return;
    }

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setPlatform('android');
      setVisible(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);

    // Sur Android même sans prompt natif (ex. navigateur intégré WhatsApp)
    if (isAndroid) {
      setPlatform('android');
      setVisible(true);
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
    };
  }, []);

  const dismiss = () => {
    setVisible(false);
    try {
      localStorage.setItem('apt_pwa_banner_dismissed', 'true');
    } catch {
      // ignore
    }
  };

  const handleAndroidInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      dismiss();
    }
    setDeferredPrompt(null);
  };

  if (!visible || !platform) return null;

  return (
    <div className="sm:hidden mb-4 bg-gradient-to-r from-[#E6F3FC] to-[#FFF1E6] border border-[#C3E1F7] rounded-2xl p-3.5 shadow-xs flex items-start gap-3">
      <div className="w-8 h-8 rounded-xl bg-[#0E223D] text-white flex items-center justify-center shrink-0 mt-0.5">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><rect x="5" y="2" width="14" height="20" rx="3" /><path d="M12 18h.01" /></svg>
      </div>
      <div className="flex-1 min-w-0 text-xs text-[#0F1D32] leading-snug">
        <p className="font-extrabold text-[#0E223D] mb-0.5">Mode Appli plein écran (sans barre navigateur)</p>
        {platform === 'ios' ? (
          <p className="text-[#4E607A]">
            Ouvrez dans <strong className="text-[#0E223D]">Safari</strong> (boussole en bas à droite), puis appuyez sur{' '}
            <strong className="text-[#0E223D]">Partager ↑</strong> → <strong className="text-[#0E223D]">« Sur l&apos;écran d&apos;accueil »</strong>.
          </p>
        ) : deferredPrompt ? (
          <div className="mt-1.5">
            <button
              type="button"
              onClick={handleAndroidInstall}
              className="bg-[#0E223D] text-white font-bold px-3 py-1.5 rounded-lg text-xs shadow-xs cursor-pointer"
            >
              Installer l&apos;appli APT
            </button>
          </div>
        ) : (
          <p className="text-[#4E607A]">
            Ouvrez dans <strong className="text-[#0E223D]">Chrome</strong>, puis menu <strong className="text-[#0E223D]">⋮</strong> →{' '}
            <strong className="text-[#0E223D]">« Installer l&apos;application »</strong>.
          </p>
        )}
      </div>
      <button
        type="button"
        onClick={dismiss}
        aria-label="Fermer cette astuce"
        className="text-slate-400 hover:text-[#0E223D] font-bold text-sm px-1 leading-none shrink-0 cursor-pointer"
      >
        ✕
      </button>
    </div>
  );
}
