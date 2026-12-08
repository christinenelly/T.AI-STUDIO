import React, { useEffect, useState } from 'react';
import { Download, Film, Image as ImageIcon, Loader2, Sparkles, Trash2, Upload } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import type {
  CreativeProject,
  CreditAccount,
  GenerationJob,
  PlatformSettings,
  StudioAsset,
  UserProfile,
} from '../../types/index';

interface AiStudioPageProps {
  user: UserProfile | null;
  token: string | null;
  credits: CreditAccount | null;
  settings: PlatformSettings;
  initialPrompt?: string;
  initialMode?: 'image' | 'video';
  onRequireAuth: () => void;
  onRefreshAccount: () => void;
}

export function AiStudioPage({
  user,
  token,
  credits,
  settings,
  initialPrompt = '',
  initialMode = 'image',
  onRequireAuth,
  onRefreshAccount,
}: AiStudioPageProps) {
  const [mode, setMode] = useState<'image' | 'video'>(initialMode);
  const [imageModel, setImageModel] = useState<'gemini-3.1-flash-lite-image' | 'gemini-nano-banana-2.1'>(
    'gemini-3.1-flash-lite-image',
  );
  const [prompt, setPrompt] = useState(initialPrompt);
  const [aspectRatio, setAspectRatio] = useState<'1:1' | '16:9' | '9:16' | '4:3' | '3:4'>('16:9');
  const [durationSeconds, setDurationSeconds] = useState(5);
  const [videoResolution, setVideoResolution] = useState<'360p' | '720p' | '1080p'>('720p');
  const [referenceDataUrl, setReferenceDataUrl] = useState<string | null>(null);
  const [projectId, setProjectId] = useState<string>('');

  const [estimate, setEstimate] = useState<{
    estimatedCredits: number;
    estimatedProviderCostUsd: number;
    breakdownNote: string;
  } | null>(null);

  const [projects, setProjects] = useState<CreativeProject[]>([]);
  const [assets, setAssets] = useState<StudioAsset[]>([]);
  const [jobs, setJobs] = useState<GenerationJob[]>([]);
  const [enhancing, setEnhancing] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  useEffect(() => {
    if (initialPrompt) setPrompt(initialPrompt);
  }, [initialPrompt]);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    let active = true;
    apiRequest<{
      estimatedCredits: number;
      estimatedProviderCostUsd: number;
      breakdownNote: string;
    }>('/api/studio/estimate', {
      method: 'POST',
      body: {
        mode,
        model: mode === 'video' ? 'gemini-omni-1.2-flash' : imageModel,
        aspectRatio,
        durationSeconds,
        resolution: mode === 'video' ? videoResolution : '1K',
      },
    })
      .then((res) => {
        if (active) setEstimate(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [mode, imageModel, aspectRatio, durationSeconds, videoResolution, settings]);

  const loadWorkspaceData = async () => {
    if (!token) return;
    try {
      const [projRes, astRes, jobRes] = await Promise.all([
        apiRequest<{ projects: CreativeProject[] }>('/api/projects', { token }),
        apiRequest<{ assets: StudioAsset[] }>('/api/assets', { token }),
        apiRequest<{ jobs: GenerationJob[] }>('/api/studio/jobs', { token }),
      ]);
      setProjects(projRes.projects);
      setAssets(astRes.assets);
      setJobs(jobRes.jobs);
    } catch {
      // handled gracefully
    }
  };

  useEffect(() => {
    loadWorkspaceData();
  }, [token]);

  const handleUploadReference = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setReferenceDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleEnhancePrompt = async () => {
    if (!token) {
      onRequireAuth();
      return;
    }
    setStatusMessage(null);
    setEnhancing(true);
    try {
      const res = await apiRequest<{ enhancedPrompt: string }>('/api/studio/enhance-prompt', {
        method: 'POST',
        token,
        body: { prompt, mode },
      });
      setPrompt(res.enhancedPrompt);
      setStatusMessage({ type: 'success', text: 'Prompt refined using AI studio direction.' });
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Prompt enhancement failed.',
      });
    } finally {
      setEnhancing(false);
    }
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      onRequireAuth();
      return;
    }
    setStatusMessage(null);
    setGenerating(true);
    try {
      const res = await apiRequest<{ jobId: string; status: string }>('/api/studio/generate', {
        method: 'POST',
        token,
        body: {
          mode,
          model: mode === 'video' ? 'gemini-omni-1.2-flash' : imageModel,
          prompt,
          aspectRatio: mode === 'video' && aspectRatio !== '9:16' ? '16:9' : aspectRatio,
          durationSeconds,
          resolution: mode === 'video' ? videoResolution : '1K',
          projectId: projectId || null,
          referenceImageDataUrl: referenceDataUrl,
        },
      });
      setStatusMessage({
        type: 'success',
        text: `Generation completed (${res.jobId}). Saved to your Asset Library.`,
      });
      await Promise.all([loadWorkspaceData(), onRefreshAccount()]);
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Generation failed. Reserved credits were refunded.',
      });
      await Promise.all([loadWorkspaceData(), onRefreshAccount()]);
    } finally {
      setGenerating(false);
    }
  };

  const handleDeleteAsset = async (assetId: string) => {
    if (!token) return;
    await apiRequest(`/api/assets/${assetId}`, { method: 'DELETE', token });
    setAssets((prev) => prev.filter((a) => a.id !== assetId));
  };

  return (
    <div className="bg-[#0E0E0E] text-[#F8F6EF] min-h-screen">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
        {/* Studio Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-white/10">
          <div className="space-y-2">
            <p className="text-xs tracking-[0.2em] uppercase text-[#D4AF7C]">
              AI Creative Workspace
            </p>
            <h1 className="font-editorial text-3xl sm:text-4xl">T.AI Creative Studio</h1>
            <p className="text-sm text-[#F8F6EF]/70 max-w-2xl">
              Connected server-side generation adapters: Google Gemini Image ({imageModel}) and
              Gemini Omni Video (gemini-omni-1.2-flash). Provider API keys remain strictly
              server-side.
            </p>
          </div>
          <div className="flex items-center gap-6 text-right">
            <div>
              <p className="text-xs uppercase tracking-wider text-[#F8F6EF]/55">Available Credits</p>
              <p className="font-mono text-2xl text-[#D4AF7C] tabular-nums">
                {user ? credits?.balance ?? 0 : 'Sign in'}
              </p>
            </div>
          </div>
        </div>

        {/* Studio Main Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Prompt & Settings Column */}
          <form
            onSubmit={handleGenerate}
            className="lg:col-span-5 bg-[#161513] border border-[#D4AF7C]/25 rounded-sm p-6 space-y-6"
          >
            {/* Mode Switcher */}
            <div className="grid grid-cols-2 gap-1 p-1 bg-[#0E0E0E] border border-white/10 rounded-sm">
              <button
                type="button"
                onClick={() => setMode('image')}
                className={`flex items-center justify-center gap-2 py-2.5 text-xs font-medium tracking-wider uppercase rounded-sm transition-colors ${
                  mode === 'image' ? 'bg-[#D4AF7C] text-[#0E0E0E]' : 'text-[#F8F6EF]/75 hover:text-[#F8F6EF]'
                }`}
              >
                <ImageIcon className="w-3.5 h-3.5" />
                Image Mode
              </button>
              <button
                type="button"
                onClick={() => setMode('video')}
                className={`flex items-center justify-center gap-2 py-2.5 text-xs font-medium tracking-wider uppercase rounded-sm transition-colors ${
                  mode === 'video' ? 'bg-[#D4AF7C] text-[#0E0E0E]' : 'text-[#F8F6EF]/75 hover:text-[#F8F6EF]'
                }`}
              >
                <Film className="w-3.5 h-3.5" />
                Video Mode
              </button>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="studio-prompt" className="text-xs font-medium text-[#F8F6EF]/80">
                  Creative Prompt
                </label>
                <button
                  type="button"
                  onClick={handleEnhancePrompt}
                  disabled={enhancing || !prompt.trim()}
                  className="inline-flex items-center gap-1.5 text-xs text-[#D4AF7C] hover:text-[#E8CFC6] disabled:opacity-40"
                >
                  {enhancing ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
                  Enhance Prompt
                </button>
              </div>
              <textarea
                id="studio-prompt"
                rows={5}
                required
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder={
                  mode === 'image'
                    ? 'Describe subject, lighting, materials, camera lens, and mood...'
                    : 'Describe subject action, camera motion, pacing, lighting, and atmosphere...'
                }
                className="w-full px-3.5 py-2.5 text-sm bg-[#0E0E0E] text-[#F8F6EF] border border-white/15 rounded-sm focus:outline-none focus:border-[#D4AF7C]"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              {mode === 'image' ? (
                <div>
                  <label htmlFor="studio-model" className="block text-xs text-[#F8F6EF]/70 mb-1">
                    Image Provider Model
                  </label>
                  <select
                    id="studio-model"
                    value={imageModel}
                    onChange={(e) =>
                      setImageModel(
                        e.target.value as 'gemini-3.1-flash-lite-image' | 'gemini-nano-banana-2.1',
                      )
                    }
                    className="w-full px-3 py-2 text-xs bg-[#0E0E0E] border border-white/15 rounded-sm focus:outline-none focus:border-[#D4AF7C]"
                  >
                    <option value="gemini-3.1-flash-lite-image">Gemini Flash Image</option>
                    <option value="gemini-nano-banana-2.1">Nano Banana 2.1 (HD)</option>
                  </select>
                </div>
              ) : (
                <div>
                  <label htmlFor="studio-duration" className="block text-xs text-[#F8F6EF]/70 mb-1">
                    Video Duration
                  </label>
                  <select
                    id="studio-duration"
                    value={durationSeconds}
                    onChange={(e) => setDurationSeconds(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs bg-[#0E0E0E] border border-white/15 rounded-sm focus:outline-none focus:border-[#D4AF7C]"
                  >
                    <option value={5}>5 seconds</option>
                    <option value={8}>8 seconds</option>
                    <option value={10}>10 seconds</option>
                  </select>
                </div>
              )}

              <div>
                <label htmlFor="studio-aspect" className="block text-xs text-[#F8F6EF]/70 mb-1">
                  Aspect Ratio
                </label>
                <select
                  id="studio-aspect"
                  value={mode === 'video' && aspectRatio !== '9:16' ? '16:9' : aspectRatio}
                  onChange={(e) =>
                    setAspectRatio(e.target.value as '1:1' | '16:9' | '9:16' | '4:3' | '3:4')
                  }
                  className="w-full px-3 py-2 text-xs bg-[#0E0E0E] border border-white/15 rounded-sm focus:outline-none focus:border-[#D4AF7C]"
                >
                  <option value="16:9">16:9 Landscape</option>
                  <option value="9:16">9:16 Vertical</option>
                  {mode === 'image' && <option value="1:1">1:1 Square</option>}
                  {mode === 'image' && <option value="4:3">4:3 Editorial</option>}
                  {mode === 'image' && <option value="3:4">3:4 Portrait</option>}
                </select>
              </div>
            </div>

            {mode === 'video' && (
              <div>
                <label htmlFor="studio-res" className="block text-xs text-[#F8F6EF]/70 mb-1">
                  Output Resolution
                </label>
                <select
                  id="studio-res"
                  value={videoResolution}
                  onChange={(e) => setVideoResolution(e.target.value as '360p' | '720p' | '1080p')}
                  className="w-full px-3 py-2 text-xs bg-[#0E0E0E] border border-white/15 rounded-sm focus:outline-none focus:border-[#D4AF7C]"
                >
                  <option value="360p">360p Preview</option>
                  <option value="720p">720p Standard</option>
                  <option value="1080p">1080p Full HD</option>
                </select>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="studio-project" className="block text-xs text-[#F8F6EF]/70 mb-1">
                  Save to Project
                </label>
                <select
                  id="studio-project"
                  value={projectId}
                  onChange={(e) => setProjectId(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-[#0E0E0E] border border-white/15 rounded-sm focus:outline-none focus:border-[#D4AF7C]"
                >
                  <option value="">Unassigned Asset</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="studio-ref" className="block text-xs text-[#F8F6EF]/70 mb-1">
                  Optional Reference Frame
                </label>
                <label
                  htmlFor="studio-ref"
                  className="flex items-center justify-center gap-2 px-3 py-2 text-xs border border-dashed border-white/25 rounded-sm cursor-pointer hover:border-[#D4AF7C]"
                >
                  <Upload className="w-3.5 h-3.5 text-[#D4AF7C]" />
                  <span>{referenceDataUrl ? 'Reference Attached' : 'Upload Image'}</span>
                </label>
                <input
                  id="studio-ref"
                  type="file"
                  accept="image/*"
                  onChange={handleUploadReference}
                  className="sr-only"
                />
              </div>
            </div>

            {referenceDataUrl && (
              <div className="flex items-center justify-between p-2 bg-[#0E0E0E] border border-white/10 rounded-sm text-xs">
                <span className="text-[#F8F6EF]/70">Reference image ready</span>
                <button
                  type="button"
                  onClick={() => setReferenceDataUrl(null)}
                  className="text-[#E8CFC6] hover:underline"
                >
                  Remove
                </button>
              </div>
            )}

            {/* Credit Estimate Bar */}
            {estimate && (
              <div className="p-4 bg-[#0E0E0E] border border-[#D4AF7C]/30 rounded-sm space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#F8F6EF]/70">Estimated Credit Cost</span>
                  <span className="font-mono text-sm font-medium text-[#D4AF7C] tabular-nums">
                    {estimate.estimatedCredits} credits
                  </span>
                </div>
                <p className="text-[11px] text-[#F8F6EF]/55">{estimate.breakdownNote}</p>
              </div>
            )}

            {statusMessage && (
              <div
                className={`p-3 text-xs rounded-sm border ${
                  statusMessage.type === 'error'
                    ? 'bg-[#DC2626]/15 border-[#DC2626]/40 text-[#FECACA]'
                    : 'bg-[#16A34A]/15 border-[#16A34A]/40 text-[#BBF7D0]'
                }`}
              >
                {statusMessage.text}
              </div>
            )}

            <button
              type="submit"
              disabled={generating}
              className="w-full py-3 text-xs font-medium tracking-[0.16em] uppercase bg-[#D4AF7C] text-[#0E0E0E] rounded-sm hover:bg-[#E8CFC6] transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {generating && <Loader2 className="w-4 h-4 animate-spin" />}
              {!user
                ? 'Sign in to Generate'
                : generating
                  ? `Running ${mode} job...`
                  : `Confirm & Generate ${mode === 'image' ? 'Image' : 'Video'}`}
            </button>
          </form>

          {/* Asset Library & Job History Column */}
          <div className="lg:col-span-7 space-y-8">
            <div className="bg-[#161513] border border-white/10 rounded-sm p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-editorial text-2xl">Your Asset Library</h2>
                <span className="text-xs font-mono text-[#F8F6EF]/60 tabular-nums">
                  {assets.length} saved
                </span>
              </div>

              {!user ? (
                <div className="py-12 text-center space-y-3 border border-dashed border-white/15 rounded-sm">
                  <p className="text-sm text-[#F8F6EF]/70">
                    Sign in to view your private generated images, videos, and project assets.
                  </p>
                  <button
                    type="button"
                    onClick={onRequireAuth}
                    className="px-4 py-2 text-xs uppercase tracking-wider bg-[#D4AF7C] text-[#0E0E0E] rounded-sm"
                  >
                    Sign in / Create Account
                  </button>
                </div>
              ) : assets.length === 0 ? (
                <div className="py-12 text-center border border-dashed border-white/15 rounded-sm">
                  <p className="text-sm text-[#F8F6EF]/65">
                    No generated assets yet. Confirm a prompt on the left to create your first
                    visual asset.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {assets.map((asset) => (
                    <div
                      key={asset.id}
                      className="bg-[#0E0E0E] border border-white/10 rounded-sm overflow-hidden flex flex-col justify-between"
                    >
                      <div className="aspect-video bg-black">
                        {asset.assetType === 'video' ? (
                          <video src={asset.storageUrl} controls className="w-full h-full object-cover" />
                        ) : (
                          <img
                            src={asset.storageUrl}
                            alt={asset.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        )}
                      </div>
                      <div className="p-3.5 space-y-2">
                        <p className="text-xs font-medium truncate">{asset.title}</p>
                        <div className="flex items-center justify-between text-[11px] text-[#F8F6EF]/55">
                          <span>
                            {asset.assetType.toUpperCase()} · {asset.aspectRatio || 'auto'}
                          </span>
                          <div className="flex items-center gap-3">
                            <a
                              href={asset.storageUrl}
                              download={`${asset.id}.${asset.assetType === 'video' ? 'mp4' : 'png'}`}
                              aria-label={`Download ${asset.title}`}
                              className="text-[#D4AF7C] hover:text-[#E8CFC6]"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </a>
                            <button
                              type="button"
                              onClick={() => handleDeleteAsset(asset.id)}
                              aria-label={`Delete ${asset.title}`}
                              className="text-[#F8F6EF]/55 hover:text-[#FCA5A5]"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {user && jobs.length > 0 && (
              <div className="bg-[#161513] border border-white/10 rounded-sm p-6 space-y-4">
                <h2 className="font-editorial text-xl">Generation Job Receipts</h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-white/10 text-[#F8F6EF]/55">
                      <tr>
                        <th className="py-2 pr-3 font-normal">Job</th>
                        <th className="py-2 pr-3 font-normal">Model</th>
                        <th className="py-2 pr-3 font-normal">Status</th>
                        <th className="py-2 font-normal text-right">Credits</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/10">
                      {jobs.slice(0, 8).map((job) => (
                        <tr key={job.id}>
                          <td className="py-2.5 pr-3 max-w-[200px] truncate">{job.prompt}</td>
                          <td className="py-2.5 pr-3 font-mono text-[11px] text-[#F8F6EF]/70">
                            {job.model}
                          </td>
                          <td className="py-2.5 pr-3">
                            <span
                              className={
                                job.status === 'completed'
                                  ? 'text-[#4ADE80]'
                                  : job.status === 'failed'
                                    ? 'text-[#FCA5A5]'
                                    : 'text-[#D4AF7C]'
                              }
                            >
                              {job.status}
                            </span>
                          </td>
                          <td className="py-2.5 font-mono tabular-nums text-right">
                            {job.status === 'failed' ? '0 (Refunded)' : job.estimatedCredits}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
