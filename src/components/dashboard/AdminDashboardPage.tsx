import React, { useEffect, useState } from 'react';
import { Shield } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { formatCurrency } from '../../lib/economics';
import type {
  AdminAuditLog,
  ContactInquiry,
  Course,
  DigitalProduct,
  OrderRecord,
  PlatformSettings,
  PortfolioItem,
  StudentCertificate,
  UserProfile,
} from '../../types/index';

interface AdminOverviewData {
  settings: PlatformSettings;
  users: Array<{
    id: string;
    email: string;
    displayName: string;
    role: string;
    balance: number;
    createdAt: string;
  }>;
  orders: OrderRecord[];
  products: DigitalProduct[];
  courses: Course[];
  portfolio: PortfolioItem[];
  certificates: StudentCertificate[];
  inquiries: ContactInquiry[];
  auditLogs: AdminAuditLog[];
}

interface AdminDashboardPageProps {
  user: UserProfile | null;
  token: string | null;
  onRequireAuth: () => void;
  onRefreshPublicData: () => void;
}

export function AdminDashboardPage({
  user,
  token,
  onRequireAuth,
  onRefreshPublicData,
}: AdminDashboardPageProps) {
  const [tab, setTab] = useState<'economics' | 'products' | 'courses' | 'portfolio' | 'users' | 'audit'>('economics');
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Economics form
  const [marginMultiplier, setMarginMultiplier] = useState('1.5');
  const [imageBaseCredits, setImageBaseCredits] = useState('4');
  const [videoPerSecondCredits, setVideoPerSecondCredits] = useState('6');
  const [ngnPerUsdRate, setNgnPerUsdRate] = useState('1600');
  const [freeStarterCredits, setFreeStarterCredits] = useState('30');

  // New Product form
  const [prodTitle, setProdTitle] = useState('');
  const [prodCategory, setProdCategory] = useState('AI Video & Cinematic Prompts');
  const [prodPriceUsd, setProdPriceUsd] = useState('19');
  const [prodPriceNgn, setProdPriceNgn] = useState('30400');
  const [prodDesc, setProdDesc] = useState('');
  const [prodFileBody, setProdFileBody] = useState('');

  // New Course form
  const [courseTitle, setCourseTitle] = useState('');
  const [courseLevel, setCourseLevel] = useState('Intermediate');
  const [courseDesc, setCourseDesc] = useState('');

  // New Portfolio form
  const [portTitle, setPortTitle] = useState('');
  const [portCategory, setPortCategory] = useState<'AI Video' | 'Prompt Workflows' | 'AI Projects' | 'CSAN Projects'>('AI Projects');
  const [portProvenance, setPortProvenance] = useState<'Founder Project' | 'Studio Experiment' | 'Concept Work'>('Founder Project');
  const [portSummary, setPortSummary] = useState('');

  // Credit Adjustment
  const [adjustUserId, setAdjustUserId] = useState('');
  const [adjustDelta, setAdjustDelta] = useState('20');
  const [adjustNote, setAdjustNote] = useState('');

  const loadAdmin = async () => {
    if (!token || user?.role !== 'admin') return;
    try {
      const res = await apiRequest<AdminOverviewData>('/api/admin/overview', { token });
      setData(res);
      setMarginMultiplier(String(res.settings.marginMultiplier));
      setImageBaseCredits(String(res.settings.imageBaseCredits));
      setVideoPerSecondCredits(String(res.settings.videoPerSecondCredits));
      setNgnPerUsdRate(String(res.settings.ngnPerUsdRate));
      setFreeStarterCredits(String(res.settings.freeStarterCredits));
      if (!adjustUserId && res.users.length > 0) setAdjustUserId(res.users[0].id);
    } catch {
      // handled
    }
  };

  useEffect(() => {
    loadAdmin();
  }, [token, user?.role]);

  if (!user || user.role !== 'admin' || !token) {
    return (
      <div className="bg-[#F8F6EF] min-h-screen py-20 px-4">
        <div className="max-w-lg mx-auto bg-white border border-[#6B5B4E]/20 rounded-sm p-10 text-center space-y-5">
          <Shield className="w-8 h-8 text-[#D4AF7C] mx-auto" />
          <h1 className="font-editorial text-3xl text-[#0E0E0E]">Founder Admin Console</h1>
          <p className="text-sm text-[#6B5B4E]">
            Server-verified administrator privileges are required to manage products, provider
            margins, courses, user credits, and audit logs.
          </p>
          <button
            type="button"
            onClick={onRequireAuth}
            className="px-6 py-3 text-xs font-medium tracking-wider uppercase bg-[#0E0E0E] text-[#F8F6EF] rounded-sm"
          >
            Verify Founder Admin Access
          </button>
        </div>
      </div>
    );
  }

  const handleSaveEconomics = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/api/admin/settings', {
      method: 'PATCH',
      token,
      body: {
        marginMultiplier: Number(marginMultiplier),
        imageBaseCredits: Number(imageBaseCredits),
        videoPerSecondCredits: Number(videoPerSecondCredits),
        ngnPerUsdRate: Number(ngnPerUsdRate),
        freeStarterCredits: Number(freeStarterCredits),
      },
    });
    setNotice('Platform pricing margins and credit settings updated.');
    await Promise.all([loadAdmin(), onRefreshPublicData()]);
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/api/admin/products', {
      method: 'POST',
      token,
      body: {
        title: prodTitle,
        category: prodCategory,
        priceUsd: Number(prodPriceUsd),
        priceNgn: Number(prodPriceNgn),
        description: prodDesc,
        fileBody: prodFileBody,
      },
    });
    setProdTitle('');
    setProdDesc('');
    setProdFileBody('');
    setNotice('Digital product created and published to Marketplace.');
    await Promise.all([loadAdmin(), onRefreshPublicData()]);
  };

  const handleToggleProductStatus = async (p: DigitalProduct) => {
    const next = p.status === 'published' ? 'archived' : 'published';
    await apiRequest(`/api/admin/products/${p.id}`, {
      method: 'PATCH',
      token,
      body: { status: next },
    });
    setNotice(`Product "${p.title}" set to ${next}.`);
    await Promise.all([loadAdmin(), onRefreshPublicData()]);
  };

  const handleCreateCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/api/admin/courses', {
      method: 'POST',
      token,
      body: { title: courseTitle, level: courseLevel, description: courseDesc },
    });
    setCourseTitle('');
    setCourseDesc('');
    setNotice('Course published to Learning Hub.');
    await Promise.all([loadAdmin(), onRefreshPublicData()]);
  };

  const handleCreatePortfolio = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/api/admin/portfolio', {
      method: 'POST',
      token,
      body: {
        title: portTitle,
        category: portCategory,
        provenance: portProvenance,
        summary: portSummary,
      },
    });
    setPortTitle('');
    setPortSummary('');
    setNotice('Portfolio record published.');
    await Promise.all([loadAdmin(), onRefreshPublicData()]);
  };

  const handleAdjustCredits = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/api/admin/credits/adjust', {
      method: 'POST',
      token,
      body: {
        targetUserId: adjustUserId,
        delta: Number(adjustDelta),
        note: adjustNote,
      },
    });
    setAdjustNote('');
    setNotice('User credit balance adjusted and recorded in immutable ledger.');
    await loadAdmin();
  };

  const handleReviewInquiry = async (id: string) => {
    await apiRequest(`/api/admin/inquiries/${id}`, { method: 'PATCH', token });
    await loadAdmin();
  };

  return (
    <div className="bg-[#F8F6EF] text-[#0E0E0E] min-h-screen">
      <section className="bg-[#0E0E0E] text-[#F8F6EF] border-b border-[#D4AF7C]/20 py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div>
            <p className="text-xs tracking-[0.2em] uppercase text-[#D4AF7C]">
              Administrative Management
            </p>
            <h1 className="font-editorial text-3xl sm:text-4xl mt-1">T.AI STUDIO Admin Console</h1>
          </div>
          <div className="flex flex-wrap gap-2">
            {[
              { id: 'economics', label: 'Economics' },
              { id: 'products', label: 'Products' },
              { id: 'courses', label: 'Courses' },
              { id: 'portfolio', label: 'Portfolio' },
              { id: 'users', label: 'Users & Credits' },
              { id: 'audit', label: 'Inquiries & Audit' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as typeof tab)}
                className={`px-3.5 py-2 text-xs font-medium rounded-sm transition-colors whitespace-nowrap ${
                  tab === item.id
                    ? 'bg-[#D4AF7C] text-[#0E0E0E]'
                    : 'bg-[#161513] text-[#F8F6EF]/75 border border-white/10 hover:text-[#F8F6EF]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
        {notice && (
          <div className="p-3.5 text-xs bg-[#16A34A]/10 border border-[#16A34A]/30 text-[#15803D] rounded-sm flex items-center justify-between">
            <span>{notice}</span>
            <button type="button" onClick={() => setNotice(null)} className="underline">
              Dismiss
            </button>
          </div>
        )}

        {data && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-5 bg-white border border-[#6B5B4E]/20 rounded-sm">
              <p className="text-xs uppercase text-[#6B5B4E]">Registered Accounts</p>
              <p className="font-mono text-2xl tabular-nums mt-1">{data.users.length}</p>
            </div>
            <div className="p-5 bg-white border border-[#6B5B4E]/20 rounded-sm">
              <p className="text-xs uppercase text-[#6B5B4E]">Marketplace Orders</p>
              <p className="font-mono text-2xl tabular-nums mt-1">{data.orders.length}</p>
            </div>
            <div className="p-5 bg-white border border-[#6B5B4E]/20 rounded-sm">
              <p className="text-xs uppercase text-[#6B5B4E]">Issued Certificates</p>
              <p className="font-mono text-2xl tabular-nums mt-1">{data.certificates.length}</p>
            </div>
            <div className="p-5 bg-white border border-[#6B5B4E]/20 rounded-sm">
              <p className="text-xs uppercase text-[#6B5B4E]">Open Inquiries</p>
              <p className="font-mono text-2xl tabular-nums mt-1">
                {data.inquiries.filter((i) => i.status === 'new').length}
              </p>
            </div>
          </div>
        )}

        {tab === 'economics' && (
          <form
            onSubmit={handleSaveEconomics}
            className="max-w-2xl bg-white border border-[#6B5B4E]/20 rounded-sm p-6 space-y-5"
          >
            <h2 className="font-editorial text-2xl">AI Credit Margins & Currency Configuration</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="adm-margin" className="block text-xs text-[#6B5B4E] mb-1">
                  Provider Margin Multiplier (e.g. 1.5 = 50% margin)
                </label>
                <input
                  id="adm-margin"
                  type="number"
                  step="0.1"
                  min="1"
                  value={marginMultiplier}
                  onChange={(e) => setMarginMultiplier(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-[#6B5B4E]/30 rounded-sm"
                />
              </div>
              <div>
                <label htmlFor="adm-img-cr" className="block text-xs text-[#6B5B4E] mb-1">
                  Image Base Credits
                </label>
                <input
                  id="adm-img-cr"
                  type="number"
                  min="1"
                  value={imageBaseCredits}
                  onChange={(e) => setImageBaseCredits(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-[#6B5B4E]/30 rounded-sm"
                />
              </div>
              <div>
                <label htmlFor="adm-vid-cr" className="block text-xs text-[#6B5B4E] mb-1">
                  Video Credits per Second
                </label>
                <input
                  id="adm-vid-cr"
                  type="number"
                  min="1"
                  value={videoPerSecondCredits}
                  onChange={(e) => setVideoPerSecondCredits(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-[#6B5B4E]/30 rounded-sm"
                />
              </div>
              <div>
                <label htmlFor="adm-rate" className="block text-xs text-[#6B5B4E] mb-1">
                  NGN per $1 Reference Rate
                </label>
                <input
                  id="adm-rate"
                  type="number"
                  min="100"
                  value={ngnPerUsdRate}
                  onChange={(e) => setNgnPerUsdRate(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-[#6B5B4E]/30 rounded-sm"
                />
              </div>
              <div>
                <label htmlFor="adm-free" className="block text-xs text-[#6B5B4E] mb-1">
                  Free Signup Starter Credits
                </label>
                <input
                  id="adm-free"
                  type="number"
                  min="0"
                  value={freeStarterCredits}
                  onChange={(e) => setFreeStarterCredits(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-[#6B5B4E]/30 rounded-sm"
                />
              </div>
            </div>
            <button
              type="submit"
              className="px-5 py-2.5 text-xs font-medium tracking-wider uppercase bg-[#0E0E0E] text-[#F8F6EF] rounded-sm"
            >
              Save Economics Settings
            </button>
          </form>
        )}

        {tab === 'products' && data && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <form
              onSubmit={handleCreateProduct}
              className="lg:col-span-5 bg-white border border-[#6B5B4E]/20 rounded-sm p-6 space-y-4 h-fit"
            >
              <h2 className="font-editorial text-2xl">Add Digital Product</h2>
              <div>
                <label htmlFor="adm-prod-title" className="block text-xs text-[#6B5B4E] mb-1">
                  Title
                </label>
                <input
                  id="adm-prod-title"
                  type="text"
                  required
                  value={prodTitle}
                  onChange={(e) => setProdTitle(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#6B5B4E]/30 rounded-sm"
                />
              </div>
              <div>
                <label htmlFor="adm-prod-cat" className="block text-xs text-[#6B5B4E] mb-1">
                  Category
                </label>
                <select
                  id="adm-prod-cat"
                  value={prodCategory}
                  onChange={(e) => setProdCategory(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#6B5B4E]/30 rounded-sm bg-white"
                >
                  <option>AI Video & Cinematic Prompts</option>
                  <option>AI Creative Workflows</option>
                  <option>Digital Guides & Playbooks</option>
                  <option>Content Creation Resources</option>
                  <option>Practical AI Tools & Templates</option>
                  <option>E-books</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="adm-prod-usd" className="block text-xs text-[#6B5B4E] mb-1">
                    Price (USD)
                  </label>
                  <input
                    id="adm-prod-usd"
                    type="number"
                    step="0.01"
                    value={prodPriceUsd}
                    onChange={(e) => setProdPriceUsd(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-[#6B5B4E]/30 rounded-sm"
                  />
                </div>
                <div>
                  <label htmlFor="adm-prod-ngn" className="block text-xs text-[#6B5B4E] mb-1">
                    Price (NGN)
                  </label>
                  <input
                    id="adm-prod-ngn"
                    type="number"
                    value={prodPriceNgn}
                    onChange={(e) => setProdPriceNgn(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-[#6B5B4E]/30 rounded-sm"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="adm-prod-desc" className="block text-xs text-[#6B5B4E] mb-1">
                  Description
                </label>
                <textarea
                  id="adm-prod-desc"
                  rows={2}
                  value={prodDesc}
                  onChange={(e) => setProdDesc(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#6B5B4E]/30 rounded-sm"
                />
              </div>
              <div>
                <label htmlFor="adm-prod-body" className="block text-xs text-[#6B5B4E] mb-1">
                  Downloadable File Contents (Markdown)
                </label>
                <textarea
                  id="adm-prod-body"
                  rows={3}
                  value={prodFileBody}
                  onChange={(e) => setProdFileBody(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono border border-[#6B5B4E]/30 rounded-sm"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 text-xs font-medium tracking-wider uppercase bg-[#0E0E0E] text-[#F8F6EF] rounded-sm"
              >
                Publish Product
              </button>
            </form>

            <div className="lg:col-span-7 bg-white border border-[#6B5B4E]/20 rounded-sm overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F8F6EF] border-b border-[#6B5B4E]/20 text-[#6B5B4E]">
                  <tr>
                    <th className="py-3 px-4">Product</th>
                    <th className="py-3 px-4">Price</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#6B5B4E]/15">
                  {data.products.map((p) => (
                    <tr key={p.id}>
                      <td className="py-3 px-4 font-medium">{p.title}</td>
                      <td className="py-3 px-4 font-mono tabular-nums">
                        {formatCurrency(p.priceUsd, 'USD')} · {formatCurrency(p.priceNgn, 'NGN')}
                      </td>
                      <td className="py-3 px-4 font-mono">{p.status}</td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleToggleProductStatus(p)}
                          className="underline text-[#0E0E0E]"
                        >
                          {p.status === 'published' ? 'Archive' : 'Publish'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'courses' && data && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <form
              onSubmit={handleCreateCourse}
              className="lg:col-span-5 bg-white border border-[#6B5B4E]/20 rounded-sm p-6 space-y-4 h-fit"
            >
              <h2 className="font-editorial text-2xl">Add Learning Hub Course</h2>
              <div>
                <label htmlFor="adm-course-title" className="block text-xs text-[#6B5B4E] mb-1">
                  Course Title
                </label>
                <input
                  id="adm-course-title"
                  type="text"
                  required
                  value={courseTitle}
                  onChange={(e) => setCourseTitle(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#6B5B4E]/30 rounded-sm"
                />
              </div>
              <div>
                <label htmlFor="adm-course-lvl" className="block text-xs text-[#6B5B4E] mb-1">
                  Level
                </label>
                <select
                  id="adm-course-lvl"
                  value={courseLevel}
                  onChange={(e) => setCourseLevel(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#6B5B4E]/30 rounded-sm bg-white"
                >
                  <option>Beginner Friendly</option>
                  <option>Intermediate</option>
                  <option>All Levels</option>
                </select>
              </div>
              <div>
                <label htmlFor="adm-course-desc" className="block text-xs text-[#6B5B4E] mb-1">
                  Summary
                </label>
                <textarea
                  id="adm-course-desc"
                  rows={3}
                  value={courseDesc}
                  onChange={(e) => setCourseDesc(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#6B5B4E]/30 rounded-sm"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 text-xs font-medium tracking-wider uppercase bg-[#0E0E0E] text-[#F8F6EF] rounded-sm"
              >
                Create Course
              </button>
            </form>

            <div className="lg:col-span-7 space-y-4">
              {data.courses.map((c) => (
                <div key={c.id} className="p-5 bg-white border border-[#6B5B4E]/20 rounded-sm">
                  <p className="text-xs text-[#6B5B4E]">{c.level} · {c.status}</p>
                  <h3 className="font-editorial text-xl mt-1">{c.title}</h3>
                  <p className="text-xs text-[#6B5B4E] mt-1">{c.subtitle}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'portfolio' && data && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <form
              onSubmit={handleCreatePortfolio}
              className="lg:col-span-5 bg-white border border-[#6B5B4E]/20 rounded-sm p-6 space-y-4 h-fit"
            >
              <h2 className="font-editorial text-2xl">Add Portfolio Entry</h2>
              <div>
                <label htmlFor="adm-port-title" className="block text-xs text-[#6B5B4E] mb-1">
                  Title
                </label>
                <input
                  id="adm-port-title"
                  type="text"
                  required
                  value={portTitle}
                  onChange={(e) => setPortTitle(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#6B5B4E]/30 rounded-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="adm-port-cat" className="block text-xs text-[#6B5B4E] mb-1">
                    Category
                  </label>
                  <select
                    id="adm-port-cat"
                    value={portCategory}
                    onChange={(e) => setPortCategory(e.target.value as typeof portCategory)}
                    className="w-full px-3 py-2 text-xs border border-[#6B5B4E]/30 rounded-sm bg-white"
                  >
                    <option>AI Video</option>
                    <option>Prompt Workflows</option>
                    <option>AI Projects</option>
                    <option>CSAN Projects</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="adm-port-prov" className="block text-xs text-[#6B5B4E] mb-1">
                    Provenance
                  </label>
                  <select
                    id="adm-port-prov"
                    value={portProvenance}
                    onChange={(e) => setPortProvenance(e.target.value as typeof portProvenance)}
                    className="w-full px-3 py-2 text-xs border border-[#6B5B4E]/30 rounded-sm bg-white"
                  >
                    <option>Founder Project</option>
                    <option>Studio Experiment</option>
                    <option>Concept Work</option>
                  </select>
                </div>
              </div>
              <div>
                <label htmlFor="adm-port-sum" className="block text-xs text-[#6B5B4E] mb-1">
                  Context Note
                </label>
                <textarea
                  id="adm-port-sum"
                  rows={3}
                  value={portSummary}
                  onChange={(e) => setPortSummary(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#6B5B4E]/30 rounded-sm"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 text-xs font-medium tracking-wider uppercase bg-[#0E0E0E] text-[#F8F6EF] rounded-sm"
              >
                Publish Portfolio Item
              </button>
            </form>

            <div className="lg:col-span-7 space-y-3">
              {data.portfolio.map((item) => (
                <div key={item.id} className="p-5 bg-white border border-[#6B5B4E]/20 rounded-sm">
                  <p className="text-xs text-[#6B5B4E]">
                    {item.category} · {item.provenance}
                  </p>
                  <h3 className="font-editorial text-xl mt-1">{item.title}</h3>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'users' && data && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <form
              onSubmit={handleAdjustCredits}
              className="lg:col-span-4 bg-white border border-[#6B5B4E]/20 rounded-sm p-6 space-y-4 h-fit"
            >
              <h2 className="font-editorial text-2xl">Adjust User Credits</h2>
              <div>
                <label htmlFor="adm-cr-user" className="block text-xs text-[#6B5B4E] mb-1">
                  Account
                </label>
                <select
                  id="adm-cr-user"
                  value={adjustUserId}
                  onChange={(e) => setAdjustUserId(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-[#6B5B4E]/30 rounded-sm bg-white"
                >
                  {data.users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.email} ({u.balance} cr)
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="adm-cr-delta" className="block text-xs text-[#6B5B4E] mb-1">
                  Credit Delta (positive or negative)
                </label>
                <input
                  id="adm-cr-delta"
                  type="number"
                  required
                  value={adjustDelta}
                  onChange={(e) => setAdjustDelta(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-[#6B5B4E]/30 rounded-sm"
                />
              </div>
              <div>
                <label htmlFor="adm-cr-note" className="block text-xs text-[#6B5B4E] mb-1">
                  Audit Reason
                </label>
                <input
                  id="adm-cr-note"
                  type="text"
                  value={adjustNote}
                  onChange={(e) => setAdjustNote(e.target.value)}
                  placeholder="e.g. Scholarship studio grant"
                  className="w-full px-3 py-2 text-sm border border-[#6B5B4E]/30 rounded-sm"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 text-xs font-medium tracking-wider uppercase bg-[#0E0E0E] text-[#F8F6EF] rounded-sm"
              >
                Apply Credit Adjustment
              </button>
            </form>

            <div className="lg:col-span-8 bg-white border border-[#6B5B4E]/20 rounded-sm overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F8F6EF] border-b border-[#6B5B4E]/20 text-[#6B5B4E]">
                  <tr>
                    <th className="py-3 px-4">Member</th>
                    <th className="py-3 px-4">Email</th>
                    <th className="py-3 px-4">Role</th>
                    <th className="py-3 px-4 text-right">Credits</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#6B5B4E]/15">
                  {data.users.map((u) => (
                    <tr key={u.id}>
                      <td className="py-3 px-4 font-medium">{u.displayName}</td>
                      <td className="py-3 px-4 font-mono">{u.email}</td>
                      <td className="py-3 px-4 font-mono">{u.role}</td>
                      <td className="py-3 px-4 font-mono tabular-nums text-right">{u.balance}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'audit' && data && (
          <div className="space-y-8">
            <div className="space-y-3">
              <h2 className="font-editorial text-2xl">Contact Inquiries</h2>
              <div className="bg-white border border-[#6B5B4E]/20 rounded-sm divide-y divide-[#6B5B4E]/15">
                {data.inquiries.length === 0 ? (
                  <p className="p-6 text-sm text-[#6B5B4E]">No contact inquiries yet.</p>
                ) : (
                  data.inquiries.map((inq) => (
                    <div key={inq.id} className="p-5 flex items-start justify-between gap-4 text-xs">
                      <div className="space-y-1">
                        <p className="font-medium text-sm">
                          {inq.name} ({inq.email}) · {inq.inquiryType}
                        </p>
                        <p className="text-[#6B5B4E]">{inq.message}</p>
                      </div>
                      {inq.status === 'new' ? (
                        <button
                          type="button"
                          onClick={() => handleReviewInquiry(inq.id)}
                          className="px-3 py-1.5 border border-[#0E0E0E] rounded-sm shrink-0"
                        >
                          Mark Reviewed
                        </button>
                      ) : (
                        <span className="font-mono text-[#16A34A]">Reviewed</span>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="space-y-3">
              <h2 className="font-editorial text-2xl">Admin Audit Log</h2>
              <div className="bg-white border border-[#6B5B4E]/20 rounded-sm overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F8F6EF] border-b border-[#6B5B4E]/20 text-[#6B5B4E]">
                    <tr>
                      <th className="py-3 px-4">Action</th>
                      <th className="py-3 px-4">Actor</th>
                      <th className="py-3 px-4">Details</th>
                      <th className="py-3 px-4 text-right">Timestamp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#6B5B4E]/15">
                    {data.auditLogs.map((log) => (
                      <tr key={log.id}>
                        <td className="py-3 px-4 font-mono">{log.action}</td>
                        <td className="py-3 px-4 font-mono">{log.actorEmail}</td>
                        <td className="py-3 px-4">{log.details}</td>
                        <td className="py-3 px-4 font-mono text-right">{log.createdAt}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
