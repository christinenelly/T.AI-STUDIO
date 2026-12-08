import React, { useEffect, useState } from 'react';
import { Award, Coins, Download, FolderPlus, Layers, Package, Trash2, UserCheck } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { formatCurrency } from '../../lib/economics';
import type {
  Course,
  CreativeProject,
  CreditAccount,
  CreditTransaction,
  DigitalProduct,
  OrderRecord,
  StudentCertificate,
  UserProfile,
} from '../../types/index';
import type { PageId } from '../layout/SiteHeader';

interface UserDashboardPageProps {
  user: UserProfile | null;
  token: string | null;
  credits: CreditAccount | null;
  products: DigitalProduct[];
  entitledIds: string[];
  courses: Course[];
  onRequireAuth: () => void;
  onDownloadProduct: (productId: string) => void;
  onRefreshAccount: () => void;
  onNavigate: (page: PageId) => void;
}

export function UserDashboardPage({
  user,
  token,
  credits,
  products,
  entitledIds,
  courses,
  onRequireAuth,
  onDownloadProduct,
  onRefreshAccount,
  onNavigate,
}: UserDashboardPageProps) {
  const [tab, setTab] = useState<'overview' | 'projects' | 'library' | 'certificates' | 'credits' | 'account'>('overview');
  const [projects, setProjects] = useState<CreativeProject[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [transactions, setTransactions] = useState<CreditTransaction[]>([]);
  const [certificates, setCertificates] = useState<StudentCertificate[]>([]);

  const [newProjTitle, setNewProjTitle] = useState('');
  const [newProjDesc, setNewProjDesc] = useState('');
  const [newProjCategory, setNewProjCategory] = useState('AI Creative Project');
  const [displayNameInput, setDisplayNameInput] = useState(user?.displayName || '');
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadDashboard = async () => {
    if (!token) return;
    try {
      const [projRes, ordRes, credRes, certRes] = await Promise.all([
        apiRequest<{ projects: CreativeProject[] }>('/api/projects', { token }),
        apiRequest<{ orders: OrderRecord[] }>('/api/orders', { token }),
        apiRequest<{ account: CreditAccount; transactions: CreditTransaction[] }>('/api/credits', {
          token,
        }),
        apiRequest<{ certificates: StudentCertificate[] }>('/api/certificates/mine', { token }),
      ]);
      setProjects(projRes.projects);
      setOrders(ordRes.orders);
      setTransactions(credRes.transactions);
      setCertificates(certRes.certificates);
    } catch {
      // handled
    }
  };

  useEffect(() => {
    loadDashboard();
    if (user) setDisplayNameInput(user.displayName);
  }, [token, user]);

  if (!user || !token) {
    return (
      <div className="bg-[#F8F6EF] min-h-screen py-20 px-4">
        <div className="max-w-lg mx-auto bg-white border border-[#6B5B4E]/20 rounded-sm p-10 text-center space-y-5">
          <h1 className="font-editorial text-3xl text-[#0E0E0E]">Member Dashboard</h1>
          <p className="text-sm text-[#6B5B4E]">
            Sign in or create an account to access your saved creative projects, digital
            downloads, learning certificates, and credit ledger.
          </p>
          <button
            type="button"
            onClick={onRequireAuth}
            className="px-6 py-3 text-xs font-medium tracking-wider uppercase bg-[#0E0E0E] text-[#F8F6EF] rounded-sm"
          >
            Sign in / Create Account
          </button>
        </div>
      </div>
    );
  }

  const ownedProducts = products.filter((p) => entitledIds.includes(p.id));

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProjTitle.trim()) return;
    const res = await apiRequest<{ project: CreativeProject }>('/api/projects', {
      method: 'POST',
      token,
      body: { title: newProjTitle, description: newProjDesc, category: newProjCategory },
    });
    setProjects((prev) => [res.project, ...prev]);
    setNewProjTitle('');
    setNewProjDesc('');
    setFeedback(`Created project "${res.project.title}".`);
  };

  const handleDeleteProject = async (id: string) => {
    await apiRequest(`/api/projects/${id}`, { method: 'DELETE', token });
    setProjects((prev) => prev.filter((p) => p.id !== id));
  };

  const handleTopUp = async (amount: number) => {
    await apiRequest('/api/credits/topup', {
      method: 'POST',
      token,
      body: { credits: amount },
    });
    setFeedback(`Added +${amount} sandbox studio credits to your account.`);
    await Promise.all([loadDashboard(), onRefreshAccount()]);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/api/auth/profile', {
      method: 'PATCH',
      token,
      body: { displayName: displayNameInput },
    });
    setFeedback('Display name updated.');
    await onRefreshAccount();
  };

  return (
    <div className="bg-[#F8F6EF] text-[#0E0E0E] min-h-screen">
      <section className="bg-[#0E0E0E] text-[#F8F6EF] border-b border-[#D4AF7C]/20 py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div>
            <p className="text-xs tracking-[0.2em] uppercase text-[#D4AF7C]">Customer Workspace</p>
            <h1 className="font-editorial text-3xl sm:text-4xl mt-1">{user.displayName}</h1>
            <p className="text-xs text-[#F8F6EF]/65 mt-1 font-mono">
              {user.email} · Role: {user.role}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {[
              { id: 'overview', label: 'Overview' },
              { id: 'projects', label: 'Projects' },
              { id: 'library', label: 'Library & Orders' },
              { id: 'certificates', label: 'Certificates' },
              { id: 'credits', label: 'Credits' },
              { id: 'account', label: 'Account' },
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
        {feedback && (
          <div className="p-3.5 text-xs bg-[#16A34A]/10 border border-[#16A34A]/30 text-[#15803D] rounded-sm flex items-center justify-between">
            <span>{feedback}</span>
            <button type="button" onClick={() => setFeedback(null)} className="underline">
              Dismiss
            </button>
          </div>
        )}

        {tab === 'overview' && (
          <div className="space-y-8">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              <div className="p-6 bg-white border border-[#6B5B4E]/20 rounded-sm space-y-2">
                <Coins className="w-4 h-4 text-[#D4AF7C]" />
                <p className="text-xs uppercase tracking-wider text-[#6B5B4E]">Studio Credits</p>
                <p className="font-mono text-3xl tabular-nums">{credits?.balance ?? 0}</p>
              </div>
              <div className="p-6 bg-white border border-[#6B5B4E]/20 rounded-sm space-y-2">
                <Layers className="w-4 h-4 text-[#D4AF7C]" />
                <p className="text-xs uppercase tracking-wider text-[#6B5B4E]">Saved Projects</p>
                <p className="font-mono text-3xl tabular-nums">{projects.length}</p>
              </div>
              <div className="p-6 bg-white border border-[#6B5B4E]/20 rounded-sm space-y-2">
                <Package className="w-4 h-4 text-[#D4AF7C]" />
                <p className="text-xs uppercase tracking-wider text-[#6B5B4E]">Owned Resources</p>
                <p className="font-mono text-3xl tabular-nums">{ownedProducts.length}</p>
              </div>
              <div className="p-6 bg-white border border-[#6B5B4E]/20 rounded-sm space-y-2">
                <Award className="w-4 h-4 text-[#D4AF7C]" />
                <p className="text-xs uppercase tracking-wider text-[#6B5B4E]">Certificates</p>
                <p className="font-mono text-3xl tabular-nums">{certificates.length}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="p-6 bg-white border border-[#6B5B4E]/20 rounded-sm space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-editorial text-xl">Quick Actions</h2>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => onNavigate('studio')}
                    className="p-4 text-left bg-[#0E0E0E] text-[#F8F6EF] rounded-sm hover:bg-[#0E0E0E]/90"
                  >
                    <p className="text-xs uppercase tracking-wider text-[#D4AF7C]">Create</p>
                    <p className="font-editorial text-lg mt-1">Open AI Studio</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('learn')}
                    className="p-4 text-left bg-[#F8F6EF] border border-[#6B5B4E]/25 rounded-sm hover:border-[#0E0E0E]"
                  >
                    <p className="text-xs uppercase tracking-wider text-[#6B5B4E]">Learn</p>
                    <p className="font-editorial text-lg mt-1">
                      Resume Courses ({courses.length})
                    </p>
                  </button>
                </div>
              </div>

              <div className="p-6 bg-white border border-[#6B5B4E]/20 rounded-sm space-y-3">
                <h2 className="font-editorial text-xl">Recent Credit Activity</h2>
                {transactions.length === 0 ? (
                  <p className="text-xs text-[#6B5B4E]">No transactions recorded yet.</p>
                ) : (
                  <ul className="divide-y divide-[#6B5B4E]/15 text-xs">
                    {transactions.slice(0, 4).map((t) => (
                      <li key={t.id} className="py-2.5 flex items-center justify-between gap-3">
                        <span className="truncate text-[#6B5B4E]">{t.note}</span>
                        <span className="font-mono tabular-nums font-medium shrink-0">
                          {t.amount > 0 ? `+${t.amount}` : t.amount}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        )}

        {tab === 'projects' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <form
              onSubmit={handleCreateProject}
              className="lg:col-span-4 bg-white border border-[#6B5B4E]/20 rounded-sm p-6 space-y-4 h-fit"
            >
              <div className="flex items-center gap-2">
                <FolderPlus className="w-4 h-4 text-[#D4AF7C]" />
                <h2 className="font-editorial text-xl">New Creative Project</h2>
              </div>
              <div>
                <label htmlFor="proj-title" className="block text-xs text-[#6B5B4E] mb-1">
                  Project Title
                </label>
                <input
                  id="proj-title"
                  type="text"
                  required
                  value={newProjTitle}
                  onChange={(e) => setNewProjTitle(e.target.value)}
                  placeholder="e.g. Autumn Editorial Campaign"
                  className="w-full px-3 py-2 text-sm border border-[#6B5B4E]/30 rounded-sm"
                />
              </div>
              <div>
                <label htmlFor="proj-cat" className="block text-xs text-[#6B5B4E] mb-1">
                  Category
                </label>
                <select
                  id="proj-cat"
                  value={newProjCategory}
                  onChange={(e) => setNewProjCategory(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#6B5B4E]/30 rounded-sm bg-white"
                >
                  <option>AI Creative Project</option>
                  <option>AI Video Campaign</option>
                  <option>Digital Product Launch</option>
                  <option>Course Practice</option>
                </select>
              </div>
              <div>
                <label htmlFor="proj-desc" className="block text-xs text-[#6B5B4E] mb-1">
                  Creative Brief
                </label>
                <textarea
                  id="proj-desc"
                  rows={3}
                  value={newProjDesc}
                  onChange={(e) => setNewProjDesc(e.target.value)}
                  placeholder="Optional context shared with the AI Assistant when permitted..."
                  className="w-full px-3 py-2 text-sm border border-[#6B5B4E]/30 rounded-sm"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 text-xs font-medium tracking-wider uppercase bg-[#0E0E0E] text-[#F8F6EF] rounded-sm"
              >
                Create Project
              </button>
            </form>

            <div className="lg:col-span-8 space-y-4">
              {projects.length === 0 ? (
                <div className="p-10 bg-white border border-[#6B5B4E]/20 rounded-sm text-center text-sm text-[#6B5B4E]">
                  No creative projects saved yet.
                </div>
              ) : (
                projects.map((p) => (
                  <div
                    key={p.id}
                    className="p-6 bg-white border border-[#6B5B4E]/20 rounded-sm flex items-start justify-between gap-4"
                  >
                    <div className="space-y-1.5">
                      <p className="text-[11px] uppercase tracking-wider text-[#6B5B4E]">
                        {p.category} · {p.assetCount ?? 0} asset(s)
                      </p>
                      <h3 className="font-editorial text-xl">{p.title}</h3>
                      {p.description && <p className="text-sm text-[#6B5B4E]">{p.description}</p>}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteProject(p.id)}
                      aria-label={`Delete project ${p.title}`}
                      className="p-2 text-[#6B5B4E] hover:text-[#DC2626]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {tab === 'library' && (
          <div className="space-y-10">
            <div className="space-y-4">
              <h2 className="font-editorial text-2xl">Purchased Digital Downloads</h2>
              {ownedProducts.length === 0 ? (
                <div className="p-8 bg-white border border-[#6B5B4E]/20 rounded-sm text-sm text-[#6B5B4E] flex items-center justify-between gap-4">
                  <span>You have not purchased any digital resources yet.</span>
                  <button
                    type="button"
                    onClick={() => onNavigate('marketplace')}
                    className="px-4 py-2 text-xs uppercase tracking-wider bg-[#0E0E0E] text-[#F8F6EF] rounded-sm"
                  >
                    Browse Marketplace
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {ownedProducts.map((p) => (
                    <div
                      key={p.id}
                      className="p-5 bg-white border border-[#6B5B4E]/20 rounded-sm flex items-center justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <p className="text-[11px] uppercase tracking-wider text-[#6B5B4E]">
                          {p.format}
                        </p>
                        <h3 className="font-editorial text-lg">{p.title}</h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDownloadProduct(p.id)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium tracking-wider uppercase bg-[#0E0E0E] text-[#F8F6EF] rounded-sm shrink-0"
                      >
                        <Download className="w-3.5 h-3.5 text-[#D4AF7C]" />
                        Download
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-4">
              <h2 className="font-editorial text-2xl">Order History</h2>
              {orders.length === 0 ? (
                <p className="text-sm text-[#6B5B4E]">No orders placed yet.</p>
              ) : (
                <div className="bg-white border border-[#6B5B4E]/20 rounded-sm overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#F8F6EF] border-b border-[#6B5B4E]/20 text-[#6B5B4E]">
                      <tr>
                        <th className="py-3 px-4 font-medium">Reference</th>
                        <th className="py-3 px-4 font-medium">Items</th>
                        <th className="py-3 px-4 font-medium">Gateway</th>
                        <th className="py-3 px-4 font-medium">Status</th>
                        <th className="py-3 px-4 font-medium text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#6B5B4E]/15">
                      {orders.map((o) => (
                        <tr key={o.id}>
                          <td className="py-3 px-4 font-mono">{o.providerReference}</td>
                          <td className="py-3 px-4">
                            {o.items.map((i) => i.titleSnapshot).join(', ')}
                          </td>
                          <td className="py-3 px-4 font-mono">{o.paymentProvider}</td>
                          <td className="py-3 px-4">{o.paymentStatus}</td>
                          <td className="py-3 px-4 font-mono tabular-nums text-right">
                            {formatCurrency(o.totalAmount, o.currency)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'certificates' && (
          <div className="space-y-4">
            <h2 className="font-editorial text-2xl">Earned Student Certificates</h2>
            {certificates.length === 0 ? (
              <div className="p-8 bg-white border border-[#6B5B4E]/20 rounded-sm text-sm text-[#6B5B4E] flex items-center justify-between gap-4">
                <span>Complete all lessons in any Learning Hub course to earn a certificate.</span>
                <button
                  type="button"
                  onClick={() => onNavigate('learn')}
                  className="px-4 py-2 text-xs uppercase tracking-wider bg-[#0E0E0E] text-[#F8F6EF] rounded-sm"
                >
                  Open Learning Hub
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {certificates.map((cert) => (
                  <div
                    key={cert.id}
                    className="p-6 bg-[#0E0E0E] text-[#F8F6EF] border border-[#D4AF7C] rounded-sm space-y-3"
                  >
                    <p className="text-[11px] uppercase tracking-[0.2em] text-[#D4AF7C]">
                      T.AI STUDIO · Verified Credential
                    </p>
                    <h3 className="font-editorial text-2xl">{cert.courseTitle}</h3>
                    <p className="text-sm text-[#F8F6EF]/80">Awarded to {cert.learnerName}</p>
                    <div className="pt-3 border-t border-white/10 flex items-center justify-between text-xs font-mono text-[#F8F6EF]/65">
                      <span>{cert.certificateCode}</span>
                      <span>{new Date(cert.issuedAt).toLocaleDateString()}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'credits' && (
          <div className="space-y-8">
            <div className="p-6 bg-white border border-[#6B5B4E]/20 rounded-sm flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div>
                <p className="text-xs uppercase tracking-wider text-[#6B5B4E]">
                  Available Balance
                </p>
                <p className="font-mono text-4xl tabular-nums mt-1">{credits?.balance ?? 0} credits</p>
              </div>
              <div className="flex flex-wrap gap-3">
                {[25, 60, 150].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => handleTopUp(amt)}
                    className="px-4 py-2.5 text-xs font-medium tracking-wider uppercase border border-[#0E0E0E] rounded-sm hover:bg-[#0E0E0E] hover:text-[#F8F6EF] transition-colors"
                  >
                    + {amt} Sandbox Credits
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-white border border-[#6B5B4E]/20 rounded-sm overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F8F6EF] border-b border-[#6B5B4E]/20 text-[#6B5B4E]">
                  <tr>
                    <th className="py-3 px-4 font-medium">Type</th>
                    <th className="py-3 px-4 font-medium">Description</th>
                    <th className="py-3 px-4 font-medium text-right">Delta</th>
                    <th className="py-3 px-4 font-medium text-right">Balance After</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#6B5B4E]/15">
                  {transactions.map((t) => (
                    <tr key={t.id}>
                      <td className="py-3 px-4 font-mono uppercase">{t.txType}</td>
                      <td className="py-3 px-4">{t.note}</td>
                      <td className="py-3 px-4 font-mono tabular-nums text-right">
                        {t.amount > 0 ? `+${t.amount}` : t.amount}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-right">
                        {t.balanceAfter}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'account' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <form
              onSubmit={handleSaveProfile}
              className="p-6 bg-white border border-[#6B5B4E]/20 rounded-sm space-y-4"
            >
              <h2 className="font-editorial text-2xl">Profile Settings</h2>
              <div>
                <label htmlFor="acct-name" className="block text-xs text-[#6B5B4E] mb-1">
                  Display Name (used on Student Certificates)
                </label>
                <input
                  id="acct-name"
                  type="text"
                  required
                  value={displayNameInput}
                  onChange={(e) => setDisplayNameInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-[#6B5B4E]/30 rounded-sm"
                />
              </div>
              <button
                type="submit"
                className="px-5 py-2.5 text-xs font-medium tracking-wider uppercase bg-[#0E0E0E] text-[#F8F6EF] rounded-sm"
              >
                Save Changes
              </button>
            </form>

            <div className="p-6 bg-white border border-[#6B5B4E]/20 rounded-sm space-y-4">
              <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-[#6B5B4E]">
                <UserCheck className="w-4 h-4 text-[#D4AF7C]" />
                Founder Admin Elevation
              </div>
              <p className="text-sm text-[#6B5B4E] leading-relaxed">
                Platform administrators can manage products, pricing margins, courses, portfolio
                slots, and user credits.
              </p>
              <button
                type="button"
                onClick={onRequireAuth}
                className="px-5 py-2.5 text-xs font-medium tracking-wider uppercase border border-[#0E0E0E] rounded-sm hover:bg-[#0E0E0E] hover:text-[#F8F6EF]"
              >
                {user.role === 'admin' ? 'Admin Active' : 'Enter Founder Admin Passcode'}
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
