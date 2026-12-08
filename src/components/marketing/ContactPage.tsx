import React, { useState } from 'react';
import { CheckCircle2, ExternalLink, Mail, Send } from 'lucide-react';
import { apiRequest } from '../../lib/api';

interface ContactPageProps {
  selarUrl: string;
}

export function ContactPage({ selarUrl }: ContactPageProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [inquiryType, setInquiryType] = useState('Digital Products & Orders');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedId, setSubmittedId] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await apiRequest<{ ok: boolean; id: string }>('/api/contact', {
        method: 'POST',
        body: { name, email, inquiryType, message },
      });
      setSubmittedId(res.id);
      setName('');
      setEmail('');
      setMessage('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send message.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-[#F8F6EF] text-[#0E0E0E] min-h-screen">
      <section className="bg-[#0E0E0E] text-[#F8F6EF] border-b border-[#D4AF7C]/20 py-14">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-3">
          <p className="text-xs tracking-[0.2em] uppercase text-[#D4AF7C]">Get in Touch</p>
          <h1 className="font-editorial text-4xl sm:text-5xl">Contact T.AI STUDIO</h1>
          <p className="text-sm sm:text-base text-[#F8F6EF]/75 max-w-2xl">
            Questions about digital playbooks, course enrollment, creative collaborations, or
            custom workshops? Send a direct inquiry to the studio.
          </p>
        </div>
      </section>

      <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-12">
          <div className="md:col-span-5 space-y-6">
            <div className="p-6 bg-white border border-[#6B5B4E]/20 rounded-sm space-y-4">
              <p className="text-xs tracking-[0.16em] uppercase text-[#6B5B4E]">
                Direct Channels
              </p>
              <div>
                <p className="text-xs text-[#6B5B4E]">Founder & Studio Lead</p>
                <p className="font-editorial text-lg">Christiana Ekeada</p>
              </div>
              <div>
                <p className="text-xs text-[#6B5B4E]">Direct Email</p>
                <a
                  href="mailto:ekeadachinomnso@gmail.com"
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-[#0E0E0E] hover:text-[#6B5B4E] break-all"
                >
                  <Mail className="w-3.5 h-3.5 text-[#D4AF7C] shrink-0" />
                  ekeadachinomnso@gmail.com
                </a>
              </div>
              <div>
                <p className="text-xs text-[#6B5B4E]">Digital Storefront</p>
                <a
                  href={selarUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-[#0E0E0E] hover:text-[#6B5B4E]"
                >
                  selar.com/m/taistudio
                  <ExternalLink className="w-3.5 h-3.5 text-[#D4AF7C]" />
                </a>
              </div>
              <div>
                <p className="text-xs text-[#6B5B4E]">Response Window</p>
                <p className="text-sm text-[#0E0E0E]">
                  Inquiries are logged directly to the Founder Admin Console for review.
                </p>
              </div>
            </div>
          </div>

          <div className="md:col-span-7">
            <div className="p-8 bg-white border border-[#6B5B4E]/20 rounded-sm">
              {submittedId ? (
                <div className="space-y-4 py-6">
                  <div className="flex items-center gap-2 text-[#16A34A]">
                    <CheckCircle2 className="w-5 h-5" />
                    <span className="text-sm font-medium">Inquiry Received</span>
                  </div>
                  <h2 className="font-editorial text-2xl">Thank you for contacting T.AI STUDIO</h2>
                  <p className="text-sm text-[#6B5B4E]">
                    Reference ID: <span className="font-mono text-[#0E0E0E]">{submittedId}</span>.
                    Your message has been saved for review.
                  </p>
                  <button
                    type="button"
                    onClick={() => setSubmittedId(null)}
                    className="px-4 py-2 text-xs font-medium tracking-wider uppercase border border-[#0E0E0E] rounded-sm"
                  >
                    Send Another Message
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-5">
                  <h2 className="font-editorial text-2xl">Send an Inquiry</h2>
                  {error && (
                    <div className="p-3 text-xs bg-[#DC2626]/10 border border-[#DC2626]/30 text-[#991B1B] rounded-sm">
                      {error}
                    </div>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="contact-name" className="block text-xs font-medium text-[#6B5B4E] mb-1">
                        Your Name
                      </label>
                      <input
                        id="contact-name"
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Full name"
                        className="w-full px-3.5 py-2.5 text-sm border border-[#6B5B4E]/30 rounded-sm focus:outline-none focus:border-[#D4AF7C]"
                      />
                    </div>
                    <div>
                      <label htmlFor="contact-email" className="block text-xs font-medium text-[#6B5B4E] mb-1">
                        Email Address
                      </label>
                      <input
                        id="contact-email"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@domain.com"
                        className="w-full px-3.5 py-2.5 text-sm border border-[#6B5B4E]/30 rounded-sm focus:outline-none focus:border-[#D4AF7C]"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="contact-type" className="block text-xs font-medium text-[#6B5B4E] mb-1">
                      Inquiry Topic
                    </label>
                    <select
                      id="contact-type"
                      value={inquiryType}
                      onChange={(e) => setInquiryType(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm border border-[#6B5B4E]/30 rounded-sm bg-white focus:outline-none focus:border-[#D4AF7C]"
                    >
                      <option>Digital Products & Orders</option>
                      <option>Learning Hub & Student Certificates</option>
                      <option>Creative Collaboration & Workshops</option>
                      <option>Technical & Account Support</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="contact-message" className="block text-xs font-medium text-[#6B5B4E] mb-1">
                      Message
                    </label>
                    <textarea
                      id="contact-message"
                      rows={5}
                      required
                      minLength={10}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="How can T.AI STUDIO help you create smarter?"
                      className="w-full px-3.5 py-2.5 text-sm border border-[#6B5B4E]/30 rounded-sm focus:outline-none focus:border-[#D4AF7C]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center gap-2 px-6 py-3 text-xs font-medium tracking-wider uppercase bg-[#0E0E0E] text-[#F8F6EF] rounded-sm hover:bg-[#0E0E0E]/90 disabled:opacity-50"
                  >
                    <Send className="w-3.5 h-3.5 text-[#D4AF7C]" />
                    {submitting ? 'Sending...' : 'Send Message'}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
