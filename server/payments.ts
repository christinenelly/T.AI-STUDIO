import crypto from 'node:crypto';
import type { CurrencyCode } from '../src/types/index';
import { signWebhookBody } from './auth';

export type PaymentGatewayId = 'sandbox_webhook' | 'paystack' | 'flutterwave' | 'stripe';

export interface GatewayCapability {
  id: PaymentGatewayId;
  label: string;
  regionNote: string;
  currencies: CurrencyCode[];
  configured: boolean;
  mode: 'test' | 'live_ready' | 'not_configured';
}

export function getPaymentGatewayCapabilities(): GatewayCapability[] {
  return [
    {
      id: 'sandbox_webhook',
      label: 'Sandbox Signed Webhook Checkout',
      regionNote: 'Built-in verifiable test checkout (grants digital entitlements via signed webhook)',
      currencies: ['USD', 'NGN'],
      configured: true,
      mode: 'test',
    },
    {
      id: 'paystack',
      label: 'Paystack (Nigeria & International Cards)',
      regionNote: 'Recommended Nigeria-capable gateway for NGN + USD cards & bank transfers',
      currencies: ['NGN', 'USD'],
      configured: Boolean(process.env.PAYSTACK_SECRET_KEY),
      mode: process.env.PAYSTACK_SECRET_KEY ? 'live_ready' : 'not_configured',
    },
    {
      id: 'flutterwave',
      label: 'Flutterwave (Pan-African & Global)',
      regionNote: 'Supports Nigerian Naira, mobile money, and international card settlement',
      currencies: ['NGN', 'USD'],
      configured: Boolean(process.env.FLUTTERWAVE_SECRET_KEY),
      mode: process.env.FLUTTERWAVE_SECRET_KEY ? 'live_ready' : 'not_configured',
    },
    {
      id: 'stripe',
      label: 'Stripe (Global Candidate)',
      regionNote: 'Evaluated candidate pending Nigerian entity / settlement validation',
      currencies: ['USD'],
      configured: Boolean(process.env.STRIPE_SECRET_KEY),
      mode: process.env.STRIPE_SECRET_KEY ? 'live_ready' : 'not_configured',
    },
  ];
}

export async function initiateCheckoutSession(params: {
  orderId: string;
  gateway: PaymentGatewayId;
  amount: number;
  currency: CurrencyCode;
  customerEmail: string;
  callbackUrl: string;
}): Promise<{
  providerReference: string;
  checkoutMode: 'sandbox_webhook' | 'hosted_redirect';
  redirectUrl?: string;
  sandboxSignedPayload?: { rawBody: string; signature: string };
}> {
  const ref = `TAI-${params.gateway.toUpperCase()}-${crypto.randomBytes(5).toString('hex').toUpperCase()}`;

  if (params.gateway === 'sandbox_webhook') {
    const rawBody = JSON.stringify({
      event: 'charge.success',
      orderId: params.orderId,
      providerReference: ref,
      amount: params.amount,
      currency: params.currency,
    });
    const signature = signWebhookBody(rawBody);
    return {
      providerReference: ref,
      checkoutMode: 'sandbox_webhook',
      sandboxSignedPayload: { rawBody, signature },
    };
  }

  if (params.gateway === 'paystack') {
    const secret = process.env.PAYSTACK_SECRET_KEY;
    if (!secret) {
      throw new Error(
        'Paystack secret key is not configured yet. Use Sandbox Signed Webhook Checkout for testing or add PAYSTACK_SECRET_KEY in environment secrets.',
      );
    }
    const resp = await fetch('https://api.paystack.co/transaction/initialize', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${secret}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email: params.customerEmail,
        amount: Math.round(params.amount * 100),
        currency: params.currency,
        reference: ref,
        callback_url: params.callbackUrl,
        metadata: { orderId: params.orderId },
      }),
    });
    const json = (await resp.json()) as {
      status?: boolean;
      message?: string;
      data?: { authorization_url?: string; reference?: string };
    };
    if (!resp.ok || !json.status || !json.data?.authorization_url) {
      throw new Error(json.message || 'Paystack initialization failed.');
    }
    return {
      providerReference: json.data.reference || ref,
      checkoutMode: 'hosted_redirect',
      redirectUrl: json.data.authorization_url,
    };
  }

  if (params.gateway === 'flutterwave') {
    const secret = process.env.FLUTTERWAVE_SECRET_KEY;
    if (!secret) {
      throw new Error(
        'Flutterwave secret key is not configured yet. Use Sandbox Signed Webhook Checkout for testing or add FLUTTERWAVE_SECRET_KEY in environment secrets.',
      );
    }
    const resp = await fetch('https://api.flutterwave.com/v3/payments', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${secret}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        tx_ref: ref,
        amount: params.amount,
        currency: params.currency,
        redirect_url: params.callbackUrl,
        customer: { email: params.customerEmail },
        meta: { orderId: params.orderId },
      }),
    });
    const json = (await resp.json()) as {
      status?: string;
      message?: string;
      data?: { link?: string };
    };
    if (!resp.ok || json.status !== 'success' || !json.data?.link) {
      throw new Error(json.message || 'Flutterwave initialization failed.');
    }
    return {
      providerReference: ref,
      checkoutMode: 'hosted_redirect',
      redirectUrl: json.data.link,
    };
  }

  throw new Error(
    'Stripe is not configured on this server. Select Sandbox Signed Webhook Checkout to test digital delivery, or configure a Nigeria-capable gateway.',
  );
}
