import React, { useEffect, useState } from 'react';
import { apiRequest } from './lib/api';
import { SiteHeader, type PageId } from './components/layout/SiteHeader';
import { SiteFooter } from './components/layout/SiteFooter';
import { AuthModal } from './components/auth/AuthModal';
import { HomePage } from './components/marketing/HomePage';
import { PortfolioPage } from './components/marketing/PortfolioPage';
import { AboutPage } from './components/marketing/AboutPage';
import { ContactPage } from './components/marketing/ContactPage';
import { AiStudioPage } from './components/studio/AiStudioPage';
import { AiAssistantPage } from './components/studio/AiAssistantPage';
import { MarketplacePage } from './components/marketplace/MarketplacePage';
import { CartDrawer } from './components/marketplace/CartDrawer';
import { LearningHubPage } from './components/learning/LearningHubPage';
import { UserDashboardPage } from './components/dashboard/UserDashboardPage';
import { AdminDashboardPage } from './components/dashboard/AdminDashboardPage';
import type {
  Course,
  CreditAccount,
  CurrencyCode,
  DigitalProduct,
  PlatformSettings,
  PortfolioItem,
  UserProfile,
} from './types/index';

interface BootstrapPayload {
  settings: PlatformSettings;
  gateways: Array<{
    id: 'sandbox_webhook' | 'paystack' | 'flutterwave' | 'stripe';
    label: string;
    regionNote: string;
    currencies: CurrencyCode[];
    configured: boolean;
    mode: 'test' | 'live_ready' | 'not_configured';
  }>;
  adminSetup: { envPasscodeConfigured: boolean; claimed: boolean };
  products: DigitalProduct[];
  courses: Course[];
  portfolio: PortfolioItem[];
}

