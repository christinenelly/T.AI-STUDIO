import React, { useEffect, useState } from 'react';
import { ArrowRight, MessageSquarePlus, Send, Trash2 } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import type {
  AssistantConversation,
  AssistantMessage,
  CreativeProject,
  UserProfile,
} from '../../types/index';

interface AiAssistantPageProps {
  user: UserProfile | null;
  token: string | null;
  onRequireAuth: () => void;
  onSendPromptToStudio: (prompt: string, mode: 'image' | 'video') => void;
}

const STARTER_PROMPTS = [
  'Write a 3-shot cinematic AI video prompt sequence for a luxury skincare product launch in warm ivory light.',
  'Design a 5-day creative workflow for a solo digital brand launching an educational playbook.',
  'Draft a concise Instagram caption and storyboard brief for an architectural studio reveal.',
];

export function AiAssistantPage({
  user,
  token,
  onRequireAuth,
  onSendPromptToStudio,
}: AiAssistantPageProps) {
  const [conversations, setConversations] = useState<AssistantConversation[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  const [projects, setProjects] = useState<CreativeProject[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [includeProjectContext, setIncludeProjectContext] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadConversations = async () => {
    if (!token) return;
    try {
      const [convRes, projRes] = await Promise.all([
        apiRequest<{ conversations: AssistantConversation[] }>('/api/assistant/conversations', {
          token,
        }),
        apiRequest<{ projects: CreativeProject[] }>('/api/projects', { token }),
      ]);
      setConversations(convRes.conversations);
      setProjects(projRes.projects);
      if (convRes.conversations.length > 0 && !activeConvId) {
        setActiveConvId(convRes.conversations[0].id);
      }
    } catch {
      // handled
    }
  };

  useEffect(() => {
    loadConversations();
  }, [token]);

  useEffect(() => {
    if (!token || !activeConvId) {
      setMessages([]);
      return;
    }
    apiRequest<{ messages: AssistantMessage[] }>(
      `/api/assistant/conversations/${activeConvId}/messages`,
      { token },
    )
      .then((res) => setMessages(res.messages))
      .catch(() => {});
  }, [token, activeConvId]);

  const handleNewConversation = async () => {
    if (!token) {
      onRequireAuth();
      return;
    }
    const res = await apiRequest<{ conversation: AssistantConversation }>(
      '/api/assistant/conversations',
      {
        method: 'POST',
        token,
        body: {
          title: `Creative Brief ${conversations.length + 1}`,
          projectId: selectedProjectId || null,
        },
      },
    );
    setConversations((prev) => [res.conversation, ...prev]);
    setActiveConvId(res.conversation.id);
    setMessages([]);
  };

  const handleDeleteConversation = async (id: string) => {
    if (!token) return;
    await apiRequest(`/api/assistant/conversations/${id}`, { method: 'DELETE', token });
    setConversations((prev) => prev.filter((c) => c.id !== id));
    if (activeConvId === id) {
      setActiveConvId(null);
      setMessages([]);
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      onRequireAuth();
      return;
    }
    if (!input.trim()) return;
    setError(null);
    setSending(true);

    try {
      let targetConvId = activeConvId;
      if (!targetConvId) {
        const created = await apiRequest<{ conversation: AssistantConversation }>(
          '/api/assistant/conversations',
          {
            method: 'POST',
            token,
            body: { title: input.trim().slice(0, 42) },
          },
        );
        targetConvId = created.conversation.id;
        setConversations((prev) => [created.conversation, ...prev]);
        setActiveConvId(targetConvId);
      }

      const res = await apiRequest<{
        userMessage: AssistantMessage;
        assistantMessage: AssistantMessage;
      }>(`/api/assistant/conversations/${targetConvId}/messages`, {
        method: 'POST',
        token,
        body: {
          content: input.trim(),
          includeProjectContext,
          projectId: selectedProjectId || null,
        },
      });
      setMessages((prev) => [...prev, res.userMessage, res.assistantMessage]);
      setInput('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Assistant request failed.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="bg-[#F8F6EF] text-[#0E0E0E] min-h-screen">
      <div className="bg-[#0E0E0E] text-[#F8F6EF] border-b border-[#D4AF7C]/20 py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-2">
            <p className="text-xs tracking-[0.2em] uppercase text-[#D4AF7C]">
              Ideation · Prompt Writing · Scripts
            </p>
            <h1 className="font-editorial text-3xl sm:text-4xl">T.AI Creative Assistant</h1>
            <p className="text-sm text-[#F8F6EF]/75 max-w-2xl">
              Brainstorm visual concepts, draft scripts, and refine structured prompts. Visual
              image and video rendering runs separately in the AI Creative Studio.
            </p>
          </div>
          <button
            type="button"
            onClick={handleNewConversation}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium tracking-wider uppercase bg-[#D4AF7C] text-[#0E0E0E] rounded-sm hover:bg-[#E8CFC6] shrink-0"
          >
            <MessageSquarePlus className="w-4 h-4" />
            New Session
          </button>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Sidebar */}
          <aside className="lg:col-span-4 space-y-6">
            <div className="p-5 bg-white border border-[#6B5B4E]/20 rounded-sm space-y-4">
              <p className="text-xs font-medium tracking-wider uppercase text-[#6B5B4E]">
                Optional Project Context
              </p>
              <label className="flex items-start gap-2.5 text-xs text-[#0E0E0E] cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeProjectContext}
                  onChange={(e) => setIncludeProjectContext(e.target.checked)}
                  className="mt-0.5 accent-[#0E0E0E]"
                />
                <span>Permit assistant to reference my selected creative project brief</span>
              </label>
              <select
                aria-label="Select project context"
                value={selectedProjectId}
                onChange={(e) => setSelectedProjectId(e.target.value)}
                disabled={!includeProjectContext}
                className="w-full px-3 py-2 text-xs bg-[#F8F6EF] border border-[#6B5B4E]/25 rounded-sm disabled:opacity-50"
              >
                <option value="">Select a saved project...</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="p-5 bg-white border border-[#6B5B4E]/20 rounded-sm space-y-3">
              <p className="text-xs font-medium tracking-wider uppercase text-[#6B5B4E]">
                Conversations
              </p>
              {!user ? (
                <p className="text-xs text-[#6B5B4E]">Sign in to save conversation history.</p>
              ) : conversations.length === 0 ? (
                <p className="text-xs text-[#6B5B4E]">No sessions yet. Start typing below.</p>
              ) : (
                <ul className="space-y-1.5">
                  {conversations.map((c) => (
                    <li
                      key={c.id}
                      className={`flex items-center justify-between gap-2 px-3 py-2 rounded-sm text-xs ${
                        activeConvId === c.id
                          ? 'bg-[#0E0E0E] text-[#F8F6EF]'
                          : 'hover:bg-[#F8F6EF] text-[#0E0E0E]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setActiveConvId(c.id)}
                        className="truncate text-left flex-1"
                      >
                        {c.title}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteConversation(c.id)}
                        aria-label={`Delete conversation ${c.title}`}
                        className="opacity-65 hover:opacity-100"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </aside>

          {/* Chat Thread */}
          <div className="lg:col-span-8 bg-white border border-[#6B5B4E]/20 rounded-sm flex flex-col min-h-[540px]">
            <div className="flex-1 p-6 space-y-5 overflow-y-auto max-h-[560px]">
              {messages.length === 0 ? (
                <div className="space-y-6 py-4">
                  <div className="space-y-1">
                    <h2 className="font-editorial text-2xl">Start a Creative Dialogue</h2>
                    <p className="text-sm text-[#6B5B4E]">
                      Choose a starter prompt or enter your own creative brief.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 gap-3">
                    {STARTER_PROMPTS.map((starter) => (
                      <button
                        key={starter}
                        type="button"
                        onClick={() => setInput(starter)}
                        className="p-4 text-left text-sm bg-[#F8F6EF] border border-[#6B5B4E]/20 rounded-sm hover:border-[#D4AF7C] transition-colors"
                      >
                        {starter}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`p-4 rounded-sm ${
                      msg.role === 'user'
                        ? 'bg-[#0E0E0E] text-[#F8F6EF] ml-8'
                        : 'bg-[#F8F6EF] text-[#0E0E0E] border border-[#6B5B4E]/20 mr-4'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] opacity-65 mb-2">
                      <span>{msg.role === 'user' ? user?.displayName || 'You' : 'T.AI Assistant'}</span>
                      {msg.modelName && <span className="font-mono">{msg.modelName}</span>}
                    </div>
                    <div className="text-sm whitespace-pre-wrap leading-relaxed">{msg.content}</div>
                    {msg.role === 'assistant' && (
                      <div className="mt-3 pt-2.5 border-t border-[#6B5B4E]/15 flex flex-wrap gap-4">
                        <button
                          type="button"
                          onClick={() => onSendPromptToStudio(msg.content.slice(0, 1200), 'image')}
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0E0E0E] hover:text-[#6B5B4E]"
                        >
                          Use in Image Studio
                          <ArrowRight className="w-3 h-3 text-[#D4AF7C]" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onSendPromptToStudio(msg.content.slice(0, 1200), 'video')}
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0E0E0E] hover:text-[#6B5B4E]"
                        >
                          Use in Video Studio
                          <ArrowRight className="w-3 h-3 text-[#D4AF7C]" />
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>

            {error && (
              <div className="mx-6 mb-3 p-3 text-xs bg-[#DC2626]/10 border border-[#DC2626]/30 text-[#991B1B] rounded-sm">
                {error}
              </div>
            )}

            <form
              onSubmit={handleSend}
              className="p-4 border-t border-[#6B5B4E]/20 flex items-end gap-3"
            >
              <div className="flex-1">
                <label htmlFor="assistant-input" className="sr-only">
                  Ask T.AI Assistant
                </label>
                <textarea
                  id="assistant-input"
                  rows={2}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={
                    user
                      ? 'Ask for prompt architecture, video shot lists, scripts, or content workflows...'
                      : 'Sign in to chat with the T.AI Creative Assistant...'
                  }
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F8F6EF] border border-[#6B5B4E]/25 rounded-sm focus:outline-none focus:border-[#D4AF7C]"
                />
              </div>
              <button
                type="submit"
                disabled={sending}
                className="px-5 py-3 text-xs font-medium tracking-wider uppercase bg-[#0E0E0E] text-[#F8F6EF] rounded-sm hover:bg-[#0E0E0E]/90 disabled:opacity-50 inline-flex items-center gap-2 shrink-0"
              >
                <Send className="w-3.5 h-3.5 text-[#D4AF7C]" />
                {sending ? 'Thinking...' : 'Send'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
