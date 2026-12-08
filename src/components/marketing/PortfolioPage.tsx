import React, { useState } from 'react';
import { Eye, X } from 'lucide-react';
import type { PortfolioItem } from '../../types/index';

interface PortfolioPageProps {
  items: PortfolioItem[];
}

const CATEGORIES = ['All', 'AI Video', 'Prompt Workflows', 'AI Projects', 'CSAN Projects'] as const;

export function PortfolioPage({ items }: PortfolioPageProps) {
  const [filter, setFilter] = useState<(typeof CATEGORIES)[number]>('All');
  const [selected, setSelected] = useState<PortfolioItem | null>(null);

  const visible = filter === 'All' ? items : items.filter((item) => item.category === filter);

  return (
    <div className="bg-[#F8F6EF] text-[#0E0E0E] min-h-screen">
      <section className="bg-[#0E0E0E] text-[#F8F6EF] border-b border-[#D4AF7C]/20 py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
          <p className="text-xs tracking-[0.2em] uppercase text-[#D4AF7C]">
            Curated Creative Showcase
          </p>
          <h1 className="font-editorial text-4xl sm:text-5xl">Creative Portfolio</h1>
          <p className="text-sm sm:text-base text-[#F8F6EF]/75 max-w-2xl leading-relaxed">
            Selected AI video direction studies, prompt workflows, AI systems, and CSAN-related
            project slots. Each entry clearly distinguishes founder projects, studio experiments,
            and concept work.
          </p>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="flex flex-wrap items-center gap-2 pb-8 border-b border-[#6B5B4E]/20">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setFilter(cat)}
              className={`px-4 py-2 text-xs font-medium tracking-wider uppercase rounded-sm transition-colors whitespace-nowrap ${
                filter === cat
                  ? 'bg-[#0E0E0E] text-[#F8F6EF]'
                  : 'bg-white text-[#6B5B4E] border border-[#6B5B4E]/25 hover:text-[#0E0E0E]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {visible.length === 0 ? (
          <div className="py-16 text-center text-sm text-[#6B5B4E]">
            No portfolio entries published in this category yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-10">
            {visible.map((item) => (
              <article
                key={item.id}
                className="bg-white border border-[#6B5B4E]/20 rounded-sm overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <div className="aspect-[16/10] bg-[#0E0E0E] overflow-hidden relative">
                    {item.mediaUrl ? (
                      <img
                        src={item.mediaUrl}
                        alt={item.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center p-8 text-center bg-[#0E0E0E] text-[#D4AF7C]">
                        <p className="font-editorial text-xl">{item.title}</p>
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
                    <div className="absolute bottom-4 left-4 right-4 text-xs text-[#F8F6EF]/85 flex items-center gap-2">
                      <span>{item.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#D4AF7C]">{item.provenance}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{item.yearLabel}</span>
                    </div>
                  </div>
                  <div className="p-6 space-y-3">
                    <h2 className="font-editorial text-2xl text-[#0E0E0E]">{item.title}</h2>
                    <p className="text-sm text-[#6B5B4E] leading-relaxed">{item.summary}</p>
                    <p className="text-xs text-[#6B5B4E]/80">{item.toolsUsed}</p>
                  </div>
                </div>
                <div className="px-6 pb-6 pt-3 border-t border-[#6B5B4E]/15 flex items-center justify-between">
                  <span className="text-xs text-[#6B5B4E]">{item.permissionNote}</span>
                  <button
                    type="button"
                    onClick={() => setSelected(item)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium tracking-wider uppercase text-[#0E0E0E] hover:text-[#6B5B4E] shrink-0 ml-4"
                  >
                    <Eye className="w-3.5 h-3.5 text-[#D4AF7C]" />
                    Details
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="portfolio-lightbox-title"
        >
          <div className="w-full max-w-3xl bg-[#0E0E0E] text-[#F8F6EF] border border-[#D4AF7C]/35 rounded-sm overflow-hidden max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 flex items-center justify-between border-b border-white/10">
              <div className="text-xs text-[#D4AF7C] flex items-center gap-2">
                <span>{selected.category}</span>
                <span aria-hidden="true">·</span>
                <span>{selected.provenance}</span>
                <span aria-hidden="true">·</span>
                <span>{selected.yearLabel}</span>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Close portfolio lightbox"
                className="p-1.5 text-[#F8F6EF]/70 hover:text-[#F8F6EF]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {selected.mediaUrl && (
              <div className="aspect-video bg-black">
                <img
                  src={selected.mediaUrl}
                  alt={selected.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            )}

            <div className="p-6 space-y-4">
              <h2 id="portfolio-lightbox-title" className="font-editorial text-2xl sm:text-3xl">
                {selected.title}
              </h2>
              <p className="text-sm text-[#F8F6EF]/80 leading-relaxed">{selected.summary}</p>
              <div className="p-4 bg-white/5 border border-[#D4AF7C]/25 rounded-sm space-y-1.5">
                <p className="text-xs uppercase tracking-wider text-[#D4AF7C]">
                  Prompt / Workflow Notes
                </p>
                <p className="font-mono text-xs text-[#F8F6EF]/85 leading-relaxed">
                  {selected.promptExcerpt}
                </p>
              </div>
              <div className="text-xs text-[#F8F6EF]/60 flex flex-wrap justify-between gap-2 pt-2 border-t border-white/10">
                <span>Tools: {selected.toolsUsed}</span>
                <span>{selected.permissionNote}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
