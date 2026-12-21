'use client';

import React, { useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { updateUserAvatar } from '@/app/profileActions';

function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} Mo`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} Ko`;
}

async function optimizeAvatarFile(file: File): Promise<{
  dataUrl: string;
  originalBytes: number;
  optimizedBytes: number;
}> {
  const originalBytes = file.size;
  const TARGET_SIZE = 200; // 200x200 px — net sur Retina pour des avatars 40px-96px

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Impossible de lire cette image."));
    };
    image.src = objectUrl;
  });

  const canvas = document.createElement('canvas');
  canvas.width = TARGET_SIZE;
  canvas.height = TARGET_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error("Canvas non supporté par ce navigateur.");

  // Recadrage carré centré
  const srcWidth = img.naturalWidth || img.width;
  const srcHeight = img.naturalHeight || img.height;
  const cropSide = Math.min(srcWidth, srcHeight);
  const offsetX = Math.round((srcWidth - cropSide) / 2);
  const offsetY = Math.round((srcHeight - cropSide) / 2);

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, offsetX, offsetY, cropSide, cropSide, 0, 0, TARGET_SIZE, TARGET_SIZE);

  // Essaie WebP d'abord (meilleur ratio qualité/poids), sinon fallback JPEG
  let dataUrl = canvas.toDataURL('image/webp', 0.78);
  if (!dataUrl.startsWith('data:image/webp')) {
    dataUrl = canvas.toDataURL('image/jpeg', 0.78);
  }

  // Si encore > 45 Ko en base64, abaisse légèrement la qualité
  if (dataUrl.length > 60000) {
    const webpLow = canvas.toDataURL('image/webp', 0.62);
    dataUrl = webpLow.startsWith('data:image/webp')
      ? webpLow
      : canvas.toDataURL('image/jpeg', 0.65);
  }

  // Taille réelle en octets du binaire encodé
  const base64Part = dataUrl.split(',')[1] || '';
  const optimizedBytes = Math.round((base64Part.length * 3) / 4);

  return { dataUrl, originalBytes, optimizedBytes };
}

export function AvatarCameraBadge({
  targetUserId,
  currentAvatarUrl,
  playerName,
  onUpdated,
  allowRemove = true
}: {
  targetUserId: string;
  currentAvatarUrl?: string | null;
  playerName: string;
  onUpdated?: (newUrl: string | null, infoText?: string) => void;
  allowRemove?: boolean;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<string | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setFeedback("Format d'image non reconnu.");
      return;
    }

    try {
      setFeedback('Optimisation...');
      const { dataUrl, originalBytes, optimizedBytes } = await optimizeAvatarFile(file);
      const info = `${formatBytes(originalBytes)} → ${formatBytes(optimizedBytes)}`;

      startTransition(async () => {
        const res = await updateUserAvatar(targetUserId, dataUrl);
        if (res.error) {
          setFeedback(res.error);
          return;
        }
        setFeedback(`✅ ${info}`);
        onUpdated?.(dataUrl, info);
        router.refresh();
        setTimeout(() => setFeedback(null), 3500);
      });
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Erreur lors de l'optimisation.");
      setTimeout(() => setFeedback(null), 3500);
    }
  };

  const handleRemove = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!confirm(`Supprimer la photo de ${playerName} ?`)) return;
    startTransition(async () => {
      const res = await updateUserAvatar(targetUserId, null);
      if (res.error) {
        setFeedback(res.error);
        return;
      }
      setFeedback(null);
      onUpdated?.(null);
      router.refresh();
    });
  };

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
      />
      <button
        type="button"
        disabled={isPending}
        onClick={e => {
          e.preventDefault();
          e.stopPropagation();
          inputRef.current?.click();
        }}
        title={currentAvatarUrl ? `Modifier la photo de ${playerName}` : `Ajouter la photo de ${playerName}`}
        className="absolute -bottom-0.5 -right-0.5 w-[24px] h-[24px] rounded-full bg-[#0E223D] hover:bg-[#1467A3] text-white border-2 border-white shadow-sm flex items-center justify-center transition-transform hover:scale-110 disabled:opacity-50 cursor-pointer z-10"
      >
        {isPending ? (
          <span className="text-[10px] font-bold">…</span>
        ) : (
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
            <circle cx="12" cy="13" r="3" />
          </svg>
        )}
      </button>
      {allowRemove && currentAvatarUrl && (
        <button
          type="button"
          disabled={isPending}
          onClick={handleRemove}
          title={`Supprimer la photo de ${playerName}`}
          className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-red-500 hover:bg-red-600 text-white border border-white shadow-sm flex items-center justify-center text-[10px] font-black transition-transform hover:scale-110 disabled:opacity-50 cursor-pointer z-10"
        >
          ✕
        </button>
      )}
      {feedback && (
        <div className="absolute left-0 -bottom-7 whitespace-nowrap bg-slate-900 text-white text-[10px] font-bold px-2 py-0.5 rounded-md shadow-md z-20 pointer-events-none">
          {feedback}
        </div>
      )}
    </>
  );
}

