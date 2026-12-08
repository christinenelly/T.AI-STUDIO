import React, { useState } from 'react';
import { ArrowRight, ChevronDown, Sparkles } from 'lucide-react';
import { BrandLogoMark } from '../ui/BrandLogo';
import { formatCurrency } from '../../lib/economics';
import type { Course, CurrencyCode, DigitalProduct } from '../../types/index';
import type { PageId } from '../layout/SiteHeader';

interface HomePageProps {
  onNavigate: (page: PageId) => void;
  products: DigitalProduct[];
  courses: Course[];
  currency: CurrencyCode;
  onSelectProduct: (product: DigitalProduct) => void;
}

const FAQS = [
  {
    q: 'What is T.AI STUDIO?',
    a: 'T.AI STUDIO is an independent AI creative technology platform founded by Christiana Ekeada. It combines an AI creative studio for visual production, an AI prompt assistant, a digital products marketplace, and a structured learning hub with student certificates.',
  },
  {
    q: 'How do AI generation credits work?',
    a: 'Every image or video generation displays a transparent credit estimate before running. Credits are reserved when your job begins, finalized upon completion, and automatically refunded in full to your ledger if a provider request fails.',
  },
  {
    q: 'How are digital product purchases delivered?',
    a: 'Digital prompt packs, playbooks, and templates are unlocked in your Member Library immediately upon verified payment confirmation, and selected resources are also linked to our official Selar storefront.',
  },
  {
    q: 'Do courses include student certificates?',
    a: 'Yes. Completing every lesson in any Learning Hub course unlocks a verifiable T.AI STUDIO certificate bearing your name, course title, issue date, and a unique verification code.',
  },
];

