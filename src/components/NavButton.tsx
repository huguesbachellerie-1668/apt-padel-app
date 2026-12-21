'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, ReactNode } from 'react';
import { Loader2 } from 'lucide-react';

interface NavButtonProps {
  href: string;
  icon: ReactNode;
  label: string;
  className?: string;
  isMobile?: boolean;
  isAdminTab?: boolean;
  hasNotification?: boolean;
}

export default function NavButton({
  href,
  icon,
  label,
  className = '',
  isMobile = false,
  isAdminTab = false,
  hasNotification = false,
}: NavButtonProps) {
  const [isPendingPath, setIsPendingPath] = useState<string | null>(null);
  const pathname = usePathname();
  const [prevPathname, setPrevPathname] = useState(pathname);

  if (pathname !== prevPathname) {
    setPrevPathname(pathname);
    setIsPendingPath(null);
  }

  const isPending = isPendingPath !== null && isPendingPath !== pathname;
  const isActive = pathname === href || (href !== '/' && pathname.startsWith(href));

  const handleClick = () => {
    if (pathname !== href) {
      setIsPendingPath(href);
    }
  };

  if (isMobile) {
    const mobileTextColor = isActive
      ? isAdminTab
        ? 'text-[#D95B09] font-extrabold'
        : 'text-[#0E223D] font-extrabold'
      : 'text-slate-400 font-semibold hover:text-slate-600';

    const iconPillColor = isActive
      ? isAdminTab
        ? 'bg-[#FFF1E6] text-[#D95B09]'
        : 'bg-[#E6F3FC] text-[#1467A3]'
      : 'bg-transparent';

    return (
      <Link
        href={href}
        onClick={handleClick}
        className={`flex flex-col items-center justify-center w-full h-full gap-0.5 relative transition-all ${mobileTextColor} ${
          isPending ? 'opacity-60 cursor-wait' : ''
        } ${className}`}
      >
        <span className={`w-10 h-7 rounded-full flex items-center justify-center relative transition-colors ${iconPillColor}`}>
          {isPending ? (
            <Loader2 className="animate-spin text-[#1467A3]" size={18} />
          ) : (
            <>
              {icon}
              {hasNotification && (
                <span className="absolute top-0.5 right-1 flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#F06D16] opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-[#F06D16] ring-2 ring-white"></span>
                </span>
              )}
            </>
          )}
        </span>
        <span className="text-[10px] leading-tight truncate max-w-full px-0.5">{label}</span>
      </Link>
    );
  }

  const desktopActive = isAdminTab
    ? 'bg-[#D95B09] text-white shadow-xs font-bold'
    : 'bg-[#0E223D] text-white shadow-xs font-bold';

  const desktopInactive = isAdminTab
    ? 'text-[#D95B09] hover:bg-white hover:text-[#D95B09] font-semibold'
    : 'text-[#4E607A] hover:bg-white hover:text-[#0E223D] font-semibold';

  return (
    <Link
      href={href}
      onClick={handleClick}
      className={`px-3 py-2 rounded-xl transition-all flex items-center gap-1.5 relative text-[13px] whitespace-nowrap ${
        isActive ? desktopActive : desktopInactive
      } ${isPending ? 'opacity-60 cursor-wait' : ''} ${className}`}
    >
      {isPending ? (
        <Loader2 className="animate-spin" size={15} />
      ) : (
        <div className="relative flex items-center justify-center">
          {icon}
          {hasNotification && (
            <span className="absolute -top-1 -right-1 flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#F06D16] opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-[#F06D16] ring-2 ring-white"></span>
            </span>
          )}
        </div>
      )}
      <span>{label}</span>
    </Link>
  );
}
