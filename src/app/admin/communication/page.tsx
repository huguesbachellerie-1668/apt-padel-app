import { getSessionUser } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { redirect } from "next/navigation";
import {
  createNews,
  toggleNews,
  deleteNews,
  createSponsor,
  toggleSponsor,
  deleteSponsor,
  createGoodie,
  toggleGoodie,
  deleteGoodie
} from "./actions";
import SubmitButton from "@/components/SubmitButton";
import BackButton from "@/components/BackButton";
import {
  Megaphone,
  Newspaper,
  Handshake,
  ShoppingBag,
  ChevronDown,
  Trash2,
  Eye,
  EyeOff,
} from "lucide-react";

export default async function CommunicationAdmin() {
  const user = await getSessionUser();
  if (!user || user.role === 'JOUEUR') redirect("/");

  const [news, sponsors, goodies] = await Promise.all([
    prisma.news.findMany({ orderBy: { date: 'desc' } }),
    prisma.sponsor.findMany({ orderBy: { name: 'asc' } }),
    prisma.goodie.findMany({ orderBy: { name: 'asc' } })
  ]);

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-12">
      <BackButton fallback="/admin" />

      <section className="hero-court-banner rounded-3xl p-6 sm:p-7 text-white shadow-lg">
        <div className="relative z-10 space-y-2">
          <div className="inline-flex items-center gap-1.5 bg-[#D95B09] text-white text-[10px] font-extrabold px-2.5 py-0.5 rounded-full uppercase tracking-wider">
            <Megaphone size={11} />
            <span>Administration</span>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-wide text-white leading-none">
            Communication &amp; Club
          </h1>
          <p className="text-sm text-[#C3E1F7] font-medium">
            Gérez les annonces de la direction, les sponsors et la boutique goodies
          </p>
        </div>
      </section>

      <div className="space-y-4">
        {/* SECTION NEWS */}
        <details className="card-club rounded-3xl overflow-hidden group" open>
          <summary className="p-5 sm:px-7 cursor-pointer list-none flex items-center justify-between hover:bg-[#F8FAFC] transition-colors [&::-webkit-details-marker]:hidden">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#E6F3FC] text-[#1467A3] flex items-center justify-center">
                <Newspaper size={18} />
              </div>
              <span className="font-display text-2xl font-extrabold uppercase tracking-wide text-[#0E223D]">
                Gestion des News ({news.length})
              </span>
            </div>
            <ChevronDown size={20} className="text-slate-400 group-open:rotate-180 transition-transform" />
          </summary>

          <div className="px-5 pb-6 sm:px-7 pt-2 border-t border-slate-100">
            <form action={createNews} className="bg-[#F8FAFC] p-4 sm:p-5 rounded-2xl mb-5 flex flex-col gap-3 border border-slate-200 mt-3">
              <input type="text" name="title" placeholder="Titre de la news (ex: Inscription Tournoi)" required className="p-3 rounded-xl border border-slate-200 bg-white w-full font-bold text-sm text-[#0E223D] focus:outline-none focus:border-[#1C82C9]" />
              <textarea name="content" placeholder="Texte de votre annonce..." required className="p-3 rounded-xl border border-slate-200 bg-white w-full h-28 resize-y text-sm text-[#0E223D] focus:outline-none focus:border-[#1C82C9]" />
              <SubmitButton pendingText="Publication..." className="bg-[#0E223D] hover:bg-[#16335A] text-white font-extrabold py-3 rounded-xl shadow-sm transition-colors text-sm cursor-pointer">
                Publier la News
              </SubmitButton>
            </form>

            <div className="space-y-3">
              {news.map(item => (
                <div key={item.id} className={`p-4 sm:p-5 rounded-2xl border transition-colors ${item.isActive ? 'border-[#C3E1F7] bg-white' : 'border-slate-200 bg-slate-50 opacity-60'}`}>
                  <div className="flex justify-between items-start gap-3 mb-2">
                    <div>
                      <h3 className="font-extrabold text-[#0E223D]">{item.title}</h3>
                      <span className="text-[11px] font-bold text-slate-400 tabular-nums">{new Date(item.date).toLocaleDateString('fr-FR')}</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <form action={toggleNews}>
                        <input type="hidden" name="id" value={item.id} />
                        <input type="hidden" name="isActive" value={item.isActive.toString()} />
                        <button type="submit" className={`inline-flex items-center gap-1 text-xs font-extrabold px-3 py-1.5 rounded-lg border cursor-pointer ${
                          item.isActive
                            ? 'bg-[#FFF1E6] border-[#FED7BA] text-[#D95B09] hover:bg-[#FED7BA]/50'
                            : 'bg-[#E6F7F0] border-emerald-200 text-[#0E8F5B] hover:bg-emerald-100'
                        }`}>
                          {item.isActive ? <EyeOff size={13} /> : <Eye size={13} />}
                          <span>{item.isActive ? 'Masquer' : 'Afficher'}</span>
                        </button>
                      </form>
                      <form action={deleteNews}>
                        <input type="hidden" name="id" value={item.id} />
                        <button type="submit" className="text-[#DC2626] hover:bg-[#DC2626] hover:text-white p-1.5 bg-[#FEECEB] rounded-lg border border-red-200 transition-colors cursor-pointer" title="Supprimer">
                          <Trash2 size={15} />
                        </button>
                      </form>
                    </div>
                  </div>
                  <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-wrap">{item.content}</p>
                </div>
              ))}
              {news.length === 0 && <p className="text-sm text-slate-400 italic text-center p-4">La liste des actualités est vide.</p>}
            </div>
          </div>
        </details>

        {/* SECTION SPONSORS */}
        <details className="card-club rounded-3xl overflow-hidden group">
          <summary className="p-5 sm:px-7 cursor-pointer list-none flex items-center justify-between hover:bg-[#F8FAFC] transition-colors [&::-webkit-details-marker]:hidden">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#FFF1E6] text-[#D95B09] flex items-center justify-center">
                <Handshake size={18} />
              </div>
              <span className="font-display text-2xl font-extrabold uppercase tracking-wide text-[#0E223D]">
                Partenaires &amp; Sponsors ({sponsors.length})
              </span>
            </div>
            <ChevronDown size={20} className="text-slate-400 group-open:rotate-180 transition-transform" />
          </summary>

          <div className="px-5 pb-6 sm:px-7 pt-2 border-t border-slate-100">
            <form action={createSponsor} className="bg-[#FFF1E6]/60 p-4 sm:p-5 rounded-2xl mb-5 flex flex-col gap-3 border border-[#FED7BA] mt-3">
              <input type="text" name="name" placeholder="Nom du Sponsor" required className="p-3 rounded-xl border border-slate-200 bg-white text-sm font-bold text-[#0E223D] focus:outline-none focus:border-[#D95B09]" />
              <input type="url" name="website" placeholder="Site web (https://... - optionnel)" className="p-3 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:border-[#D95B09]" />
              <input type="text" name="logoUrl" placeholder="Chemin du logo (ex: /nike.png) ou url d'image" className="p-3 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:border-[#D95B09]" />
              <SubmitButton pendingText="Ajout..." className="bg-[#D95B09] hover:bg-[#B84A05] text-white font-extrabold py-3 rounded-xl shadow-sm transition-colors text-sm cursor-pointer">
                Ajouter le Partenaire
              </SubmitButton>
            </form>

            <div className="space-y-2.5">
              {sponsors.map(sp => (
                <div key={sp.id} className={`flex justify-between items-center p-4 rounded-2xl border ${sp.isActive ? 'border-slate-200 bg-white' : 'border-slate-200 bg-slate-50 opacity-60'}`}>
                  <div>
                    <span className={`font-extrabold text-[#0E223D] block ${!sp.isActive && 'line-through text-slate-400'}`}>{sp.name}</span>
                    {sp.website && <a href={sp.website} target="_blank" rel="noopener noreferrer" className="text-xs text-[#1467A3] font-semibold hover:underline">Visiter le site</a>}
                  </div>
                  <div className="flex gap-2">
                    <form action={toggleSponsor}>
                      <input type="hidden" name="id" value={sp.id} />
                      <input type="hidden" name="isActive" value={sp.isActive.toString()} />
                      <button type="submit" className="bg-[#F8FAFC] hover:bg-slate-200 border border-slate-200 p-2 rounded-lg text-slate-600 cursor-pointer" title="Afficher/Masquer">
                        {sp.isActive ? <Eye size={15} /> : <EyeOff size={15} />}
                      </button>
                    </form>
                    <form action={deleteSponsor}>
                      <input type="hidden" name="id" value={sp.id} />
                      <button type="submit" className="text-[#DC2626] bg-[#FEECEB] hover:bg-[#DC2626] hover:text-white border border-red-200 p-2 rounded-lg transition-colors cursor-pointer" title="Supprimer">
                        <Trash2 size={15} />
                      </button>
                    </form>
                  </div>
                </div>
              ))}
              {sponsors.length === 0 && <p className="text-sm text-slate-400 italic text-center p-4">Aucun partenaire enregistré.</p>}
            </div>
          </div>
        </details>

        {/* SECTION GOODIES */}
        <details className="card-club rounded-3xl overflow-hidden group">
          <summary className="p-5 sm:px-7 cursor-pointer list-none flex items-center justify-between hover:bg-[#F8FAFC] transition-colors [&::-webkit-details-marker]:hidden">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#E6F7F0] text-[#0E8F5B] flex items-center justify-center">
                <ShoppingBag size={18} />
              </div>
              <span className="font-display text-2xl font-extrabold uppercase tracking-wide text-[#0E223D]">
                Boutique / Goodies ({goodies.length})
              </span>
            </div>
            <ChevronDown size={20} className="text-slate-400 group-open:rotate-180 transition-transform" />
          </summary>

          <div className="px-5 pb-6 sm:px-7 pt-2 border-t border-slate-100">
            <form action={createGoodie} className="bg-[#E6F7F0]/60 p-4 sm:p-5 rounded-2xl mb-5 flex flex-col gap-3 border border-emerald-200 mt-3">
              <input type="text" name="name" placeholder="Nom du Goodie (ex: T-Shirt APT)" required className="p-3 rounded-xl border border-slate-200 bg-white text-sm font-bold text-[#0E223D] focus:outline-none focus:border-[#0E8F5B]" />
              <div className="flex gap-3">
                <input type="number" step="0.5" name="price" placeholder="Prix (€)" required className="p-3 rounded-xl border border-slate-200 bg-white w-1/3 text-sm font-bold focus:outline-none focus:border-[#0E8F5B]" />
                <input type="text" name="description" placeholder="Description courte" className="p-3 rounded-xl border border-slate-200 bg-white w-2/3 text-sm focus:outline-none focus:border-[#0E8F5B]" />
              </div>
              <input type="text" name="imageUrl" placeholder="Chemin de l'image (ex: /tshirt.png) ou url web" className="p-3 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:border-[#0E8F5B]" />
              <SubmitButton pendingText="Ajout..." className="bg-[#0E8F5B] hover:bg-[#0B7349] text-white font-extrabold py-3 rounded-xl shadow-sm transition-colors text-sm cursor-pointer">
                Mettre en Vitrine
              </SubmitButton>
            </form>

            <div className="space-y-2.5">
              {goodies.map(gd => (
                <div key={gd.id} className={`flex justify-between items-center p-4 rounded-2xl border ${gd.isActive ? 'border-slate-200 bg-white' : 'border-slate-200 bg-slate-50 opacity-60'}`}>
                  <div>
                    <span className={`font-extrabold text-[#0E223D] ${!gd.isActive && 'line-through text-slate-400'}`}>{gd.name}</span>
                    <span className={`ml-2 font-extrabold px-2 py-0.5 rounded-md text-xs tabular-nums ${gd.isActive ? 'bg-[#E6F7F0] text-[#0E8F5B]' : 'bg-slate-200 text-slate-500'}`}>
                      {gd.price}€
                    </span>
                    {gd.description && <p className="text-xs text-slate-500 mt-1">{gd.description}</p>}
                  </div>
                  <div className="flex gap-2">
                    <form action={toggleGoodie}>
                      <input type="hidden" name="id" value={gd.id} />
                      <input type="hidden" name="isActive" value={gd.isActive.toString()} />
                      <button type="submit" className="bg-[#F8FAFC] hover:bg-slate-200 border border-slate-200 p-2 rounded-lg text-slate-600 cursor-pointer" title="Afficher/Masquer">
                        {gd.isActive ? <Eye size={15} /> : <EyeOff size={15} />}
                      </button>
                    </form>
                    <form action={deleteGoodie}>
                      <input type="hidden" name="id" value={gd.id} />
                      <button type="submit" className="text-[#DC2626] bg-[#FEECEB] hover:bg-[#DC2626] hover:text-white border border-red-200 p-2 rounded-lg transition-colors cursor-pointer" title="Supprimer">
                        <Trash2 size={15} />
                      </button>
                    </form>
                  </div>
                </div>
              ))}
              {goodies.length === 0 && <p className="text-sm text-slate-400 italic text-center p-4">La liste des goodies est vide.</p>}
            </div>
          </div>
        </details>
      </div>
    </div>
  );
}