export function HomePage({
  onNavigate,
  products,
  courses,
  currency,
  onSelectProduct,
}: HomePageProps) {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const featuredProducts = products.slice(0, 3);

  return (
    <div className="bg-[#F8F6EF] text-[#0E0E0E]">
      {/* 1. Editorial Hero */}
      <section className="bg-[#0E0E0E] text-[#F8F6EF] border-b border-[#D4AF7C]/20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-between space-y-8">
              <div className="space-y-6">
                <div className="flex items-center gap-4">
                  <BrandLogoMark size="md" showFullLockup={false} />
                  <p className="text-xs tracking-[0.22em] uppercase text-[#D4AF7C]">
                    Where Creativity Meets AI
                  </p>
                </div>

                <h1
                  className="font-editorial text-4xl sm:text-5xl lg:text-[3.5rem] leading-[1.08] tracking-tight text-[#F8F6EF]"
                  style={{ textWrap: 'balance' }}
                >
                  Create Smarter. Create More.
                </h1>

                <p className="text-base sm:text-lg text-[#F8F6EF]/78 leading-relaxed max-w-xl">
                  An independent AI creative studio, digital resource marketplace, and practical
                  learning platform built to shorten the distance between an original idea and a
                  finished creative work.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => onNavigate('studio')}
                  className="inline-flex items-center gap-2.5 px-6 py-3.5 text-xs font-medium tracking-[0.16em] uppercase bg-[#D4AF7C] text-[#0E0E0E] rounded-sm hover:bg-[#E8CFC6] transition-colors"
                >
                  Open AI Studio
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('marketplace')}
                  className="inline-flex items-center gap-2 px-6 py-3.5 text-xs font-medium tracking-[0.16em] uppercase border border-[#D4AF7C]/45 text-[#F8F6EF] rounded-sm hover:border-[#D4AF7C] hover:text-[#D4AF7C] transition-colors"
                >
                  Explore Marketplace
                </button>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-64 sm:h-96 lg:h-full min-h-[260px] lg:min-h-[380px] rounded-sm overflow-hidden border border-[#D4AF7C]/25 bg-[#161513]">
                <img
                  src="/src/assets/images/hero_editorial_studio_1796595086920.jpg"
                  alt="T.AI STUDIO architectural creative workspace with brushed champagne gold light sculpture"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0E0E0E]/90 via-[#0E0E0E]/30 to-transparent" />
                <div className="absolute bottom-4 left-4 right-4 sm:bottom-5 sm:left-5 sm:right-5 flex items-end justify-between gap-4">
                  <div>
                    <p className="text-[11px] sm:text-xs tracking-[0.18em] uppercase text-[#D4AF7C]">
                      Founder-Led Creative Technology
                    </p>
                    <p className="font-editorial text-base sm:text-lg text-[#F8F6EF] mt-1">
                      Studio · Assistant · Digital Store · Academy
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Ecosystem Pathways (Asymmetric Bento) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-10 border-b border-[#6B5B4E]/20">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs tracking-[0.2em] uppercase text-[#6B5B4E]">
              One Connected Ecosystem
            </p>
            <h2 className="font-editorial text-3xl sm:text-4xl text-[#0E0E0E]">
              From prompt architecture to finished digital work
            </h2>
          </div>
          <p className="text-sm text-[#6B5B4E] max-w-md leading-relaxed">
            Built for content creators, entrepreneurs, freelancers, social media managers, and
            visual storytellers seeking disciplined workflows.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-10">
          <div className="md:col-span-2 p-8 bg-[#0E0E0E] text-[#F8F6EF] rounded-sm border border-[#D4AF7C]/25 flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <p className="text-xs tracking-[0.18em] uppercase text-[#D4AF7C]">
                01. AI Creative Studio & Prompt Assistant
              </p>
              <h3 className="font-editorial text-2xl sm:text-3xl">
                Ideate, refine prompts, and render visual assets in one workspace
              </h3>
              <p className="text-sm text-[#F8F6EF]/75 leading-relaxed max-w-xl">
                Develop structured briefs and video scripts with the AI Prompt Assistant, then
                move straight into dedicated Image and Video generation modes with transparent
                credit estimation and automatic project organization.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => onNavigate('studio')}
                className="px-5 py-2.5 text-xs font-medium tracking-wider uppercase bg-[#D4AF7C] text-[#0E0E0E] rounded-sm hover:bg-[#E8CFC6] transition-colors"
              >
                Launch Studio
              </button>
              <button
                type="button"
                onClick={() => onNavigate('assistant')}
                className="px-5 py-2.5 text-xs font-medium tracking-wider uppercase border border-white/25 text-[#F8F6EF] rounded-sm hover:border-[#D4AF7C] transition-colors"
              >
                Open Assistant
              </button>
            </div>
          </div>

          <div className="p-8 bg-white rounded-sm border border-[#6B5B4E]/20 flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <p className="text-xs tracking-[0.18em] uppercase text-[#6B5B4E]">
                02. Learning Hub
              </p>
              <h3 className="font-editorial text-2xl text-[#0E0E0E]">
                Practical AI courses & verified certificates
              </h3>
              <p className="text-sm text-[#6B5B4E] leading-relaxed">
                Follow structured modules on cinematic AI direction and creative workflows.
                Complete every lesson to earn a branded T.AI STUDIO student certificate.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('learn')}
              className="inline-flex items-center gap-2 text-xs font-medium tracking-wider uppercase text-[#0E0E0E] hover:text-[#6B5B4E]"
            >
              Browse Courses ({courses.length})
              <ArrowRight className="w-3.5 h-3.5 text-[#D4AF7C]" />
            </button>
          </div>
        </div>
      </section>

      {/* 3. Featured Digital Products */}
      <section className="bg-white border-y border-[#6B5B4E]/15 py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs tracking-[0.2em] uppercase text-[#6B5B4E]">
                Digital Products Marketplace
              </p>
              <h2 className="font-editorial text-3xl text-[#0E0E0E] mt-1">
                Playbooks, Prompts & Creative Systems
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('marketplace')}
              className="inline-flex items-center gap-2 text-xs font-medium tracking-wider uppercase text-[#0E0E0E] hover:text-[#6B5B4E]"
            >
              View All Resources
              <ArrowRight className="w-4 h-4 text-[#D4AF7C]" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {featuredProducts.map((product) => (
              <article
                key={product.id}
                className="group border border-[#6B5B4E]/20 bg-[#F8F6EF] rounded-sm overflow-hidden flex flex-col justify-between transition-transform duration-200 hover:-translate-y-0.5"
              >
                <div>
                  <div className="aspect-[4/3] bg-[#0E0E0E] overflow-hidden">
                    <img
                      src={product.coverImageUrl}
                      alt={product.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                    />
                  </div>
                  <div className="p-6 space-y-2.5">
                    <p className="text-[11px] tracking-[0.14em] uppercase text-[#6B5B4E]">
                      {product.category}
                    </p>
                    <h3 className="font-editorial text-xl text-[#0E0E0E] leading-snug">
                      {product.title}
                    </h3>
                    <p className="text-sm text-[#6B5B4E] line-clamp-2 leading-relaxed">
                      {product.subtitle}
                    </p>
                  </div>
                </div>
                <div className="px-6 pb-6 pt-3 flex items-center justify-between border-t border-[#6B5B4E]/15">
                  <span className="font-mono text-sm font-medium tabular-nums text-[#0E0E0E]">
                    {formatCurrency(
                      currency === 'NGN' ? product.priceNgn : product.priceUsd,
                      currency,
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() => onSelectProduct(product)}
                    className="text-xs font-medium tracking-wider uppercase text-[#0E0E0E] hover:text-[#6B5B4E] inline-flex items-center gap-1.5"
                  >
                    Inspect Resource
                    <ArrowRight className="w-3.5 h-3.5 text-[#D4AF7C]" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Founder Story & FAQs */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          <div className="lg:col-span-5 space-y-6">
            <div className="inline-flex items-center gap-2 text-xs tracking-[0.2em] uppercase text-[#6B5B4E]">
              <Sparkles className="w-3.5 h-3.5 text-[#D4AF7C]" />
              Founder-Led Studio
            </div>
            <h2 className="font-editorial text-3xl text-[#0E0E0E]">
              Built with computer-science rigor and editorial taste
            </h2>
            <p className="text-sm text-[#6B5B4E] leading-relaxed">
              Founded and led by Christiana Ekeada (Tiana), a computer-science graduate building
              T.AI STUDIO as an independent creative technology brand. Every tool, prompt guide,
              and course focuses on practical creative outcomes rather than passing hype.
            </p>
            <div className="flex items-center gap-4 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('about')}
                className="px-5 py-2.5 text-xs font-medium tracking-wider uppercase bg-[#0E0E0E] text-[#F8F6EF] rounded-sm hover:bg-[#0E0E0E]/90 transition-colors"
              >
                About the Founder
              </button>
              <button
                type="button"
                onClick={() => onNavigate('contact')}
                className="px-5 py-2.5 text-xs font-medium tracking-wider uppercase border border-[#6B5B4E]/35 text-[#0E0E0E] rounded-sm hover:border-[#0E0E0E] transition-colors"
              >
                Contact Studio
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 divide-y divide-[#6B5B4E]/20 border-y border-[#6B5B4E]/20">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q} className="py-4">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    aria-expanded={isOpen}
                    className="w-full flex items-center justify-between gap-4 text-left py-1"
                  >
                    <span className="font-editorial text-lg text-[#0E0E0E]">{item.q}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-[#6B5B4E] shrink-0 transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <p className="mt-2.5 text-sm text-[#6B5B4E] leading-relaxed pr-8">{item.a}</p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
