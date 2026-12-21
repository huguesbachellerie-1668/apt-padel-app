import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import prisma from '@/lib/prisma';
import bcrypt from 'bcryptjs';
import SubmitButton from '@/components/SubmitButton';
import PasswordInput from '@/components/PasswordInput';
import { ArrowRight } from 'lucide-react';

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const sp = await searchParams;
  const error = sp.error;

  async function login(formData: FormData) {
    'use server';
    const email = formData.get('email') as string;
    const password = formData.get('password') as string;

    if (!email || !password) {
      redirect('/login?error=missing');
    }

    const user = await prisma.user.findFirst({
      where: { email: { equals: email.toLowerCase() } }
    });

    if (!user || !user.password) {
      redirect('/login?error=invalid');
    }

    const isValid = await bcrypt.compare(password, user.password);
    if (!isValid) {
      redirect('/login?error=invalid');
    }

    const cookieStore = await cookies();
    cookieStore.set('apt_user_id', user.id, { httpOnly: true, secure: process.env.NODE_ENV === 'production', path: '/' });
    redirect('/');
  }

  return (
    <div className="min-h-[82vh] flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-[28px] shadow-[0_18px_40px_-14px_rgba(14,34,61,0.22)] border border-slate-200 overflow-hidden">
        <div className="hero-court-banner text-white px-7 py-8 text-center">
          <div className="relative z-10 w-20 h-20 mx-auto mb-4 bg-white rounded-2xl p-2 shadow-lg flex items-center justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.png" alt="Logo Atlantic Padel Team Bordeaux" className="w-full h-full object-contain" />
          </div>
          <h1 className="relative z-10 font-display text-3xl font-extrabold uppercase tracking-wider leading-none">
            Atlantic Padel Team
          </h1>
          <p className="relative z-10 text-xs font-semibold text-[#93D5FF] mt-2 tracking-wide">
            Bordeaux · Connectez-vous à votre espace joueur
          </p>
        </div>

        <div className="p-7">
          {error === 'invalid' && (
            <div className="bg-red-50 text-red-600 text-sm font-bold p-3 rounded-xl mb-5 text-center border border-red-200">
              Email ou mot de passe incorrect.
            </div>
          )}
          {error === 'missing' && (
            <div className="bg-[#FFF1E6] text-[#D95B09] text-sm font-bold p-3 rounded-xl mb-5 text-center border border-[#FED7BA]">
              Veuillez remplir tous les champs.
            </div>
          )}

          <form action={login} className="space-y-4">
            <div>
              <label htmlFor="email" className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-1.5">
                Courriel (Email)
              </label>
              <input
                type="text"
                id="email"
                name="email"
                placeholder="votre.email@apt.fr"
                className="w-full border border-slate-200 rounded-xl focus:border-[#1C82C9] focus:ring-2 focus:ring-[#1C82C9]/15 focus:outline-none px-3.5 py-3 bg-white text-[#0E223D] font-semibold text-sm transition-colors"
                required
              />
            </div>
            <div>
              <div className="flex justify-between items-center mb-1.5">
                <label htmlFor="password" className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                  Mot de passe
                </label>
                <span className="text-[11px] text-slate-400 italic">Oubli ? Demandez au bureau.</span>
              </div>
              <PasswordInput />
            </div>

            <SubmitButton
              className="w-full flex justify-center items-center py-3.5 px-4 rounded-xl shadow-[0_6px_18px_-4px_rgba(234,108,19,0.45)] text-sm font-extrabold text-white bg-gradient-to-r from-[#F06D16] to-[#D95B09] hover:brightness-105 transition-all mt-6 cursor-pointer"
              pendingText="Connexion..."
            >
              <span>Se connecter</span>
              <ArrowRight size={16} />
            </SubmitButton>
          </form>
        </div>
      </div>
    </div>
  );
}
