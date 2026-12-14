'use client';

import React, { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';

export type LoadingMode = 'sending' | 'receiving';

export interface ManualLoadingOptions {
  title: string;
  subtitle?: string;
  mode?: LoadingMode;
}

interface ManualEntry {
  id: number;
  title: string;
  subtitle?: string;
  mode: LoadingMode;
}

interface ToastState {
  id: number;
  message: string;
  type: 'success' | 'error';
}

const EVENT_START_MANUAL = 'apt-global-loader:start';
const EVENT_STOP_MANUAL = 'apt-global-loader:stop';
const EVENT_TOAST = 'apt-global-loader:toast';

let manualIdCounter = 1;

/**
 * Déclenche manuellement le visuel de chargement centré (avec titre/sous-titre personnalisés).
 * Retourne une fonction stop() à appeler dans finally {}.
 */
export function startManualLoading(options: ManualLoadingOptions): () => void {
  const id = manualIdCounter++;
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(EVENT_START_MANUAL, {
        detail: {
          id,
          title: options.title,
          subtitle: options.subtitle,
          mode: options.mode || 'sending',
        } satisfies ManualEntry,
      })
    );
  }
  let stopped = false;
  return () => {
    if (stopped) return;
    stopped = true;
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(EVENT_STOP_MANUAL, { detail: { id } }));
    }
  };
}

/**
 * Affiche un message de confirmation ou d'erreur bien visible en haut de l'écran.
 */
export function showGlobalFeedback(
  message: string,
  type: 'success' | 'error' = 'success',
  durationMs?: number
) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(EVENT_TOAST, {
        detail: {
          message,
          type,
          durationMs: durationMs ?? (type === 'error' ? 5500 : 3200),
        },
      })
    );
  }
}

function extractHeader(headers: HeadersInit | undefined, name: string): string | null {
  if (!headers) return null;
  const target = name.toLowerCase();
  if (headers instanceof Headers) {
    return headers.get(name);
  }
  if (Array.isArray(headers)) {
    for (const [k, v] of headers) {
      if (k.toLowerCase() === target) return v;
    }
    return null;
  }
  for (const key of Object.keys(headers)) {
    if (key.toLowerCase() === target) {
      return (headers as Record<string, string>)[key] ?? null;
    }
  }
  return null;
}

function classifyFetchRequest(
  input: RequestInfo | URL,
  init?: RequestInit
): 'ignore' | 'sending' | 'receiving' {
  try {
    let rawUrl = '';
    let method = (init?.method || '').toUpperCase();
    let reqHeaders: HeadersInit | undefined = init?.headers;

    if (typeof input === 'string') {
      rawUrl = input;
    } else if (input instanceof URL) {
      rawUrl = input.href;
    } else if (input instanceof Request) {
      rawUrl = input.url;
      if (!method) method = (input.method || 'GET').toUpperCase();
      if (!reqHeaders) reqHeaders = input.headers;
    }

    if (!method) method = 'GET';
    if (!rawUrl || rawUrl.startsWith('data:') || rawUrl.startsWith('blob:')) {
      return 'ignore';
    }

    const parsedUrl = new URL(rawUrl, window.location.href);
    if (parsedUrl.origin !== window.location.origin) {
      return 'ignore';
    }

    // Ignorer strictement les prefetches silencieux de Next.js
    const isPrefetch =
      extractHeader(reqHeaders, 'next-router-prefetch') !== null ||
      extractHeader(reqHeaders, 'next-router-segment-prefetch') !== null ||
      extractHeader(reqHeaders, 'purpose') === 'prefetch' ||
      extractHeader(reqHeaders, 'sec-purpose') === 'prefetch';

    if (isPrefetch) {
      return 'ignore';
    }

    // Tout POST/PUT/PATCH/DELETE vers notre serveur (inclut toutes les Server Actions Next.js)
    if (method === 'POST' || method === 'PUT' || method === 'PATCH' || method === 'DELETE') {
      return 'sending';
    }

    // Toute navigation / rafraîchissement RSC (App Router) ou appel API interne GET
    const isRsc = extractHeader(reqHeaders, 'rsc') !== null;
    const isApi = parsedUrl.pathname.startsWith('/api/');
    if (isRsc || isApi) {
      return 'receiving';
    }

    return 'ignore';
  } catch {
    return 'ignore';
  }
}