export default function App() {
  const [activePage, setActivePage] = useState<PageId>('home');
  const [bootstrap, setBootstrap] = useState<BootstrapPayload | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  // In-memory auth session (never persisted in localStorage)
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [credits, setCredits] = useState<CreditAccount | null>(null);
  const [entitledIds, setEntitledIds] = useState<string[]>([]);

  // Marketplace & Cart state
  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const [cartIds, setCartIds] = useState<string[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<DigitalProduct | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  // Studio handoff from Assistant
  const [studioDraftPrompt, setStudioDraftPrompt] = useState('');
  const [studioDraftMode, setStudioDraftMode] = useState<'image' | 'video'>('image');

  const fetchBootstrap = async (authToken: string | null = token) => {
    try {
      const data = await apiRequest<BootstrapPayload>('/api/public/bootstrap', {
        token: authToken,
      });
      setBootstrap(data);
      setLoadError(null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load T.AI STUDIO.');
    }
  };

  const fetchAccount = async (authToken: string | null = token) => {
    if (!authToken) {
      setCredits(null);
      setEntitledIds([]);
      return;
    }
    try {
      const me = await apiRequest<{
        user: UserProfile;
        credits: CreditAccount;
        entitledProductIds: string[];
      }>('/api/auth/me', { token: authToken });
      setUser(me.user);
      setCredits(me.credits);
      setEntitledIds(me.entitledProductIds);
    } catch {
      // Session invalid
      setToken(null);
      setUser(null);
      setCredits(null);
      setEntitledIds([]);
    }
  };

  useEffect(() => {
    fetchBootstrap(null);
  }, []);

  const handleNavigate = (page: PageId) => {
    setActivePage(page);
    window.scrollTo(0, 0);
  };

  const handleAuthenticated = async (newToken: string, newUser: UserProfile) => {
    setToken(newToken);
    setUser(newUser);
    await Promise.all([fetchAccount(newToken), fetchBootstrap(newToken)]);
  };

  const handleSignOut = () => {
    setToken(null);
    setUser(null);
    setCredits(null);
    setEntitledIds([]);
    fetchBootstrap(null);
    if (activePage === 'dashboard' || activePage === 'admin') {
      setActivePage('home');
    }
  };

  const handleAddToCart = (productId: string) => {
    setCartIds((prev) => (prev.includes(productId) ? prev : [...prev, productId]));
  };

  const handleRemoveFromCart = (productId: string) => {
    setCartIds((prev) => prev.filter((id) => id !== productId));
  };

  const handleDownloadProduct = async (productId: string) => {
    if (!token) {
      setAuthModalOpen(true);
      return;
    }
    try {
      const file = await apiRequest<{
        fileName: string;
        fileType: string;
        contentBody: string;
      }>(`/api/products/${productId}/download`, { token });
      const blob = new Blob([file.contentBody], { type: file.fileType || 'text/markdown' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = file.fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to download product file.');
    }
  };

  const handleSendPromptToStudio = (prompt: string, mode: 'image' | 'video') => {
    setStudioDraftPrompt(prompt);
    setStudioDraftMode(mode);
    handleNavigate('studio');
  };

  if (!bootstrap && !loadError) {
    return (
      <div className="min-h-screen bg-[#0E0E0E] text-[#F8F6EF] flex items-center justify-center">
        <div className="text-center space-y-3">
          <p className="font-editorial text-2xl tracking-[0.16em]">T.AI STUDIO</p>
          <p className="text-xs tracking-[0.2em] uppercase text-[#D4AF7C]">
            Loading Workspace...
          </p>
        </div>
      </div>
    );
  }

  if (loadError && !bootstrap) {
    return (
      <div className="min-h-screen bg-[#F8F6EF] text-[#0E0E0E] flex items-center justify-center p-6">
        <div className="max-w-md bg-white border border-[#6B5B4E]/25 rounded-sm p-8 text-center space-y-4">
          <h1 className="font-editorial text-2xl">Connection Issue</h1>
          <p className="text-sm text-[#6B5B4E]">{loadError}</p>
          <button
            type="button"
            onClick={() => fetchBootstrap(token)}
            className="px-5 py-2.5 text-xs uppercase tracking-wider bg-[#0E0E0E] text-[#F8F6EF] rounded-sm"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  const data = bootstrap!;
  const cartItems = data.products.filter((p) => cartIds.includes(p.id));

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F6EF]">
      <SiteHeader
        activePage={activePage}
        onNavigate={handleNavigate}
        user={user}
        cartCount={cartIds.length}
        onOpenCart={() => setCartOpen(true)}
        onOpenAuth={() => setAuthModalOpen(true)}
        onSignOut={handleSignOut}
      />

      <main className="flex-1">
        {activePage === 'home' && (
          <HomePage
            onNavigate={handleNavigate}
            products={data.products}
            courses={data.courses}
            currency={currency}
            onSelectProduct={(prod) => {
              setSelectedProduct(prod);
              handleNavigate('marketplace');
            }}
          />
        )}

        {activePage === 'studio' && (
          <AiStudioPage
            user={user}
            token={token}
            credits={credits}
            settings={data.settings}
            initialPrompt={studioDraftPrompt}
            initialMode={studioDraftMode}
            onRequireAuth={() => setAuthModalOpen(true)}
            onRefreshAccount={() => fetchAccount(token)}
          />
        )}

        {activePage === 'assistant' && (
          <AiAssistantPage
            user={user}
            token={token}
            onRequireAuth={() => setAuthModalOpen(true)}
            onSendPromptToStudio={handleSendPromptToStudio}
          />
        )}

        {activePage === 'marketplace' && (
          <MarketplacePage
            products={data.products}
            currency={currency}
            onChangeCurrency={setCurrency}
            cartIds={cartIds}
            entitledIds={entitledIds}
            onAddToCart={handleAddToCart}
            onOpenCart={() => setCartOpen(true)}
            onDownloadProduct={handleDownloadProduct}
            selectedProduct={selectedProduct}
            onSelectProduct={setSelectedProduct}
          />
        )}

        {activePage === 'learn' && (
          <LearningHubPage
            courses={data.courses}
            user={user}
            token={token}
            onRequireAuth={() => setAuthModalOpen(true)}
            onRefreshCourses={() => fetchBootstrap(token)}
          />
        )}

        {activePage === 'portfolio' && <PortfolioPage items={data.portfolio} />}

        {activePage === 'about' && (
          <AboutPage onNavigate={handleNavigate} selarUrl={data.settings.selarStoreUrl} />
        )}

        {activePage === 'contact' && <ContactPage selarUrl={data.settings.selarStoreUrl} />}

        {activePage === 'dashboard' && (
          <UserDashboardPage
            user={user}
            token={token}
            credits={credits}
            products={data.products}
            entitledIds={entitledIds}
            courses={data.courses}
            onRequireAuth={() => setAuthModalOpen(true)}
            onDownloadProduct={handleDownloadProduct}
            onRefreshAccount={() => fetchAccount(token)}
            onNavigate={handleNavigate}
          />
        )}

        {activePage === 'admin' && (
          <AdminDashboardPage
            user={user}
            token={token}
            onRequireAuth={() => setAuthModalOpen(true)}
            onRefreshPublicData={() => fetchBootstrap(token)}
          />
        )}
      </main>

      <SiteFooter onNavigate={handleNavigate} selarUrl={data.settings.selarStoreUrl} />

      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={handleAuthenticated}
        currentUser={user}
        token={token}
        adminSetup={data.adminSetup}
      />

      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        items={cartItems}
        currency={currency}
        gateways={data.gateways}
        user={user}
        token={token}
        onRemoveItem={handleRemoveFromCart}
        onClearCart={() => setCartIds([])}
        onRequireAuth={() => {
          setCartOpen(false);
          setAuthModalOpen(true);
        }}
        onOrderFulfilled={() => {
          fetchAccount(token);
          handleNavigate('dashboard');
        }}
      />
    </div>
  );
}
