import React from 'react';

interface UserAvatarProps {
  avatarUrl?: string | null;
  name: string;
  nickname?: string | null;
  className?: string;
  fallbackClassName?: string;
}

const AVATAR_GRADIENTS = [
  'linear-gradient(135deg, #16335A, #1C82C9)', // Navy -> Court Blue
  'linear-gradient(135deg, #D95B09, #E5A410)', // Pala Orange -> Gold
  'linear-gradient(135deg, #B47B05, #F4C430)', // Championship Gold
  'linear-gradient(135deg, #334155, #64748B)', // Slate
];

function getAvatarGradient(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return AVATAR_GRADIENTS[hash % AVATAR_GRADIENTS.length];
}

function getInitials(displayName: string): string {
  const clean = displayName.trim();
  if (!clean) return '?';
  const parts = clean.split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
}

export default function UserAvatar({
  avatarUrl,
  name,
  nickname,
  className = 'w-10 h-10 text-xs',
  fallbackClassName
}: UserAvatarProps) {
  const displayName = nickname || name;
  const initials = getInitials(displayName);

  if (avatarUrl) {
    return (
      <div className={`rounded-full overflow-hidden shrink-0 shadow-xs bg-slate-100 ${className}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={avatarUrl}
          alt={displayName}
          className="w-full h-full object-cover"
          loading="lazy"
        />
      </div>
    );
  }

  return (
    <div
      className={`rounded-full flex items-center justify-center font-extrabold text-white shrink-0 shadow-xs tracking-tight ${fallbackClassName || ''} ${className}`}
      style={fallbackClassName ? undefined : { background: getAvatarGradient(displayName) }}
      aria-label={displayName}
    >
      {initials}
    </div>
  );
}
