import React, { useState } from 'react';
import { Menu, ShoppingBag, X } from 'lucide-react';
import { BrandLogoMark } from '../ui/BrandLogo';
import type { UserProfile } from '../../types/index';

export type PageId =
  | 'home'
  | 'studio'
  | 'assistant'
  | 'marketplace'
  | 'learn'
  | 'portfolio'
  | 'about'
  | 'contact'
  | 'dashboard'
  | 'admin';

interface SiteHeaderProps {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  user: UserProfile | null;
  cartCount: number;
  onOpenCart: () => void;
  onOpenAuth: () => void;
  onSignOut: () => void;
}

const PUBLIC_NAV: Array<{ id: PageId; label: string }> = [
  { id: 'home', label: 'Home' },
  { id: 'studio', label: 'AI Studio' },
  { id: 'assistant', label: 'Assistant' },
  { id: 'marketplace', label: 'Marketplace' },
  { id: 'learn', label: 'Learn' },
  { id: 'portfolio', label: 'Portfolio' },
  { id: 'about', label: 'About' },
  { id: 'contact', label: 'Contact' },
];

export function SiteHeader({
  activePage,
  onNavigate,
  user,
  cartCount,
  onOpenCart,
  onOpenAuth,
  onSignOut,
}: SiteHeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (page: PageId) => {
    setMobileOpen(false);
    onNavigate(page);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#0E0E0E]/95 backdrop-blur-md text-[#F8F6EF] border-b border-[#D4AF7C]/20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6">
        {/* Zone 1: Brand Mark & Wordmark */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="flex items-center gap-3 text-left whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#D4AF7C]"
          aria-label="T.AI STUDIO Home"
        >
          <BrandLogoMark size="sm" />
          <span className="font-editorial text-lg tracking-[0.14em] text-[#F8F6EF] font-medium">
            T.AI STUDIO
          </span>
        </button>

        {/* Zone 2: Single-line Primary Navigation */}
        <nav aria-label="Main navigation" className="hidden lg:flex items-center gap-6">
          {PUBLIC_NAV.map((item) => {
            const isActive = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`text-[13px] tracking-wide transition-colors whitespace-nowrap shrink-0 py-1 border-b ${
                  isActive
                    ? 'text-[#D4AF7C] border-[#D4AF7C]'
                    : 'text-[#F8F6EF]/80 border-transparent hover:text-[#F8F6EF] hover:border-[#D4AF7C]/40'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Primary Action & Compact Cart */}
        <div className="flex items-center gap-3 shrink-0">
          {cartCount > 0 && (
            <button
              type="button"
              onClick={onOpenCart}
              aria-label={`Open shopping bag (${cartCount} items)`}
              className="relative flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#F8F6EF] border border-[#D4AF7C]/35 rounded-sm hover:border-[#D4AF7C] transition-colors whitespace-nowrap shrink-0"
            >
              <ShoppingBag className="w-3.5 h-3.5 text-[#D4AF7C]" />
              <span className="tabular-nums">{cartCount}</span>
            </button>
          )}

          {user ? (
            <button
              type="button"
              onClick={() => handleNav(user.role === 'admin' ? 'admin' : 'dashboard')}
              className="px-4 py-2 text-xs font-medium tracking-wider uppercase bg-[#D4AF7C] text-[#0E0E0E] rounded-sm hover:bg-[#E8CFC6] transition-colors whitespace-nowrap shrink-0"
            >
              {user.role === 'admin' ? 'Admin' : 'Dashboard'}
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="px-4 py-2 text-xs font-medium tracking-wider uppercase bg-[#D4AF7C] text-[#0E0E0E] rounded-sm hover:bg-[#E8CFC6] transition-colors whitespace-nowrap shrink-0"
            >
              Sign in
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="lg:hidden p-2 text-[#F8F6EF] hover:text-[#D4AF7C] transition-colors"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Logged-in Application Sub-Bar */}
      {user && (
        <div className="hidden lg:block bg-[#161513] border-t border-[#D4AF7C]/15">
          <div className="max-w-7xl mx-auto px-8 h-10 flex items-center justify-between text-xs">
            <div className="flex items-center gap-6">
              <button
                type="button"
                onClick={() => handleNav('studio')}
                className={`whitespace-nowrap ${activePage === 'studio' ? 'text-[#D4AF7C]' : 'text-[#F8F6EF]/70 hover:text-[#F8F6EF]'}`}
              >
                Creative Studio
              </button>
              <button
                type="button"
                onClick={() => handleNav('assistant')}
                className={`whitespace-nowrap ${activePage === 'assistant' ? 'text-[#D4AF7C]' : 'text-[#F8F6EF]/70 hover:text-[#F8F6EF]'}`}
              >
                AI Assistant
              </button>
              <button
                type="button"
                onClick={() => handleNav('dashboard')}
                className={`whitespace-nowrap ${activePage === 'dashboard' ? 'text-[#D4AF7C]' : 'text-[#F8F6EF]/70 hover:text-[#F8F6EF]'}`}
              >
                My Library & Account
              </button>
              <button
                type="button"
                onClick={() => handleNav('learn')}
                className={`whitespace-nowrap ${activePage === 'learn' ? 'text-[#D4AF7C]' : 'text-[#F8F6EF]/70 hover:text-[#F8F6EF]'}`}
              >
                My Learning
              </button>
              {user.role === 'admin' && (
                <button
                  type="button"
                  onClick={() => handleNav('admin')}
                  className={`whitespace-nowrap ${activePage === 'admin' ? 'text-[#D4AF7C]' : 'text-[#E8CFC6] hover:text-[#D4AF7C]'}`}
                >
                  Admin Console
                </button>
              )}
            </div>
            <div className="flex items-center gap-4 text-[#F8F6EF]/65">
              <span>{user.displayName}</span>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={onSignOut}
                className="text-[#E8CFC6] hover:text-[#D4AF7C] transition-colors"
              >
                Sign out
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="lg:hidden bg-[#0E0E0E] border-t border-[#D4AF7C]/20 px-4 py-4 space-y-2">
          {PUBLIC_NAV.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNav(item.id)}
              className={`block w-full text-left px-3 py-2.5 text-sm rounded-sm ${
                activePage === item.id
                  ? 'bg-[#D4AF7C]/15 text-[#D4AF7C]'
                  : 'text-[#F8F6EF]/85 hover:bg-white/5'
              }`}
            >
              {item.label}
            </button>
          ))}
          {user && (
            <div className="pt-2 border-t border-white/10 space-y-2">
              <button
                type="button"
                onClick={() => handleNav('dashboard')}
                className="block w-full text-left px-3 py-2.5 text-sm text-[#D4AF7C]"
              >
                User Dashboard
              </button>
              {user.role === 'admin' && (
                <button
                  type="button"
                  onClick={() => handleNav('admin')}
                  className="block w-full text-left px-3 py-2.5 text-sm text-[#E8CFC6]"
                >
                  Admin Console
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onSignOut();
                }}
                className="block w-full text-left px-3 py-2.5 text-sm text-[#F8F6EF]/70"
              >
                Sign out ({user.displayName})
              </button>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
