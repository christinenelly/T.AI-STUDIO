import React from 'react';
import { ExternalLink } from 'lucide-react';
import { BrandLogoMark } from '../ui/BrandLogo';
import type { PageId } from './SiteHeader';

interface SiteFooterProps {
  onNavigate: (page: PageId) => void;
  selarUrl: string;
}

export function SiteFooter({ onNavigate, selarUrl }: SiteFooterProps) {
  return (
    <footer className="bg-[#0E0E0E] text-[#F8F6EF] border-t border-[#D4AF7C]/20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-10 pb-12 border-b border-white/10">
          <div className="md:col-span-2 space-y-4">
            <div className="flex items-center gap-3">
              <BrandLogoMark size="md" />
              <div>
                <p className="font-editorial text-xl tracking-[0.14em] text-[#F8F6EF]">
                  T.AI STUDIO
                </p>
                <p className="text-xs tracking-[0.18em] uppercase text-[#D4AF7C]">
                  Where Creativity Meets AI
                </p>
              </div>
            </div>
            <p className="text-sm text-[#F8F6EF]/70 max-w-md leading-relaxed">
              Create Smarter. Create More. An independent AI creative technology platform uniting
              practical visual creation, prompt guidance, digital products, and education.
            </p>
            <a
              href={selarUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 text-xs tracking-wider uppercase text-[#D4AF7C] hover:text-[#E8CFC6] transition-colors"
            >
              Official Selar Storefront
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>

          <div className="space-y-3">
            <p className="text-xs tracking-[0.16em] uppercase text-[#D4AF7C]">Platform</p>
            <ul className="space-y-2 text-sm text-[#F8F6EF]/75">
              <li>
                <button type="button" onClick={() => onNavigate('studio')} className="hover:text-[#F8F6EF]">
                  AI Creative Studio
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('assistant')} className="hover:text-[#F8F6EF]">
                  AI Prompt Assistant
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('marketplace')} className="hover:text-[#F8F6EF]">
                  Digital Marketplace
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('learn')} className="hover:text-[#F8F6EF]">
                  Learning Hub
                </button>
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <p className="text-xs tracking-[0.16em] uppercase text-[#D4AF7C]">Studio</p>
            <ul className="space-y-2 text-sm text-[#F8F6EF]/75">
              <li>
                <button type="button" onClick={() => onNavigate('portfolio')} className="hover:text-[#F8F6EF]">
                  Creative Portfolio
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('about')} className="hover:text-[#F8F6EF]">
                  About Christiana Ekeada
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('contact')} className="hover:text-[#F8F6EF]">
                  Contact & Inquiries
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('dashboard')} className="hover:text-[#F8F6EF]">
                  Member Dashboard
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#F8F6EF]/55">
          <p>© 2026 T.AI STUDIO · Founder-led by Christiana Ekeada</p>
          <p>Independent Architecture · Privacy-First Creative Workspace</p>
        </div>
      </div>
    </footer>
  );
}
