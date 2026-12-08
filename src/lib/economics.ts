import type { CurrencyCode, PlatformSettings } from '../types/index';

export interface CreditEstimateInput {
  mode: 'image' | 'video';
  model: string;
  aspectRatio: string;
  durationSeconds?: number;
  resolution?: '360p' | '720p' | '1080p' | '1K' | '2K';
  settings: Pick<
    PlatformSettings,
    'imageBaseCredits' | 'videoPerSecondCredits' | 'marginMultiplier' | 'creditValueUsd'
  >;
}

export interface CreditEstimateResult {
  estimatedCredits: number;
  estimatedProviderCostUsd: number;
  breakdownNote: string;
}

export function calculateCreditEstimate(input: CreditEstimateInput): CreditEstimateResult {
  const { mode, model, resolution, durationSeconds = 5, settings } = input;
  const margin = Math.max(1, settings.marginMultiplier);

  if (mode === 'image') {
    const isPro = model === 'gemini-nano-banana-2.1' || model === 'gemini-3-pro-image';
    const qualityFactor = isPro ? (resolution === '2K' ? 2 : 1.5) : 1;
    const rawCredits = Math.ceil(settings.imageBaseCredits * qualityFactor * margin);
    const providerCostUsd = Number((0.02 * qualityFactor).toFixed(4));
    return {
      estimatedCredits: Math.max(1, rawCredits),
      estimatedProviderCostUsd: providerCostUsd,
      breakdownNote: `${isPro ? 'High-resolution' : 'Standard'} image synthesis (${Math.round((margin - 1) * 100)}% platform margin included)`,
    };
  }

  const clampedDuration = Math.min(15, Math.max(3, Math.round(durationSeconds)));
  const resFactor = resolution === '1080p' ? 1.4 : resolution === '360p' ? 0.75 : 1;
  const rawCredits = Math.ceil(
    clampedDuration * settings.videoPerSecondCredits * resFactor * margin,
  );
  const providerCostUsd = Number((clampedDuration * 0.045 * resFactor).toFixed(4));

  return {
    estimatedCredits: Math.max(5, rawCredits),
    estimatedProviderCostUsd: providerCostUsd,
    breakdownNote: `${clampedDuration}s ${resolution ?? '720p'} video job (${Math.round((margin - 1) * 100)}% platform margin included)`,
  };
}

export function formatCurrency(amount: number, currency: CurrencyCode): string {
  if (currency === 'NGN') {
    return `₦${Math.round(amount).toLocaleString('en-US')}`;
  }
  return `$${amount.toFixed(2)}`;
}

export function convertUsdToNgn(usd: number, rate: number): number {
  return Math.round(usd * Math.max(1, rate));
}

export function computeCourseProgress(
  totalLessons: number,
  completedLessonIds: string[],
): {
  total: number;
  completed: number;
  percent: number;
  eligibleForCertificate: boolean;
} {
  if (totalLessons <= 0) {
    return { total: 0, completed: 0, percent: 0, eligibleForCertificate: false };
  }
  const uniqueCompleted = new Set(completedLessonIds).size;
  const clamped = Math.min(totalLessons, uniqueCompleted);
  const percent = Math.round((clamped / totalLessons) * 100);
  return {
    total: totalLessons,
    completed: clamped,
    percent,
    eligibleForCertificate: clamped === totalLessons,
  };
}

export function calculateOrderTotals(
  items: Array<{ priceUsd: number; priceNgn: number }>,
  currency: CurrencyCode,
): {
  subtotal: number;
  currency: CurrencyCode;
  itemCount: number;
} {
  const subtotal = items.reduce(
    (sum, item) => sum + (currency === 'NGN' ? item.priceNgn : item.priceUsd),
    0,
  );
  return {
    subtotal: currency === 'NGN' ? Math.round(subtotal) : Number(subtotal.toFixed(2)),
    currency,
    itemCount: items.length,
  };
}

export function validateEmail(email: string): boolean {
  const trimmed = email.trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
}

export function validatePrompt(prompt: string): { valid: boolean; reason?: string } {
  const trimmed = prompt.trim();
  if (trimmed.length < 4) {
    return { valid: false, reason: 'Please enter a descriptive prompt of at least 4 characters.' };
  }
  if (trimmed.length > 2500) {
    return { valid: false, reason: 'Prompt cannot exceed 2,500 characters.' };
  }
  return { valid: true };
}

export function generateCertificateCode(courseSlug: string, suffixHex: string): string {
  const prefix = courseSlug
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()
    .slice(0, 6) || 'COURSE';
  return `TAI-CERT-2026-${prefix}-${suffixHex.toUpperCase().slice(0, 6)}`;
}
