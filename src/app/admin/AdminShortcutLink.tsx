'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Loader2 } from 'lucide-react';

export default function AdminShortcutLink({
  href,
  className,
  children,
}: {
  href: string;
  className: string;
  children: React.ReactNode;
}) {
  const [clicked, setClicked] = useState(false);

  return (
    <Link
      href={href}
      onClick={() => setClicked(true)}
      className={`${className} ${clicked ? 'pro-btn-clicked' : ''}`}
      aria-busy={clicked}
    >
      {clicked ? (
        <>
          <Loader2 size={14} className="animate-spin" />
          <span>{children}</span>
        </>
      ) : (
        children
      )}
    </Link>
  );
}
