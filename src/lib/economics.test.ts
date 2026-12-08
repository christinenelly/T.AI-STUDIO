import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateCreditEstimate,
  calculateOrderTotals,
  computeCourseProgress,
  convertUsdToNgn,
  formatCurrency,
  generateCertificateCode,
  validateEmail,
  validatePrompt,
} from './economics';

const sampleSettings = {
  creditValueUsd: 0.05,
  marginMultiplier: 1.5,
  imageBaseCredits: 4,
  videoPerSecondCredits: 6,
};

test('calculateCreditEstimate computes image credits with platform margin', () => {
  const std = calculateCreditEstimate({
    mode: 'image',
    model: 'gemini-3.1-flash-lite-image',
    aspectRatio: '1:1',
    settings: sampleSettings,
  });
  assert.equal(std.estimatedCredits, 6); // 4 * 1 * 1.5 = 6

  const pro2k = calculateCreditEstimate({
    mode: 'image',
    model: 'gemini-nano-banana-2.1',
    aspectRatio: '16:9',
    resolution: '2K',
    settings: sampleSettings,
  });
  assert.equal(pro2k.estimatedCredits, 12); // 4 * 2 * 1.5 = 12
});

test('calculateCreditEstimate clamps video duration and applies resolution factor', () => {
  const clip = calculateCreditEstimate({
    mode: 'video',
    model: 'gemini-omni-1.2-flash',
    aspectRatio: '16:9',
    durationSeconds: 5,
    resolution: '720p',
    settings: sampleSettings,
  });
  assert.equal(clip.estimatedCredits, 45); // 5 * 6 * 1 * 1.5 = 45
});

test('currency helpers format USD and NGN cleanly', () => {
  assert.equal(formatCurrency(29, 'USD'), '$29.00');
  assert.equal(formatCurrency(45000, 'NGN'), '₦45,000');
  assert.equal(convertUsdToNgn(10, 1600), 16000);
});

test('computeCourseProgress detects 100% completion and certificate eligibility', () => {
  const partial = computeCourseProgress(4, ['l1', 'l2', 'l2']);
  assert.equal(partial.completed, 2);
  assert.equal(partial.percent, 50);
  assert.equal(partial.eligibleForCertificate, false);

  const full = computeCourseProgress(4, ['l1', 'l2', 'l3', 'l4']);
  assert.equal(full.percent, 100);
  assert.equal(full.eligibleForCertificate, true);
});

test('calculateOrderTotals sums items accurately for both currencies', () => {
  const items = [
    { priceUsd: 19, priceNgn: 28000 },
    { priceUsd: 24.5, priceNgn: 36500 },
  ];
  assert.deepEqual(calculateOrderTotals(items, 'USD'), {
    subtotal: 43.5,
    currency: 'USD',
    itemCount: 2,
  });
  assert.deepEqual(calculateOrderTotals(items, 'NGN'), {
    subtotal: 64500,
    currency: 'NGN',
    itemCount: 2,
  });
});

test('validation and certificate code formatting', () => {
  assert.equal(validateEmail('tiana@taistudio.com'), true);
  assert.equal(validateEmail('bad-email'), false);
  assert.equal(validatePrompt('hi').valid, false);
  assert.equal(validatePrompt('A sculptural gold ribbon in obsidian light').valid, true);
  assert.equal(
    generateCertificateCode('cinematic-ai-video', 'a1b2c3d4'),
    'TAI-CERT-2026-CINEMA-A1B2C3',
  );
});
