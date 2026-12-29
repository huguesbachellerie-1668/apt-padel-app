import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, Barlow_Condensed } from "next/font/google";
import "./globals.css";
import { getSessionUser } from "@/lib/auth";
import Link from 'next/link';
import { cookies } from 'next/headers';
import prisma from "@/lib/prisma";
import SubmitButton from '@/components/SubmitButton';
import NavButton from '@/components/NavButton';
import NextTopLoader from 'nextjs-toploader';
import GlobalLoadingOverlay from '@/components/GlobalLoadingOverlay';
import ProfileSettingsModal from '@/components/ProfileSettingsModal';
import InstallAppBanner from '@/components/InstallAppBanner';
import { Home, Trophy, CalendarDays, Users, ScrollText, Settings, LogOut, Handshake } from 'lucide-react';
import Image from 'next/image';

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-jakarta",
});

const barlow = Barlow_Condensed({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-barlow",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0E223D",
  viewportFit: "cover",
};

export const metadata: Metadata = {
  title: "Atlantic Padel Team",
  description: "Application de gestion Padel pour l'APT Bordeaux",
  applicationName: "APT Padel",
  appleWebApp: {
    capable: true,
    title: "APT Padel",
    statusBarStyle: "default",
  },
  formatDetection: {
    telephone: false,
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [user, sponsors, latestNews, activeSeason] = await Promise.all([
    getSessionUser(),
    prisma.sponsor.findMany({ where: { isActive: true }, orderBy: { name: 'asc' } }),
    prisma.news.findFirst({ where: { isActive: true }, orderBy: { date: 'desc' }, select: { date: true } }),
    prisma.season.findFirst({ where: { isActive: true }, select: { name: true } }),
  ]);

  let hasUnreadNews = false;
  if (user && latestNews) {
    if (!user.lastNewsSeenAt || new Date(user.lastNewsSeenAt) < new Date(latestNews.date)) {
      hasUnreadNews = true;
    }
  }

  const isAdmin = user ? ['PRESIDENT', 'ORGA', 'TRESORIER'].includes(user.role) : false;

  async function logout() {
    'use server';
    const cookieStore = await cookies();
    cookieStore.delete('apt_user_id');
  }

  return (
    <html lang="fr" className={`${jakarta.variable} ${barlow.variable}`}>
      <body suppressHydrationWarning className="font-sans bg-[#F3F6FA] text-[#0F1D32] min-h-screen pb-[calc(5.25rem+env(safe-area-inset-bottom))] md:pb-12">
        <NextTopLoader color="#F06D16" showSpinner={false} height={3} />
        <GlobalLoadingOverlay />

        {user && (
          <header className="bg-white/90 backdrop-blur-md shadow-[0_1px_2px_rgba(14,34,61,0.04)] border-b border-slate-200 sticky top-0 z-40 pt-[env(safe-area-inset-top)]">
            <div className="max-w-5xl mx-auto px-4 sm:px-6">
              <div className="flex justify-between items-center h-16 gap-3">
                {/* Identité APT Bordeaux */}
                <Link href="/" className="flex items-center gap-3 group min-w-0" title="Retour à l'accueil">
                  <div className="w-11 h-11 bg-gradient-to-br from-white to-slate-100 border border-slate-200 rounded-xl flex items-center justify-center overflow-hidden p-1 relative shadow-xs group-hover:scale-105 transition-transform shrink-0">
                    <Image src="/logo.png" alt="Logo APT Bordeaux" fill sizes="44px" className="object-contain p-0.5" priority />
                  </div>
                  <div className="flex flex-col leading-none min-w-0">
                    <span className="font-display font-extrabold tracking-wider text-xl sm:text-[22px] uppercase text-[#0E223D] group-hover:text-[#1467A3] transition-colors truncate">
                      Atlantic Padel Team
                    </span>
                    <span className="text-[10px] font-bold tracking-[0.14em] uppercase text-[#1467A3] mt-0.5 truncate">
                      Bordeaux{activeSeason ? ` · ${activeSeason.name}` : ''}
                    </span>
                  </div>
                </Link>

                {/* Nav Desktop intégrée en pilule */}
                <nav className="hidden lg:flex items-center gap-1 bg-slate-50 border border-slate-200 p-1 rounded-2xl">
                  <NavButton href="/" icon={<Home size={16} />} label="Accueil" />
                  <NavButton href="/ranking" icon={<Trophy size={16} />} label="Classement" />
                  <NavButton href="/history" icon={<CalendarDays size={16} />} label="Historique" />
                  <NavButton href="/directory" icon={<Users size={16} />} label="Annuaire" />
                  <NavButton href="/rules" icon={<ScrollText size={16} />} label="APT" hasNotification={hasUnreadNews} />
                  {isAdmin && (
                    <NavButton href="/admin" icon={<Settings size={16} />} label="Admin" isAdminTab={true} />
                  )}
                </nav>

                {/* Profil + Déconnexion */}
                <div className="flex items-center gap-2 shrink-0">
                  <ProfileSettingsModal user={user} />
                  <form action={logout}>
                    <SubmitButton
                      pendingText="..."
                      title="Se déconnecter"
                      aria-label="Se déconnecter"
                      className="h-9 px-2.5 sm:px-3 bg-white hover:bg-slate-50 border border-slate-200 hover:border-slate-300 text-slate-600 hover:text-[#0E223D] rounded-xl transition-all text-xs font-bold shadow-2xs cursor-pointer"
                    >
                      <LogOut size={15} />
                      <span className="hidden xl:inline">Déconnexion</span>
                    </SubmitButton>
                  </form>
                </div>
              </div>
            </div>

            {/* Nav Tablet intermédiaire (sm à lg) */}
            <nav className="hidden sm:flex lg:hidden justify-center items-center max-w-3xl mx-auto pb-2.5 px-3 gap-1">
              <div className="flex items-center gap-1 bg-slate-50 border border-slate-200 p-1 rounded-2xl">
                <NavButton href="/" icon={<Home size={16} />} label="Accueil" />
                <NavButton href="/ranking" icon={<Trophy size={16} />} label="Classement" />
                <NavButton href="/history" icon={<CalendarDays size={16} />} label="Historique" />
                <NavButton href="/directory" icon={<Users size={16} />} label="Annuaire" />
                <NavButton href="/rules" icon={<ScrollText size={16} />} label="APT" hasNotification={hasUnreadNews} />
                {isAdmin && (
                  <NavButton href="/admin" icon={<Settings size={16} />} label="Admin" isAdminTab={true} />
                )}
              </div>
            </nav>
          </header>
        )}

        {/* Nav Mobile Bottom Bar (Safe Area iOS protégée) */}
        {user && (
          <nav className="sm:hidden fixed bottom-0 left-0 w-full bg-white/95 backdrop-blur-md border-t border-slate-200 shadow-[0_-8px_28px_rgba(14,34,61,0.07)] z-50 pb-[env(safe-area-inset-bottom)]">
            <div className={`grid ${isAdmin ? 'grid-cols-6' : 'grid-cols-5'} items-center h-16 px-1`}>
              <NavButton href="/" icon={<Home size={20} />} label="Accueil" isMobile={true} />
              <NavButton href="/ranking" icon={<Trophy size={20} />} label="Classement" isMobile={true} />
              <NavButton href="/history" icon={<CalendarDays size={20} />} label="Historique" isMobile={true} />
              <NavButton href="/directory" icon={<Users size={20} />} label="Annuaire" isMobile={true} />
              <NavButton href="/rules" icon={<ScrollText size={20} />} label="APT" hasNotification={hasUnreadNews} isMobile={true} />
              {isAdmin && (
                <NavButton href="/admin" icon={<Settings size={20} />} label="Admin" isMobile={true} isAdminTab={true} />
              )}
            </div>
          </nav>
        )}

        <main className="max-w-5xl mx-auto mt-5 sm:mt-6 px-3.5 sm:px-6">
          {user && <InstallAppBanner />}
          {children}

          {/* Footer Sponsors sur toutes les pages */}
          {user && sponsors.length > 0 && (
            <footer className="mt-14 pt-6 pb-8 border-t border-slate-200/80">
              <div className="flex items-center justify-center gap-3 mb-5">
                <div className="h-px w-12 bg-slate-200" />
                <h2 className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-slate-400">
                  Nos Fiers Partenaires
                </h2>
                <div className="h-px w-12 bg-slate-200" />
              </div>

              <div className="flex flex-wrap justify-center gap-3 sm:gap-4">
                {sponsors.map(sp => {
                  const content = (
                    <div className="bg-white border border-slate-200 hover:border-[#C3E1F7] rounded-2xl px-4 py-2.5 shadow-2xs hover:shadow-sm transition-all flex flex-col items-center justify-center gap-1.5 min-w-[110px]">
                      {sp.logoUrl ? (
                        <div className="relative h-7 w-28">
                          <Image src={sp.logoUrl} alt={sp.name} fill sizes="112px" className="object-contain" />
                        </div>
                      ) : (
                        <Handshake size={18} className="text-[#1467A3]/60" />
                      )}
                      <span className="font-extrabold text-[#4E607A] group-hover:text-[#0E223D] text-[10px] uppercase tracking-wider">
                        {sp.name}
                      </span>
                    </div>
                  );

                  return sp.website ? (
                    <a key={sp.id} href={sp.website} target="_blank" rel="noopener noreferrer" className="group">
                      {content}
                    </a>
                  ) : (
                    <div key={sp.id}>{content}</div>
                  );
                })}
              </div>
            </footer>
          )}
        </main>
      </body>
    </html>
  );
}