export function ProfileAvatarUploader({
  userId,
  initialAvatarUrl,
  name,
  nickname
}: {
  userId: string;
  initialAvatarUrl?: string | null;
  name: string;
  nickname?: string | null;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(initialAvatarUrl || null);
  const [statusMsg, setStatusMsg] = useState<{ text: string; type: 'ok' | 'err' } | null>(null);
  const [isPending, startTransition] = useTransition();

  const displayName = nickname || name;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setStatusMsg({ text: "Veuillez sélectionner une image valide.", type: 'err' });
      return;
    }

    try {
      setStatusMsg(null);
      const { dataUrl, originalBytes, optimizedBytes } = await optimizeAvatarFile(file);
      setAvatarUrl(dataUrl);

      startTransition(async () => {
        const res = await updateUserAvatar(userId, dataUrl);
        if (res.error) {
          setStatusMsg({ text: res.error, type: 'err' });
          setAvatarUrl(initialAvatarUrl || null);
          return;
        }
        setStatusMsg({
          text: `Photo optimisée et enregistrée (${formatBytes(originalBytes)} → ${formatBytes(optimizedBytes)})`,
          type: 'ok'
        });
        router.refresh();
      });
    } catch (err) {
      setStatusMsg({
        text: err instanceof Error ? err.message : "Erreur lors de l'optimisation.",
        type: 'err'
      });
    }
  };

  const handleDelete = () => {
    setStatusMsg(null);
    startTransition(async () => {
      const res = await updateUserAvatar(userId, null);
      if (res.error) {
        setStatusMsg({ text: res.error, type: 'err' });
        return;
      }
      setAvatarUrl(null);
      setStatusMsg({ text: 'Photo supprimée.', type: 'ok' });
      router.refresh();
    });
  };

  return (
    <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex flex-col gap-3">
      <div className="flex items-center gap-4">
        <div className="w-16 h-16 rounded-full overflow-hidden shrink-0 border-2 border-white shadow-md bg-emerald-100 text-emerald-800 flex items-center justify-center font-black text-2xl">
          {avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatarUrl} alt={displayName} className="w-full h-full object-cover" />
          ) : (
            displayName.charAt(0).toUpperCase()
          )}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-black uppercase tracking-wider text-gray-500">Photo de profil</p>
          <p className="text-[11px] text-gray-500 mt-0.5">
            Recadrée et compressée automatiquement (200×200 px, ~10 Ko)
          </p>
          <div className="flex flex-wrap gap-2 mt-2">
            <input
              ref={inputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              disabled={isPending}
              onClick={() => inputRef.current?.click()}
              className="bg-club-green hover:bg-emerald-700 text-white text-xs font-bold px-3 py-1.5 rounded-lg shadow-sm transition-colors disabled:opacity-50 cursor-pointer"
            >
              {isPending ? 'Envoi...' : avatarUrl ? '📷 Changer' : '📷 Ajouter une photo'}
            </button>
            {avatarUrl && (
              <button
                type="button"
                disabled={isPending}
                onClick={handleDelete}
                className="bg-white hover:bg-red-50 text-red-600 border border-red-200 text-xs font-bold px-3 py-1.5 rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
              >
                🗑️ Supprimer
              </button>
            )}
          </div>
        </div>
      </div>
      {statusMsg && (
        <div
          className={`text-xs font-bold px-3 py-2 rounded-xl ${
            statusMsg.type === 'ok'
              ? 'bg-green-50 text-green-700 border border-green-200'
              : 'bg-red-50 text-red-600 border border-red-200'
          }`}
        >
          {statusMsg.type === 'ok' ? '✅ ' : '❌ '}
          {statusMsg.text}
        </div>
      )}
    </div>
  );
}