export default function GlobalLoadingOverlay() {
  const pathname = usePathname();
  const [manualEntries, setManualEntries] = useState<ManualEntry[]>([]);
  const [autoMode, setAutoMode] = useState<LoadingMode | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const sendingCountRef = useRef(0);
  const receivingCountRef = useRef(0);
  const showTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastIdRef = useRef(1);

  // Remet à zéro un éventuel timer de réception quand la route change
  useEffect(() => {
    if (receivingCountRef.current === 0 && sendingCountRef.current === 0) {
      setAutoMode(null);
    }
  }, [pathname]);

  // Synchronise le compteur réseau avec l'affichage de l'overlay
  const syncAutoOverlay = () => {
    if (showTimerRef.current) {
      clearTimeout(showTimerRef.current);
      showTimerRef.current = null;
    }

    if (sendingCountRef.current > 0) {
      // Pour un envoi de données : affichage quasi immédiat (60 ms) pour éviter tout doute
      showTimerRef.current = setTimeout(() => {
        if (sendingCountRef.current > 0) {
          setAutoMode('sending');
        }
      }, 60);
      return;
    }

    if (receivingCountRef.current > 0) {
      // Pour une réception / changement de page : léger délai anti-flash (150 ms)
      showTimerRef.current = setTimeout(() => {
        if (sendingCountRef.current > 0) {
          setAutoMode('sending');
        } else if (receivingCountRef.current > 0) {
          setAutoMode('receiving');
        }
      }, 150);
      return;
    }

    setAutoMode(null);
  };

  // Écoute des événements manuels et des toasts
  useEffect(() => {
    const onStartManual = (ev: Event) => {
      const detail = (ev as CustomEvent<ManualEntry>).detail;
      if (!detail) return;
      setManualEntries(prev => [...prev, detail]);
    };

    const onStopManual = (ev: Event) => {
      const detail = (ev as CustomEvent<{ id: number }>).detail;
      if (!detail) return;
      setManualEntries(prev => prev.filter(item => item.id !== detail.id));
    };

    const onToast = (ev: Event) => {
      const detail = (ev as CustomEvent<{ message: string; type: 'success' | 'error'; durationMs: number }>).detail;
      if (!detail) return;
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      const id = toastIdRef.current++;
      setToast({ id, message: detail.message, type: detail.type });
      toastTimerRef.current = setTimeout(() => {
        setToast(curr => (curr?.id === id ? null : curr));
      }, detail.durationMs);
    };

    window.addEventListener(EVENT_START_MANUAL, onStartManual);
    window.addEventListener(EVENT_STOP_MANUAL, onStopManual);
    window.addEventListener(EVENT_TOAST, onToast);

    return () => {
      window.removeEventListener(EVENT_START_MANUAL, onStartManual);
      window.removeEventListener(EVENT_STOP_MANUAL, onStopManual);
      window.removeEventListener(EVENT_TOAST, onToast);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Interception globale de window.fetch pour détecter envois (Server Actions) & réceptions (RSC)
  useEffect(() => {
    const originalFetch = window.fetch.bind(window);

    const wrappedFetch: typeof window.fetch = async (input, init) => {
      const kind = classifyFetchRequest(input, init);
      if (kind === 'ignore') {
        return originalFetch(input, init);
      }

      if (kind === 'sending') {
        sendingCountRef.current += 1;
      } else {
        receivingCountRef.current += 1;
      }
      syncAutoOverlay();

      try {
        const response = await originalFetch(input, init);
        if (kind === 'sending' && response.status >= 500) {
          showGlobalFeedback(
            'Le serveur a rencontré une erreur. Vérifiez que vos données sont bien enregistrées.',
            'error'
          );
        }
        return response;
      } catch (err) {
        // Ignorer les annulations volontaires de navigation (AbortError)
        const isAbort =
          err instanceof DOMException && err.name === 'AbortError';
        if (!isAbort && kind === 'sending') {
          showGlobalFeedback(
            'Connexion au serveur perdue. Vérifiez votre réseau et réessayez.',
            'error'
          );
        }
        throw err;
      } finally {
        if (kind === 'sending') {
          sendingCountRef.current = Math.max(0, sendingCountRef.current - 1);
        } else {
          receivingCountRef.current = Math.max(0, receivingCountRef.current - 1);
        }
        syncAutoOverlay();
      }
    };

    window.fetch = wrappedFetch;

    return () => {
      window.fetch = originalFetch;
      if (showTimerRef.current) {
        clearTimeout(showTimerRef.current);
        showTimerRef.current = null;
      }
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Empêche autant que possible de fermer l'onglet pendant un envoi serveur actif
  const activeManual = manualEntries.length > 0 ? manualEntries[manualEntries.length - 1] : null;
  const activeMode: LoadingMode | null = activeManual ? activeManual.mode : autoMode;
  const isSending = activeMode === 'sending';

  useEffect(() => {
    if (!isSending) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isSending]);

  const title = activeManual
    ? activeManual.title
    : activeMode === 'sending'
      ? 'Envoi au serveur...'
      : 'Chargement...';

  const subtitle = activeManual
    ? activeManual.subtitle ||
      (activeManual.mode === 'sending'
        ? "Merci de patienter, ne fermez pas l'application."
        : 'Récupération des données en cours...')
    : activeMode === 'sending'
      ? "Merci de patienter, ne fermez pas l'application."
      : 'Récupération des données en cours...';

  return (
    <>
      {/* Overlay de chargement centré */}
      {activeMode && (
        <div
          data-html2canvas-ignore
          role="status"
          aria-live="assertive"
          aria-busy="true"
          className="fixed inset-0 z-[100] bg-slate-900/45 backdrop-blur-[2px] flex items-center justify-center p-6 animate-fade-in"
        >
          <div className="bg-white/95 border border-slate-200 shadow-2xl rounded-3xl px-7 py-6 max-w-xs w-full flex flex-col items-center text-center gap-3.5">
            {/* Anneau animé + Logo APT au centre */}
            <div className="relative w-16 h-16 flex items-center justify-center">
              <div className="absolute inset-0 rounded-full border-4 border-emerald-100" />
              <div
                className={`absolute inset-0 rounded-full border-4 border-transparent animate-spin ${
                  isSending
                    ? 'border-t-club-green border-r-emerald-500'
                    : 'border-t-club-green border-l-emerald-400'
                }`}
              />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/logo.png"
                alt="APT"
                className="w-9 h-9 object-contain rounded-full"
              />
              {/* Pastille directionnelle (envoi vs réception) */}
              <span
                className={`absolute -bottom-1 -right-1 w-6 h-6 rounded-full border-2 border-white shadow-sm flex items-center justify-center text-white text-[11px] font-black ${
                  isSending ? 'bg-orange-500' : 'bg-club-green'
                }`}
                aria-hidden="true"
              >
                {isSending ? '↑' : '↓'}
              </span>
            </div>

            <div className="space-y-1">
              <p className="text-base font-black text-slate-800 tracking-tight">
                {title}
              </p>
              <p className="text-xs font-medium text-slate-500 leading-relaxed">
                {subtitle}
              </p>
            </div>

            {/* Barre de progression indéterminée */}
            <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden mt-0.5">
              <div
                className={`h-full w-1/2 rounded-full animate-loading-bar ${
                  isSending ? 'bg-orange-500' : 'bg-club-green'
                }`}
              />
            </div>
          </div>
        </div>
      )}

      {/* Toast de confirmation / alerte réseau */}
      {toast && (
        <div
          data-html2canvas-ignore
          role="alert"
          className="fixed top-20 left-1/2 -translate-x-1/2 z-[110] w-[calc(100%-2rem)] max-w-md pointer-events-auto"
        >
          <div
            className={`flex items-center justify-between gap-3 px-4 py-3 rounded-2xl shadow-xl border text-sm font-bold ${
              toast.type === 'success'
                ? 'bg-emerald-600 text-white border-emerald-500'
                : 'bg-red-600 text-white border-red-500'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <span className="text-lg shrink-0">
                {toast.type === 'success' ? '✅' : '⚠️'}
              </span>
              <span className="leading-snug">{toast.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Fermer la notification"
              className="w-7 h-7 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center shrink-0 text-xs font-black cursor-pointer"
            >
              ✕
            </button>
          </div>
        </div>
      )}
    </>
  );
}
