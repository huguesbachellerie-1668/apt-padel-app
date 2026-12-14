import React from 'react';

interface UserAvatarProps {
  avatarUrl?: string | null;
  name: string;
  nickname?: string | null;
  className?: string;
  fallbackClassName?: string;
}

export default function UserAvatar({
  avatarUrl,
  name,
  nickname,
  className = 'w-10 h-10 text-base',
  fallbackClassName = 'bg-slate-100 text-emerald-800 border border-slate-200'
}: UserAvatarProps) {
  const displayName = nickname || name;
  const initial = displayName ? displayName.charAt(0).toUpperCase() : '?';

  if (avatarUrl) {
    return (
      <div className={`rounded-full overflow-hidden shrink-0 shadow-sm bg-slate-100 ${className}`}>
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
      className={`rounded-full flex items-center justify-center font-bold shrink-0 shadow-sm ${fallbackClassName} ${className}`}
      aria-label={displayName}
    >
      {initial}
    </div>
  );
}
