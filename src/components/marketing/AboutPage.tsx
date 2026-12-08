import React from 'react';
import { ArrowRight, ExternalLink } from 'lucide-react';
import type { PageId } from '../layout/SiteHeader';

const FOUNDER_PORTRAIT_SRC =
  '/assets/aistudio/WhatsApp_Image_2026-12-06_at_11.59.54_PM_57e03ecf.jpeg';

interface AboutPageProps {
  onNavigate: (page: PageId) => void;
  selarUrl: string;
}

export function AboutPage({ onNavigate, selarUrl }: AboutPageProps) {
  return (
    <div className="bg-[#F8F6EF] text-[#0E0E0E]">
      <section className="bg-[#0E0E0E] text-[#F8F6EF] border-b border-[#D4AF7C]/20 py-16">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <p className="text-xs tracking-[0.2em] uppercase text-[#D4AF7C]">
            About T.AI STUDIO
          </p>
          <h1 className="font-editorial text-4xl sm:text-5xl leading-tight">
            Where Creativity Meets AI — led by Christiana Ekeada
          </h1>
          <p className="text-base text-[#F8F6EF]/78 max-w-3xl leading-relaxed">
            T.AI STUDIO is a founder-led digital creative-technology brand built to make AI
            creativity practical, structured, and accessible for creators, entrepreneurs,
            freelancers, small businesses, and learners.
          </p>
        </div>
      </section>

      <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-16">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 items-start">
          <div className="md:col-span-5 space-y-4">
            <div className="w-full max-w-[340px] overflow-hidden rounded-sm bg-[#0E0E0E] border border-[#D4AF7C]/35">
              <img
                src={FOUNDER_PORTRAIT_SRC}
                alt="Christiana Ekeada (Tiana), Founder and CEO of T.AI STUDIO"
                referrerPolicy="no-referrer"
                className="w-full h-auto block object-cover object-top"
              />
            </div>
            <div className="text-xs text-[#6B5B4E] space-y-1">
              <p className="font-medium text-[#0E0E0E]">Christiana Ekeada ("Tiana")</p>
              <p>Founder & CEO (formal designation 2026)</p>
              <p>Computer Science Graduate · Independent Creative Technologist</p>
            </div>
          </div>

          <div className="md:col-span-7 space-y-5 text-sm sm:text-base text-[#0E0E0E]/85 leading-relaxed">
            <h2 className="font-editorial text-3xl text-[#0E0E0E]">
              Founder-Led Origin & Mission
            </h2>
            <p>
              T.AI STUDIO grew out of earlier digital-product and creative AI work—developing
              cinematic prompts, practical workflows, and educational resources for modern digital
              storytellers—before formalizing under Christiana Ekeada’s CEO/Founder leadership in
              2026.
            </p>
            <p>
              With a background in computer science and hands-on creative direction, Christiana
              designed T.AI STUDIO as a unified, solo-maintainable ecosystem rather than a tangle
              of disconnected tools: combining guided visual production, structured AI prompt
              assistance, a digital marketplace, and an educational hub issuing verifiable student
              certificates.
            </p>
            <p>
              Every resource on T.AI STUDIO is crafted around a clear standard: empowering
              creators to feel more capable—shortening the distance between raw inspiration and
              finished visual or written output without sacrificing human taste or honesty.
            </p>

            <div className="pt-4 flex flex-wrap gap-4">
              <button
                type="button"
                onClick={() => onNavigate('marketplace')}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium tracking-wider uppercase bg-[#0E0E0E] text-[#F8F6EF] rounded-sm hover:bg-[#0E0E0E]/90"
              >
                Explore Digital Products
                <ArrowRight className="w-3.5 h-3.5 text-[#D4AF7C]" />
              </button>
              <a
                href={selarUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium tracking-wider uppercase border border-[#6B5B4E]/35 text-[#0E0E0E] rounded-sm hover:border-[#0E0E0E]"
              >
                Visit Selar Storefront
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-8 border-t border-[#6B5B4E]/20">
          <div className="p-6 bg-white border border-[#6B5B4E]/20 rounded-sm space-y-2">
            <p className="text-xs tracking-[0.16em] uppercase text-[#6B5B4E]">01. Practicality</p>
            <h3 className="font-editorial text-xl">Grounded Creative Outcomes</h3>
            <p className="text-sm text-[#6B5B4E] leading-relaxed">
              Every prompt framework, playbook, and lesson focuses on repeatable results you can
              apply to real creative projects immediately.
            </p>
          </div>
          <div className="p-6 bg-white border border-[#6B5B4E]/20 rounded-sm space-y-2">
            <p className="text-xs tracking-[0.16em] uppercase text-[#6B5B4E]">02. Craft</p>
            <h3 className="font-editorial text-xl">Luxury Editorial Discipline</h3>
            <p className="text-sm text-[#6B5B4E] leading-relaxed">
              Modern technology presented with calm typography, intentional spacing, and zero
              unnecessary clutter.
            </p>
          </div>
          <div className="p-6 bg-white border border-[#6B5B4E]/20 rounded-sm space-y-2">
            <p className="text-xs tracking-[0.16em] uppercase text-[#6B5B4E]">03. Independence</p>
            <h3 className="font-editorial text-xl">Owned Digital Infrastructure</h3>
            <p className="text-sm text-[#6B5B4E] leading-relaxed">
              Built as an independent platform with transparent credit accounting, private user
              assets, and verifiable learning credentials.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
