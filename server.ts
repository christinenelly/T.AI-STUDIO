import 'dotenv/config';
import crypto from 'node:crypto';
import path from 'node:path';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import { db, getPlatformSettings, grantInitialCreditsIfMissing, seedInitialData } from './server/db';
import {
  attachOptionalUser,
  hashPassword,
  requireAdmin,
  requireAuth,
  signToken,
  verifyPassword,
  verifyWebhookSignature,
  type AuthenticatedRequest,
} from './server/auth';
import {
  enhanceCreativePrompt,
  formatAiError,
  generateAssistantReply,
  generateStudioImage,
  generateStudioVideo,
} from './server/ai';
import { getPaymentGatewayCapabilities, initiateCheckoutSession, type PaymentGatewayId } from './server/payments';
import {
  calculateCreditEstimate,
  computeCourseProgress,
  generateCertificateCode,
  validateEmail,
  validatePrompt,
} from './src/lib/economics';
import type { CurrencyCode } from './src/types/index';

seedInitialData();

const app = express();
app.use(express.json({ limit: '15mb' }));

function logAdminAction(
  actorId: string,
  actorEmail: string,
  action: string,
  targetType: string,
  targetId: string,
  details: string,
): void {
  db.prepare(`
    INSERT INTO admin_audit_logs (id, actor_id, actor_email, action, target_type, target_id, details)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(`aud_${crypto.randomBytes(6).toString('hex')}`, actorId, actorEmail, action, targetType, targetId, details);
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 't-ai-studio', timestamp: new Date().toISOString() });
});

app.get('/api/public/bootstrap', attachOptionalUser, (req: AuthenticatedRequest, res) => {
  const settings = getPlatformSettings();
  const products = db
    .prepare("SELECT * FROM products WHERE status = 'published' ORDER BY featured DESC, created_at DESC")
    .all() as Array<Record<string, unknown>>;

  const coursesRaw = db
    .prepare("SELECT * FROM courses WHERE status = 'published' ORDER BY created_at ASC")
    .all() as Array<Record<string, unknown>>;

  const completedSet = new Set<string>();
  if (req.user) {
    const progRows = db
      .prepare('SELECT lesson_id FROM lesson_progress WHERE user_id = ? AND completed = 1')
      .all(req.user.userId) as Array<{ lesson_id: string }>;
    for (const r of progRows) completedSet.add(r.lesson_id);
  }

  const courses = coursesRaw.map((c) => {
    const lessons = db
      .prepare('SELECT * FROM modules_lessons WHERE course_id = ? ORDER BY lesson_order ASC')
      .all(c.id as string) as Array<Record<string, unknown>>;
    return {
      id: c.id,
      slug: c.slug,
      title: c.title,
      subtitle: c.subtitle,
      description: c.description,
      level: c.level,
      durationLabel: c.duration_label,
      coverImageUrl: c.cover_image_url,
      instructorName: c.instructor_name,
      status: c.status,
      createdAt: c.created_at,
      lessons: lessons.map((l) => ({
        id: l.id,
        courseId: l.course_id,
        moduleTitle: l.module_title,
        lessonTitle: l.lesson_title,
        lessonOrder: l.lesson_order,
        durationMinutes: l.duration_minutes,
        contentMarkdown: l.content_markdown,
        resourceNote: l.resource_note,
        completed: completedSet.has(l.id as string),
      })),
    };
  });

  const portfolio = db
    .prepare('SELECT * FROM portfolio_items WHERE published = 1 ORDER BY created_at DESC')
    .all() as Array<Record<string, unknown>>;

  const adminClaimRow = db.prepare('SELECT id FROM admin_credentials WHERE id = 1').get();
  const hasEnvAdminPasscode = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0);

  res.json({
    settings,
    gateways: getPaymentGatewayCapabilities(),
    adminSetup: {
      envPasscodeConfigured: hasEnvAdminPasscode,
      claimed: Boolean(adminClaimRow),
    },
    products: products.map((p) => ({
      id: p.id,
      slug: p.slug,
      title: p.title,
      subtitle: p.subtitle,
      description: p.description,
      category: p.category,
      format: p.format,
      priceUsd: p.price_usd,
      priceNgn: p.price_ngn,
      coverImageUrl: p.cover_image_url,
      previewExcerpt: p.preview_excerpt,
      selarUrl: p.selar_url,
      status: p.status,
      featured: Boolean(p.featured),
      createdAt: p.created_at,
    })),
    courses,
    portfolio: portfolio.map((item) => ({
      id: item.id,
      title: item.title,
      category: item.category,
      provenance: item.provenance,
      summary: item.summary,
      toolsUsed: item.tools_used,
      promptExcerpt: item.prompt_excerpt,
      mediaUrl: item.media_url,
      mediaType: item.media_type,
      yearLabel: item.year_label,
      permissionNote: item.permission_note,
      published: Boolean(item.published),
      createdAt: item.created_at,
    })),
  });
});

// ================= AUTHENTICATION =================

app.post('/api/auth/register', (req, res) => {
  const { email, password, displayName } = req.body as {
    email?: string;
    password?: string;
    displayName?: string;
  };
  if (!email || !validateEmail(email)) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }
  if (!password || password.length < 8) {
    res.status(400).json({ error: 'Password must be at least 8 characters long.' });
    return;
  }
  const cleanName = (displayName ?? '').trim();
  if (cleanName.length < 2) {
    res.status(400).json({ error: 'Please enter your display name.' });
    return;
  }

  const normalizedEmail = email.trim().toLowerCase();
  const existing = db.prepare('SELECT id FROM profiles WHERE email = ?').get(normalizedEmail);
  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const userId = `usr_${crypto.randomBytes(8).toString('hex')}`;
  const settings = getPlatformSettings();

  db.prepare(`
    INSERT INTO profiles (id, email, password_hash, display_name, role)
    VALUES (?, ?, ?, ?, 'member')
  `).run(userId, normalizedEmail, hashPassword(password), cleanName);

  grantInitialCreditsIfMissing(userId, settings.freeStarterCredits);

  const token = signToken({ userId, email: normalizedEmail, role: 'member' });
  res.status(201).json({
    token,
    user: {
      id: userId,
      email: normalizedEmail,
      displayName: cleanName,
      role: 'member',
      avatarUrl: null,
      createdAt: new Date().toISOString(),
    },
  });
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body as { email?: string; password?: string };
  if (!email || !password) {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }
  const row = db
    .prepare('SELECT * FROM profiles WHERE email = ?')
    .get(email.trim().toLowerCase()) as
    | {
        id: string;
        email: string;
        password_hash: string;
        display_name: string;
        avatar_url: string | null;
        role: 'member' | 'creator' | 'admin';
        created_at: string;
      }
    | undefined;

  if (!row || !verifyPassword(password, row.password_hash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  const settings = getPlatformSettings();
  grantInitialCreditsIfMissing(row.id, settings.freeStarterCredits);

  const token = signToken({ userId: row.id, email: row.email, role: row.role });
  res.json({
    token,
    user: {
      id: row.id,
      email: row.email,
      displayName: row.display_name,
      role: row.role,
      avatarUrl: row.avatar_url,
      createdAt: row.created_at,
    },
  });
});

app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
  const row = db.prepare('SELECT * FROM profiles WHERE id = ?').get(req.user!.userId) as
    | {
        id: string;
        email: string;
        display_name: string;
        avatar_url: string | null;
        role: 'member' | 'creator' | 'admin';
        created_at: string;
      }
    | undefined;
  if (!row) {
    res.status(404).json({ error: 'Account not found.' });
    return;
  }
  const creditRow = db.prepare('SELECT * FROM credit_accounts WHERE user_id = ?').get(row.id) as
    | { user_id: string; balance: number; reserved: number; updated_at: string }
    | undefined;
  const entitlements = db
    .prepare('SELECT product_id FROM entitlements WHERE user_id = ?')
    .all(row.id) as Array<{ product_id: string }>;

  res.json({
    user: {
      id: row.id,
      email: row.email,
      displayName: row.display_name,
      role: row.role,
      avatarUrl: row.avatar_url,
      createdAt: row.created_at,
    },
    credits: creditRow
      ? {
          userId: creditRow.user_id,
          balance: creditRow.balance,
          reserved: creditRow.reserved,
          updatedAt: creditRow.updated_at,
        }
      : { userId: row.id, balance: 0, reserved: 0, updatedAt: new Date().toISOString() },
    entitledProductIds: entitlements.map((e) => e.product_id),
  });
});

app.patch('/api/auth/profile', requireAuth, (req: AuthenticatedRequest, res) => {
  const { displayName } = req.body as { displayName?: string };
  const clean = (displayName ?? '').trim();
  if (clean.length < 2) {
    res.status(400).json({ error: 'Display name must be at least 2 characters.' });
    return;
  }
  db.prepare('UPDATE profiles SET display_name = ? WHERE id = ?').run(clean, req.user!.userId);
  res.json({ ok: true, displayName: clean });
});

app.post('/api/auth/claim-admin', requireAuth, (req: AuthenticatedRequest, res) => {
  const { passcode } = req.body as { passcode?: string };
  if (!passcode || passcode.trim().length < 6) {
    res.status(400).json({ error: 'Please enter an admin passcode of at least 6 characters.' });
    return;
  }

  const envPasscode = process.env.ADMIN_PASSCODE?.trim();
  if (envPasscode && envPasscode.length > 0) {
    const supplied = Buffer.from(passcode.trim());
    const expected = Buffer.from(envPasscode);
    if (supplied.length !== expected.length || !crypto.timingSafeEqual(supplied, expected)) {
      res.status(403).json({ error: 'Admin passcode does not match server configuration.' });
      return;
    }
    db.prepare("UPDATE profiles SET role = 'admin' WHERE id = ?").run(req.user!.userId);
    const token = signToken({ userId: req.user!.userId, email: req.user!.email, role: 'admin' });
    logAdminAction(req.user!.userId, req.user!.email, 'ADMIN_VERIFIED', 'profile', req.user!.userId, 'Authenticated via server ADMIN_PASSCODE');
    res.json({ token, role: 'admin' });
    return;
  }

  const existing = db.prepare('SELECT * FROM admin_credentials WHERE id = 1').get() as
    | { claimed_by_user_id: string; passcode_hash: string }
    | undefined;

  if (!existing) {
    db.exec('BEGIN IMMEDIATE');
    try {
      const checkAgain = db.prepare('SELECT id FROM admin_credentials WHERE id = 1').get();
      if (checkAgain) {
        db.exec('ROLLBACK');
        res.status(409).json({ error: 'Admin role has already been claimed.' });
        return;
      }
      db.prepare('INSERT INTO admin_credentials (id, claimed_by_user_id, passcode_hash) VALUES (1, ?, ?)').run(
        req.user!.userId,
        hashPassword(passcode.trim()),
      );
      db.prepare("UPDATE profiles SET role = 'admin' WHERE id = ?").run(req.user!.userId);
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
    const token = signToken({ userId: req.user!.userId, email: req.user!.email, role: 'admin' });
    logAdminAction(req.user!.userId, req.user!.email, 'ADMIN_CLAIMED', 'profile', req.user!.userId, 'First-run founder admin access claimed');
    res.json({ token, role: 'admin' });
    return;
  }

  if (!verifyPassword(passcode.trim(), existing.passcode_hash)) {
    res.status(403).json({ error: 'Incorrect founder admin passcode.' });
    return;
  }
  db.prepare("UPDATE profiles SET role = 'admin' WHERE id = ?").run(req.user!.userId);
  const token = signToken({ userId: req.user!.userId, email: req.user!.email, role: 'admin' });
  logAdminAction(req.user!.userId, req.user!.email, 'ADMIN_ELEVATED', 'profile', req.user!.userId, 'Verified with claimed admin passcode');
  res.json({ token, role: 'admin' });
});

// ================= CONTACT =================

app.post('/api/contact', (req, res) => {
  const { name, email, inquiryType, message } = req.body as {
    name?: string;
    email?: string;
    inquiryType?: string;
    message?: string;
  };
  if (!name || name.trim().length < 2) {
    res.status(400).json({ error: 'Please provide your name.' });
    return;
  }
  if (!email || !validateEmail(email)) {
    res.status(400).json({ error: 'Please provide a valid email address.' });
    return;
  }
  if (!message || message.trim().length < 10) {
    res.status(400).json({ error: 'Please enter a message of at least 10 characters.' });
    return;
  }
  const id = `inq_${crypto.randomBytes(6).toString('hex')}`;
  db.prepare(`
    INSERT INTO contact_inquiries (id, name, email, inquiry_type, message)
    VALUES (?, ?, ?, ?, ?)
  `).run(id, name.trim(), email.trim(), (inquiryType || 'General Inquiry').trim(), message.trim());

  res.status(201).json({ ok: true, id, message: 'Your inquiry has been received by T.AI STUDIO.' });
});

// ================= MARKETPLACE & CHECKOUT =================

app.post('/api/checkout/initiate', requireAuth, async (req: AuthenticatedRequest, res) => {
  const { productIds, currency, gateway } = req.body as {
    productIds?: string[];
    currency?: CurrencyCode;
    gateway?: PaymentGatewayId;
  };

  if (!Array.isArray(productIds) || productIds.length === 0) {
    res.status(400).json({ error: 'Your cart is empty.' });
    return;
  }
  const curr: CurrencyCode = currency === 'NGN' ? 'NGN' : 'USD';
  const gw: PaymentGatewayId = gateway || 'sandbox_webhook';

  const uniqueIds = Array.from(new Set(productIds));
  const placeholders = uniqueIds.map(() => '?').join(',');
  const products = db
    .prepare(`SELECT * FROM products WHERE id IN (${placeholders}) AND status = 'published'`)
    .all(...uniqueIds) as Array<{
    id: string;
    title: string;
    price_usd: number;
    price_ngn: number;
  }>;

  if (products.length === 0) {
    res.status(404).json({ error: 'Selected products were not found.' });
    return;
  }

  const totalAmount = products.reduce(
    (sum, p) => sum + (curr === 'NGN' ? p.price_ngn : p.price_usd),
    0,
  );
  const orderId = `ord_${crypto.randomBytes(6).toString('hex')}`;

  try {
    const session = await initiateCheckoutSession({
      orderId,
      gateway: gw,
      amount: totalAmount,
      currency: curr,
      customerEmail: req.user!.email,
      callbackUrl: `${process.env.APP_URL || 'http://localhost:3000'}/dashboard`,
    });

    db.exec('BEGIN IMMEDIATE');
    try {
      db.prepare(`
        INSERT INTO orders (id, user_id, total_amount, currency, payment_status, order_status, payment_provider, provider_reference)
        VALUES (?, ?, ?, ?, 'pending', 'created', ?, ?)
      `).run(orderId, req.user!.userId, totalAmount, curr, gw, session.providerReference);

      const insertItem = db.prepare(`
        INSERT INTO order_items (id, order_id, product_id, title_snapshot, price_snapshot)
        VALUES (?, ?, ?, ?, ?)
      `);
      for (const p of products) {
        insertItem.run(
          `oi_${crypto.randomBytes(6).toString('hex')}`,
          orderId,
          p.id,
          p.title,
          curr === 'NGN' ? p.price_ngn : p.price_usd,
        );
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    res.status(201).json({
      orderId,
      providerReference: session.providerReference,
      checkoutMode: session.checkoutMode,
      redirectUrl: session.redirectUrl,
      sandboxSignedPayload: session.sandboxSignedPayload,
    });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Checkout initiation failed.' });
  }
});

app.post('/api/webhooks/payment', (req, res) => {
  const signature = req.headers['x-tai-signature'];
  const { rawBody } = req.body as { rawBody?: string };

  if (typeof signature !== 'string' || typeof rawBody !== 'string') {
    res.status(400).json({ error: 'Missing webhook signature or payload.' });
    return;
  }
  if (!verifyWebhookSignature(rawBody, signature)) {
    res.status(401).json({ error: 'Invalid webhook signature.' });
    return;
  }

  let parsed: {
    event: string;
    orderId?: string;
    providerReference: string;
    creditPackCredits?: number;
    userId?: string;
  };
  try {
    parsed = JSON.parse(rawBody);
  } catch {
    res.status(400).json({ error: 'Malformed webhook JSON.' });
    return;
  }

  if (parsed.event === 'credits.topup' && parsed.userId && parsed.creditPackCredits) {
    db.exec('BEGIN IMMEDIATE');
    try {
      const acct = db.prepare('SELECT balance FROM credit_accounts WHERE user_id = ?').get(parsed.userId) as
        | { balance: number }
        | undefined;
      const newBalance = (acct?.balance ?? 0) + parsed.creditPackCredits;
      db.prepare('UPDATE credit_accounts SET balance = ?, updated_at = datetime(\'now\') WHERE user_id = ?').run(
        newBalance,
        parsed.userId,
      );
      db.prepare(`
        INSERT INTO credit_transactions (id, user_id, tx_type, amount, balance_after, reference_id, note)
        VALUES (?, ?, 'purchase', ?, ?, ?, ?)
      `).run(
        `tx_${crypto.randomBytes(6).toString('hex')}`,
        parsed.userId,
        parsed.creditPackCredits,
        newBalance,
        parsed.providerReference,
        `Credit pack purchase (${parsed.creditPackCredits} credits)`,
      );
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
    res.json({ verified: true, event: 'credits.topup' });
    return;
  }

  if (parsed.event === 'charge.success' && parsed.orderId) {
    const order = db.prepare('SELECT * FROM orders WHERE id = ? AND provider_reference = ?').get(
      parsed.orderId,
      parsed.providerReference,
    ) as { id: string; user_id: string; payment_status: string } | undefined;

    if (!order) {
      res.status(404).json({ error: 'Order reference not found.' });
      return;
    }

    if (order.payment_status !== 'paid') {
      const items = db
        .prepare('SELECT product_id FROM order_items WHERE order_id = ?')
        .all(order.id) as Array<{ product_id: string }>;

      db.exec('BEGIN IMMEDIATE');
      try {
        db.prepare("UPDATE orders SET payment_status = 'paid', order_status = 'fulfilled' WHERE id = ?").run(order.id);
        const insertEnt = db.prepare(`
          INSERT OR IGNORE INTO entitlements (id, user_id, product_id, order_id)
          VALUES (?, ?, ?, ?)
        `);
        for (const item of items) {
          insertEnt.run(`ent_${crypto.randomBytes(6).toString('hex')}`, order.user_id, item.product_id, order.id);
        }
        db.exec('COMMIT');
      } catch (err) {
        db.exec('ROLLBACK');
        throw err;
      }
    }

    res.json({ verified: true, orderId: order.id, status: 'fulfilled' });
    return;
  }

  res.status(400).json({ error: 'Unsupported webhook event.' });
});

app.get('/api/orders', requireAuth, (req: AuthenticatedRequest, res) => {
  const orders = db
    .prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC')
    .all(req.user!.userId) as Array<Record<string, unknown>>;

  const enriched = orders.map((o) => {
    const items = db
      .prepare('SELECT * FROM order_items WHERE order_id = ?')
      .all(o.id as string) as Array<Record<string, unknown>>;
    return {
      id: o.id,
      userId: o.user_id,
      totalAmount: o.total_amount,
      currency: o.currency,
      paymentStatus: o.payment_status,
      orderStatus: o.order_status,
      paymentProvider: o.payment_provider,
      providerReference: o.provider_reference,
      createdAt: o.created_at,
      items: items.map((i) => ({
        id: i.id,
        orderId: i.order_id,
        productId: i.product_id,
        titleSnapshot: i.title_snapshot,
        priceSnapshot: i.price_snapshot,
      })),
    };
  });

  res.json({ orders: enriched });
});

app.get('/api/products/:productId/download', requireAuth, (req: AuthenticatedRequest, res) => {
  const { productId } = req.params;
  const entitlement = db
    .prepare('SELECT id FROM entitlements WHERE user_id = ? AND product_id = ?')
    .get(req.user!.userId, productId);

  if (!entitlement && req.user!.role !== 'admin') {
    res.status(403).json({ error: 'Purchase required before downloading this digital resource.' });
    return;
  }

  const file = db
    .prepare('SELECT * FROM product_files WHERE product_id = ? LIMIT 1')
    .get(productId) as
    | { file_name: string; file_type: string; content_body: string }
    | undefined;

  if (!file) {
    res.status(404).json({ error: 'No downloadable file attached to this product.' });
    return;
  }

  res.json({
    fileName: file.file_name,
    fileType: file.file_type,
    contentBody: file.content_body,
  });
});

// ================= LEARNING HUB & CERTIFICATES =================

app.post('/api/courses/:courseId/lessons/:lessonId/toggle', requireAuth, (req: AuthenticatedRequest, res) => {
  const { courseId, lessonId } = req.params;
  const lesson = db
    .prepare('SELECT id FROM modules_lessons WHERE id = ? AND course_id = ?')
    .get(lessonId, courseId);
  if (!lesson) {
    res.status(404).json({ error: 'Lesson not found.' });
    return;
  }

  const existing = db
    .prepare('SELECT id, completed FROM lesson_progress WHERE user_id = ? AND lesson_id = ?')
    .get(req.user!.userId, lessonId) as { id: string; completed: number } | undefined;

  let completed = true;
  if (existing) {
    completed = existing.completed === 0;
    db.prepare("UPDATE lesson_progress SET completed = ?, completed_at = datetime('now') WHERE id = ?").run(
      completed ? 1 : 0,
      existing.id,
    );
  } else {
    db.prepare(`
      INSERT INTO lesson_progress (id, user_id, course_id, lesson_id, completed)
      VALUES (?, ?, ?, ?, 1)
    `).run(`lp_${crypto.randomBytes(6).toString('hex')}`, req.user!.userId, courseId, lessonId);
  }

  res.json({ ok: true, lessonId, completed });
});

app.post('/api/courses/:courseId/certificate', requireAuth, (req: AuthenticatedRequest, res) => {
  const { courseId } = req.params;
  const course = db.prepare('SELECT * FROM courses WHERE id = ?').get(courseId) as
    | { id: string; slug: string; title: string }
    | undefined;
  if (!course) {
    res.status(404).json({ error: 'Course not found.' });
    return;
  }

  const lessons = db
    .prepare('SELECT id FROM modules_lessons WHERE course_id = ?')
    .all(courseId) as Array<{ id: string }>;
  const completedRows = db
    .prepare('SELECT lesson_id FROM lesson_progress WHERE user_id = ? AND course_id = ? AND completed = 1')
    .all(req.user!.userId, courseId) as Array<{ lesson_id: string }>;

  const progress = computeCourseProgress(
    lessons.length,
    completedRows.map((r) => r.lesson_id),
  );
  if (!progress.eligibleForCertificate) {
    res.status(400).json({
      error: `Complete all ${progress.total} lessons first (${progress.completed}/${progress.total} completed).`,
    });
    return;
  }

  const existing = db
    .prepare('SELECT * FROM certificates WHERE user_id = ? AND course_id = ?')
    .get(req.user!.userId, courseId) as Record<string, unknown> | undefined;

  if (existing) {
    res.json({
      certificate: {
        id: existing.id,
        certificateCode: existing.certificate_code,
        userId: existing.user_id,
        courseId: existing.course_id,
        learnerName: existing.learner_name,
        courseTitle: existing.course_title,
        issuedAt: existing.issued_at,
        verificationStatus: existing.verification_status,
      },
    });
    return;
  }

  const profile = db
    .prepare('SELECT display_name FROM profiles WHERE id = ?')
    .get(req.user!.userId) as { display_name: string };

  const certId = `cert_${crypto.randomBytes(6).toString('hex')}`;
  const code = generateCertificateCode(course.slug, crypto.randomBytes(4).toString('hex'));

  db.prepare(`
    INSERT INTO certificates (id, certificate_code, user_id, course_id, learner_name, course_title)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(certId, code, req.user!.userId, courseId, profile.display_name, course.title);

  const created = db.prepare('SELECT * FROM certificates WHERE id = ?').get(certId) as Record<string, unknown>;
  res.status(201).json({
    certificate: {
      id: created.id,
      certificateCode: created.certificate_code,
      userId: created.user_id,
      courseId: created.course_id,
      learnerName: created.learner_name,
      courseTitle: created.course_title,
      issuedAt: created.issued_at,
      verificationStatus: created.verification_status,
    },
  });
});

app.get('/api/certificates/mine', requireAuth, (req: AuthenticatedRequest, res) => {
  const rows = db
    .prepare('SELECT * FROM certificates WHERE user_id = ? ORDER BY issued_at DESC')
    .all(req.user!.userId) as Array<Record<string, unknown>>;
  res.json({
    certificates: rows.map((c) => ({
      id: c.id,
      certificateCode: c.certificate_code,
      userId: c.user_id,
      courseId: c.course_id,
      learnerName: c.learner_name,
      courseTitle: c.course_title,
      issuedAt: c.issued_at,
      verificationStatus: c.verification_status,
    })),
  });
});

app.get('/api/certificates/verify/:code', (req, res) => {
  const code = req.params.code.trim().toUpperCase();
  const c = db.prepare('SELECT * FROM certificates WHERE certificate_code = ?').get(code) as
    | Record<string, unknown>
    | undefined;
  if (!c) {
    res.status(404).json({ valid: false, error: 'Certificate code not found in T.AI STUDIO registry.' });
    return;
  }
  res.json({
    valid: c.verification_status === 'valid',
    certificate: {
      id: c.id,
      certificateCode: c.certificate_code,
      learnerName: c.learner_name,
      courseTitle: c.course_title,
      issuedAt: c.issued_at,
      verificationStatus: c.verification_status,
    },
  });
});

// ================= PROJECTS, ASSETS, CREDITS & AI STUDIO =================

app.get('/api/projects', requireAuth, (req: AuthenticatedRequest, res) => {
  const rows = db
    .prepare(`
      SELECT p.*, (SELECT COUNT(*) FROM assets a WHERE a.project_id = p.id) as asset_count
      FROM projects p WHERE p.user_id = ? ORDER BY p.created_at DESC
    `)
    .all(req.user!.userId) as Array<Record<string, unknown>>;
  res.json({
    projects: rows.map((p) => ({
      id: p.id,
      userId: p.user_id,
      title: p.title,
      description: p.description,
      category: p.category,
      createdAt: p.created_at,
      assetCount: p.asset_count,
    })),
  });
});

app.post('/api/projects', requireAuth, (req: AuthenticatedRequest, res) => {
  const { title, description, category } = req.body as {
    title?: string;
    description?: string;
    category?: string;
  };
  if (!title || title.trim().length < 2) {
    res.status(400).json({ error: 'Project title must be at least 2 characters.' });
    return;
  }
  const id = `proj_${crypto.randomBytes(6).toString('hex')}`;
  db.prepare(`
    INSERT INTO projects (id, user_id, title, description, category)
    VALUES (?, ?, ?, ?, ?)
  `).run(id, req.user!.userId, title.trim(), (description || '').trim(), (category || 'AI Creative Project').trim());

  res.status(201).json({
    project: {
      id,
      userId: req.user!.userId,
      title: title.trim(),
      description: (description || '').trim(),
      category: (category || 'AI Creative Project').trim(),
      createdAt: new Date().toISOString(),
      assetCount: 0,
    },
  });
});

app.delete('/api/projects/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const result = db
    .prepare('DELETE FROM projects WHERE id = ? AND user_id = ?')
    .run(req.params.id, req.user!.userId);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Project not found.' });
    return;
  }
  res.json({ ok: true });
});

app.get('/api/assets', requireAuth, (req: AuthenticatedRequest, res) => {
  const rows = db
    .prepare('SELECT * FROM assets WHERE user_id = ? ORDER BY created_at DESC')
    .all(req.user!.userId) as Array<Record<string, unknown>>;
  res.json({
    assets: rows.map((a) => ({
      id: a.id,
      userId: a.user_id,
      projectId: a.project_id,
      assetType: a.asset_type,
      title: a.title,
      promptUsed: a.prompt_used,
      mimeType: a.mime_type,
      storageUrl: a.storage_url,
      aspectRatio: a.aspect_ratio,
      createdAt: a.created_at,
    })),
  });
});

app.patch('/api/assets/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const { projectId, title } = req.body as { projectId?: string | null; title?: string };
  const existing = db
    .prepare('SELECT id FROM assets WHERE id = ? AND user_id = ?')
    .get(req.params.id, req.user!.userId);
  if (!existing) {
    res.status(404).json({ error: 'Asset not found.' });
    return;
  }
  if (projectId !== undefined) {
    db.prepare('UPDATE assets SET project_id = ? WHERE id = ? AND user_id = ?').run(
      projectId,
      req.params.id,
      req.user!.userId,
    );
  }
  if (title && title.trim()) {
    db.prepare('UPDATE assets SET title = ? WHERE id = ? AND user_id = ?').run(
      title.trim(),
      req.params.id,
      req.user!.userId,
    );
  }
  res.json({ ok: true });
});

app.delete('/api/assets/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const result = db
    .prepare('DELETE FROM assets WHERE id = ? AND user_id = ?')
    .run(req.params.id, req.user!.userId);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Asset not found.' });
    return;
  }
  res.json({ ok: true });
});

app.get('/api/credits', requireAuth, (req: AuthenticatedRequest, res) => {
  const acct = db.prepare('SELECT * FROM credit_accounts WHERE user_id = ?').get(req.user!.userId) as
    | { user_id: string; balance: number; reserved: number; updated_at: string }
    | undefined;
  const txs = db
    .prepare('SELECT * FROM credit_transactions WHERE user_id = ? ORDER BY created_at DESC LIMIT 50')
    .all(req.user!.userId) as Array<Record<string, unknown>>;
  res.json({
    account: acct
      ? {
          userId: acct.user_id,
          balance: acct.balance,
          reserved: acct.reserved,
          updatedAt: acct.updated_at,
        }
      : { userId: req.user!.userId, balance: 0, reserved: 0, updatedAt: new Date().toISOString() },
    transactions: txs.map((t) => ({
      id: t.id,
      userId: t.user_id,
      txType: t.tx_type,
      amount: t.amount,
      balanceAfter: t.balance_after,
      referenceId: t.reference_id,
      note: t.note,
      createdAt: t.created_at,
    })),
  });
});

app.post('/api/credits/topup', requireAuth, (req: AuthenticatedRequest, res) => {
  const { credits } = req.body as { credits?: number };
  const amount = Number(credits);
  if (![25, 60, 150].includes(amount)) {
    res.status(400).json({ error: 'Select a valid credit pack (25, 60, or 150 credits).' });
    return;
  }
  const ref = `TOPUP-${crypto.randomBytes(5).toString('hex').toUpperCase()}`;
  const rawBody = JSON.stringify({
    event: 'credits.topup',
    userId: req.user!.userId,
    creditPackCredits: amount,
    providerReference: ref,
  });

  db.exec('BEGIN IMMEDIATE');
  try {
    const acct = db.prepare('SELECT balance FROM credit_accounts WHERE user_id = ?').get(req.user!.userId) as
      | { balance: number }
      | undefined;
    const newBalance = (acct?.balance ?? 0) + amount;
    db.prepare("UPDATE credit_accounts SET balance = ?, updated_at = datetime('now') WHERE user_id = ?").run(
      newBalance,
      req.user!.userId,
    );
    db.prepare(`
      INSERT INTO credit_transactions (id, user_id, tx_type, amount, balance_after, reference_id, note)
      VALUES (?, ?, 'purchase', ?, ?, ?, ?)
    `).run(
      `tx_${crypto.randomBytes(6).toString('hex')}`,
      req.user!.userId,
      amount,
      newBalance,
      ref,
      `Sandbox credit pack top-up (+${amount} credits)`,
    );
    db.exec('COMMIT');
    res.json({ ok: true, balance: newBalance, reference: ref, payloadPreview: rawBody });
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
});

app.post('/api/studio/estimate', (req, res) => {
  const { mode, model, aspectRatio, durationSeconds, resolution } = req.body as {
    mode?: 'image' | 'video';
    model?: string;
    aspectRatio?: string;
    durationSeconds?: number;
    resolution?: '360p' | '720p' | '1080p' | '1K' | '2K';
  };
  const settings = getPlatformSettings();
  const estimate = calculateCreditEstimate({
    mode: mode === 'video' ? 'video' : 'image',
    model: model || (mode === 'video' ? 'gemini-omni-1.2-flash' : 'gemini-3.1-flash-lite-image'),
    aspectRatio: aspectRatio || '16:9',
    durationSeconds,
    resolution,
    settings,
  });
  res.json(estimate);
});

app.post('/api/studio/enhance-prompt', requireAuth, async (req, res) => {
  const { prompt, mode } = req.body as { prompt?: string; mode?: 'image' | 'video' };
  const check = validatePrompt(prompt || '');
  if (!check.valid) {
    res.status(400).json({ error: check.reason });
    return;
  }
  try {
    const enhanced = await enhanceCreativePrompt(prompt!.trim(), mode === 'video' ? 'video' : 'image');
    res.json({ enhancedPrompt: enhanced, model: 'gemini-4-hydrogen' });
  } catch (err) {
    const formatted = formatAiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.get('/api/studio/jobs', requireAuth, (req: AuthenticatedRequest, res) => {
  const rows = db
    .prepare('SELECT * FROM generation_jobs WHERE user_id = ? ORDER BY created_at DESC LIMIT 30')
    .all(req.user!.userId) as Array<Record<string, unknown>>;
  res.json({
    jobs: rows.map((j) => ({
      id: j.id,
      userId: j.user_id,
      projectId: j.project_id,
      mode: j.mode,
      provider: j.provider,
      model: j.model,
      prompt: j.prompt,
      settingsJson: j.settings_json,
      status: j.status,
      providerJobId: j.provider_job_id,
      estimatedCredits: j.estimated_credits,
      providerCostUsd: j.provider_cost_usd,
      failureReason: j.failure_reason,
      assetId: j.asset_id,
      createdAt: j.created_at,
    })),
  });
});

app.post('/api/studio/generate', requireAuth, async (req: AuthenticatedRequest, res) => {
  const { mode, model, prompt, aspectRatio, durationSeconds, resolution, projectId, referenceImageDataUrl } =
    req.body as {
      mode?: 'image' | 'video';
      model?: string;
      prompt?: string;
      aspectRatio?: '1:1' | '3:4' | '4:3' | '9:16' | '16:9';
      durationSeconds?: number;
      resolution?: '360p' | '720p' | '1080p' | '1K' | '2K';
      projectId?: string | null;
      referenceImageDataUrl?: string | null;
    };

  const check = validatePrompt(prompt || '');
  if (!check.valid) {
    res.status(400).json({ error: check.reason });
    return;
  }

  const cleanMode = mode === 'video' ? 'video' : 'image';
  const cleanModel =
    cleanMode === 'video'
      ? 'gemini-omni-1.2-flash'
      : model === 'gemini-nano-banana-2.1'
        ? 'gemini-nano-banana-2.1'
        : 'gemini-3.1-flash-lite-image';

  const settings = getPlatformSettings();
  const estimate = calculateCreditEstimate({
    mode: cleanMode,
    model: cleanModel,
    aspectRatio: aspectRatio || '16:9',
    durationSeconds,
    resolution,
    settings,
  });

  const userId = req.user!.userId;
  const jobId = `job_${crypto.randomBytes(6).toString('hex')}`;

  // Step 4: Reserve credits atomically in ledger before calling provider
  db.exec('BEGIN IMMEDIATE');
  try {
    const acct = db
      .prepare('SELECT balance, reserved FROM credit_accounts WHERE user_id = ?')
      .get(userId) as { balance: number; reserved: number } | undefined;

    if (!acct || acct.balance < estimate.estimatedCredits) {
      db.exec('ROLLBACK');
      res.status(402).json({
        error: `Insufficient credits. This generation requires ${estimate.estimatedCredits} credits, and your balance is ${acct?.balance ?? 0}.`,
      });
      return;
    }

    const afterReserve = acct.balance - estimate.estimatedCredits;
    db.prepare(
      "UPDATE credit_accounts SET balance = ?, reserved = reserved + ?, updated_at = datetime('now') WHERE user_id = ?",
    ).run(afterReserve, estimate.estimatedCredits, userId);

    db.prepare(`
      INSERT INTO credit_transactions (id, user_id, tx_type, amount, balance_after, reference_id, note)
      VALUES (?, ?, 'reserve', ?, ?, ?, ?)
    `).run(
      `tx_${crypto.randomBytes(6).toString('hex')}`,
      userId,
      -estimate.estimatedCredits,
      afterReserve,
      jobId,
      `Reserved ${estimate.estimatedCredits} credits for ${cleanMode} generation`,
    );

    db.prepare(`
      INSERT INTO generation_jobs (
        id, user_id, project_id, mode, provider, model, prompt, settings_json,
        status, estimated_credits, provider_cost_usd
      ) VALUES (?, ?, ?, ?, 'Google Gemini API', ?, ?, ?, 'running', ?, ?)
    `).run(
      jobId,
      userId,
      projectId || null,
      cleanMode,
      cleanModel,
      prompt!.trim(),
      JSON.stringify({ aspectRatio, durationSeconds, resolution }),
      estimate.estimatedCredits,
      estimate.estimatedProviderCostUsd,
    );

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  try {
    if (cleanMode === 'image') {
      const result = await generateStudioImage({
        prompt: prompt!.trim(),
        aspectRatio: aspectRatio || '1:1',
        model: cleanModel as 'gemini-3.1-flash-lite-image' | 'gemini-nano-banana-2.1',
        referenceImageDataUrl,
      });

      const assetId = `ast_${crypto.randomBytes(6).toString('hex')}`;
      db.exec('BEGIN IMMEDIATE');
      try {
        db.prepare(`
          INSERT INTO assets (id, user_id, project_id, asset_type, title, prompt_used, mime_type, storage_url, aspect_ratio)
          VALUES (?, ?, ?, 'image', ?, ?, ?, ?, ?)
        `).run(
          assetId,
          userId,
          projectId || null,
          prompt!.trim().slice(0, 64),
          prompt!.trim(),
          result.mimeType,
          result.dataUrl,
          aspectRatio || '1:1',
        );

        db.prepare(
          "UPDATE credit_accounts SET reserved = MAX(0, reserved - ?), updated_at = datetime('now') WHERE user_id = ?",
        ).run(estimate.estimatedCredits, userId);

        const acct = db.prepare('SELECT balance FROM credit_accounts WHERE user_id = ?').get(userId) as {
          balance: number;
        };
        db.prepare(`
          INSERT INTO credit_transactions (id, user_id, tx_type, amount, balance_after, reference_id, note)
          VALUES (?, ?, 'debit', 0, ?, ?, ?)
        `).run(
          `tx_${crypto.randomBytes(6).toString('hex')}`,
          userId,
          acct.balance,
          jobId,
          `Finalized ${estimate.estimatedCredits} credit debit for completed image`,
        );

        db.prepare("UPDATE generation_jobs SET status = 'completed', asset_id = ? WHERE id = ?").run(assetId, jobId);
        db.exec('COMMIT');
      } catch (err) {
        db.exec('ROLLBACK');
        throw err;
      }

      res.json({ jobId, assetId, status: 'completed', assetUrl: result.dataUrl });
      return;
    }

    const videoResult = await generateStudioVideo({
      prompt: prompt!.trim(),
      aspectRatio: aspectRatio === '9:16' ? '9:16' : '16:9',
      durationSeconds: durationSeconds || 5,
      resolution: resolution === '1080p' || resolution === '360p' ? resolution : '720p',
      referenceImageDataUrl,
    });

    const assetId = `ast_${crypto.randomBytes(6).toString('hex')}`;
    db.exec('BEGIN IMMEDIATE');
    try {
      db.prepare(`
        INSERT INTO assets (id, user_id, project_id, asset_type, title, prompt_used, mime_type, storage_url, aspect_ratio)
        VALUES (?, ?, ?, 'video', ?, ?, ?, ?, ?)
      `).run(
        assetId,
        userId,
        projectId || null,
        prompt!.trim().slice(0, 64),
        prompt!.trim(),
        videoResult.mimeType,
        videoResult.dataUrl,
        aspectRatio === '9:16' ? '9:16' : '16:9',
      );

      db.prepare(
        "UPDATE credit_accounts SET reserved = MAX(0, reserved - ?), updated_at = datetime('now') WHERE user_id = ?",
      ).run(estimate.estimatedCredits, userId);

      const acct = db.prepare('SELECT balance FROM credit_accounts WHERE user_id = ?').get(userId) as {
        balance: number;
      };
      db.prepare(`
        INSERT INTO credit_transactions (id, user_id, tx_type, amount, balance_after, reference_id, note)
        VALUES (?, ?, 'debit', 0, ?, ?, ?)
      `).run(
        `tx_${crypto.randomBytes(6).toString('hex')}`,
        userId,
        acct.balance,
        jobId,
        `Finalized ${estimate.estimatedCredits} credit debit for completed video`,
      );

      db.prepare(
        "UPDATE generation_jobs SET status = 'completed', provider_job_id = ?, asset_id = ? WHERE id = ?",
      ).run(videoResult.interactionId, assetId, jobId);
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    res.json({ jobId, assetId, status: 'completed', assetUrl: videoResult.dataUrl });
  } catch (err) {
    // Step 8: Release & refund reserved credits automatically on failure
    const formatted = formatAiError(err);
    db.exec('BEGIN IMMEDIATE');
    try {
      const acct = db.prepare('SELECT balance FROM credit_accounts WHERE user_id = ?').get(userId) as {
        balance: number;
      };
      const refundedBalance = acct.balance + estimate.estimatedCredits;
      db.prepare(
        "UPDATE credit_accounts SET balance = ?, reserved = MAX(0, reserved - ?), updated_at = datetime('now') WHERE user_id = ?",
      ).run(refundedBalance, estimate.estimatedCredits, userId);
      db.prepare(`
        INSERT INTO credit_transactions (id, user_id, tx_type, amount, balance_after, reference_id, note)
        VALUES (?, ?, 'refund', ?, ?, ?, ?)
      `).run(
        `tx_${crypto.randomBytes(6).toString('hex')}`,
        userId,
        estimate.estimatedCredits,
        refundedBalance,
        jobId,
        `Automatic credit refund after provider failure: ${formatted.message.slice(0, 120)}`,
      );
      db.prepare("UPDATE generation_jobs SET status = 'failed', failure_reason = ? WHERE id = ?").run(
        formatted.message,
        jobId,
      );
      db.exec('COMMIT');
    } catch {
      db.exec('ROLLBACK');
    }

    res.status(formatted.status).json({ error: formatted.message, jobId, refunded: true });
  }
});

// ================= AI ASSISTANT =================

app.get('/api/assistant/conversations', requireAuth, (req: AuthenticatedRequest, res) => {
  const rows = db
    .prepare('SELECT * FROM assistant_conversations WHERE user_id = ? ORDER BY created_at DESC')
    .all(req.user!.userId) as Array<Record<string, unknown>>;
  res.json({
    conversations: rows.map((c) => ({
      id: c.id,
      userId: c.user_id,
      projectId: c.project_id,
      title: c.title,
      createdAt: c.created_at,
    })),
  });
});

app.post('/api/assistant/conversations', requireAuth, (req: AuthenticatedRequest, res) => {
  const { title, projectId } = req.body as { title?: string; projectId?: string | null };
  const id = `conv_${crypto.randomBytes(6).toString('hex')}`;
  const cleanTitle = (title || 'Creative Session').trim().slice(0, 80);
  db.prepare(`
    INSERT INTO assistant_conversations (id, user_id, project_id, title)
    VALUES (?, ?, ?, ?)
  `).run(id, req.user!.userId, projectId || null, cleanTitle);

  res.status(201).json({
    conversation: {
      id,
      userId: req.user!.userId,
      projectId: projectId || null,
      title: cleanTitle,
      createdAt: new Date().toISOString(),
    },
  });
});

app.delete('/api/assistant/conversations/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const result = db
    .prepare('DELETE FROM assistant_conversations WHERE id = ? AND user_id = ?')
    .run(req.params.id, req.user!.userId);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Conversation not found.' });
    return;
  }
  res.json({ ok: true });
});

app.get('/api/assistant/conversations/:id/messages', requireAuth, (req: AuthenticatedRequest, res) => {
  const conv = db
    .prepare('SELECT id FROM assistant_conversations WHERE id = ? AND user_id = ?')
    .get(req.params.id, req.user!.userId);
  if (!conv) {
    res.status(404).json({ error: 'Conversation not found.' });
    return;
  }
  const rows = db
    .prepare('SELECT * FROM assistant_messages WHERE conversation_id = ? ORDER BY created_at ASC')
    .all(req.params.id) as Array<Record<string, unknown>>;
  res.json({
    messages: rows.map((m) => ({
      id: m.id,
      conversationId: m.conversation_id,
      role: m.role,
      content: m.content,
      modelName: m.model_name,
      createdAt: m.created_at,
    })),
  });
});

app.post('/api/assistant/conversations/:id/messages', requireAuth, async (req: AuthenticatedRequest, res) => {
  const { content, includeProjectContext, projectId } = req.body as {
    content?: string;
    includeProjectContext?: boolean;
    projectId?: string | null;
  };
  if (!content || content.trim().length < 2) {
    res.status(400).json({ error: 'Please enter a message.' });
    return;
  }

  const conv = db
    .prepare('SELECT * FROM assistant_conversations WHERE id = ? AND user_id = ?')
    .get(req.params.id, req.user!.userId) as { id: string; project_id: string | null } | undefined;
  if (!conv) {
    res.status(404).json({ error: 'Conversation not found.' });
    return;
  }

  const historyRows = db
    .prepare('SELECT role, content FROM assistant_messages WHERE conversation_id = ? ORDER BY created_at ASC')
    .all(conv.id) as Array<{ role: 'user' | 'assistant'; content: string }>;

  let projectContext: { title: string; description: string; category: string } | null = null;
  const targetProjectId = projectId ?? conv.project_id;
  if (includeProjectContext && targetProjectId) {
    const proj = db
      .prepare('SELECT title, description, category FROM projects WHERE id = ? AND user_id = ?')
      .get(targetProjectId, req.user!.userId) as
      | { title: string; description: string; category: string }
      | undefined;
    if (proj) projectContext = proj;
  }

  const userMsgId = `msg_${crypto.randomBytes(6).toString('hex')}`;
  db.prepare(`
    INSERT INTO assistant_messages (id, conversation_id, role, content)
    VALUES (?, ?, 'user', ?)
  `).run(userMsgId, conv.id, content.trim());

  try {
    const aiResp = await generateAssistantReply({
      history: historyRows,
      userMessage: content.trim(),
      projectContext,
    });
    const assistantMsgId = `msg_${crypto.randomBytes(6).toString('hex')}`;
    db.prepare(`
      INSERT INTO assistant_messages (id, conversation_id, role, content, model_name)
      VALUES (?, ?, 'assistant', ?, ?)
    `).run(assistantMsgId, conv.id, aiResp.reply, aiResp.model);

    res.json({
      userMessage: {
        id: userMsgId,
        conversationId: conv.id,
        role: 'user',
        content: content.trim(),
        modelName: null,
        createdAt: new Date().toISOString(),
      },
      assistantMessage: {
        id: assistantMsgId,
        conversationId: conv.id,
        role: 'assistant',
        content: aiResp.reply,
        modelName: aiResp.model,
        createdAt: new Date().toISOString(),
      },
    });
  } catch (err) {
    const formatted = formatAiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// ================= ADMIN DASHBOARD =================

app.get('/api/admin/overview', requireAdmin, (_req: AuthenticatedRequest, res) => {
  const users = db
    .prepare(`
      SELECT p.id, p.email, p.display_name, p.role, p.created_at, COALESCE(c.balance, 0) as balance
      FROM profiles p LEFT JOIN credit_accounts c ON p.id = c.user_id
      ORDER BY p.created_at DESC
    `)
    .all() as Array<Record<string, unknown>>;

  const orders = db
    .prepare('SELECT * FROM orders ORDER BY created_at DESC LIMIT 50')
    .all() as Array<Record<string, unknown>>;

  const products = db
    .prepare('SELECT * FROM products ORDER BY created_at DESC')
    .all() as Array<Record<string, unknown>>;

  const courses = db
    .prepare('SELECT * FROM courses ORDER BY created_at DESC')
    .all() as Array<Record<string, unknown>>;

  const portfolio = db
    .prepare('SELECT * FROM portfolio_items ORDER BY created_at DESC')
    .all() as Array<Record<string, unknown>>;

  const certificates = db
    .prepare('SELECT * FROM certificates ORDER BY issued_at DESC')
    .all() as Array<Record<string, unknown>>;

  const inquiries = db
    .prepare('SELECT * FROM contact_inquiries ORDER BY created_at DESC')
    .all() as Array<Record<string, unknown>>;

  const auditLogs = db
    .prepare('SELECT * FROM admin_audit_logs ORDER BY created_at DESC LIMIT 60')
    .all() as Array<Record<string, unknown>>;

  res.json({
    settings: getPlatformSettings(),
    users: users.map((u) => ({
      id: u.id,
      email: u.email,
      displayName: u.display_name,
      role: u.role,
      balance: u.balance,
      createdAt: u.created_at,
    })),
    orders: orders.map((o) => ({
      id: o.id,
      userId: o.user_id,
      totalAmount: o.total_amount,
      currency: o.currency,
      paymentStatus: o.payment_status,
      orderStatus: o.order_status,
      paymentProvider: o.payment_provider,
      providerReference: o.provider_reference,
      createdAt: o.created_at,
    })),
    products: products.map((p) => ({
      id: p.id,
      slug: p.slug,
      title: p.title,
      subtitle: p.subtitle,
      description: p.description,
      category: p.category,
      format: p.format,
      priceUsd: p.price_usd,
      priceNgn: p.price_ngn,
      coverImageUrl: p.cover_image_url,
      previewExcerpt: p.preview_excerpt,
      selarUrl: p.selar_url,
      status: p.status,
      featured: Boolean(p.featured),
      createdAt: p.created_at,
    })),
    courses: courses.map((c) => ({
      id: c.id,
      slug: c.slug,
      title: c.title,
      subtitle: c.subtitle,
      level: c.level,
      durationLabel: c.duration_label,
      status: c.status,
      createdAt: c.created_at,
    })),
    portfolio: portfolio.map((item) => ({
      id: item.id,
      title: item.title,
      category: item.category,
      provenance: item.provenance,
      summary: item.summary,
      toolsUsed: item.tools_used,
      promptExcerpt: item.prompt_excerpt,
      mediaUrl: item.media_url,
      mediaType: item.media_type,
      yearLabel: item.year_label,
      permissionNote: item.permission_note,
      published: Boolean(item.published),
      createdAt: item.created_at,
    })),
    certificates: certificates.map((c) => ({
      id: c.id,
      certificateCode: c.certificate_code,
      learnerName: c.learner_name,
      courseTitle: c.course_title,
      issuedAt: c.issued_at,
      verificationStatus: c.verification_status,
    })),
    inquiries: inquiries.map((i) => ({
      id: i.id,
      name: i.name,
      email: i.email,
      inquiryType: i.inquiry_type,
      message: i.message,
      status: i.status,
      createdAt: i.created_at,
    })),
    auditLogs: auditLogs.map((a) => ({
      id: a.id,
      actorId: a.actor_id,
      actorEmail: a.actor_email,
      action: a.action,
      targetType: a.target_type,
      targetId: a.target_id,
      details: a.details,
      createdAt: a.created_at,
    })),
  });
});

app.patch('/api/admin/settings', requireAdmin, (req: AuthenticatedRequest, res) => {
  const {
    marginMultiplier,
    imageBaseCredits,
    videoPerSecondCredits,
    ngnPerUsdRate,
    freeStarterCredits,
    selarStoreUrl,
  } = req.body as Partial<{
    marginMultiplier: number;
    imageBaseCredits: number;
    videoPerSecondCredits: number;
    ngnPerUsdRate: number;
    freeStarterCredits: number;
    selarStoreUrl: string;
  }>;

  const current = getPlatformSettings();
  const nextMargin = Math.max(1, Number(marginMultiplier ?? current.marginMultiplier));
  const nextImg = Math.max(1, Math.round(Number(imageBaseCredits ?? current.imageBaseCredits)));
  const nextVid = Math.max(1, Math.round(Number(videoPerSecondCredits ?? current.videoPerSecondCredits)));
  const nextRate = Math.max(100, Math.round(Number(ngnPerUsdRate ?? current.ngnPerUsdRate)));
  const nextFree = Math.max(0, Math.round(Number(freeStarterCredits ?? current.freeStarterCredits)));
  const nextSelar = (selarStoreUrl || current.selarStoreUrl).trim();

  db.prepare(`
    UPDATE platform_settings
    SET margin_multiplier = ?, image_base_credits = ?, video_per_second_credits = ?,
        ngn_per_usd_rate = ?, free_starter_credits = ?, selar_store_url = ?
    WHERE id = 1
  `).run(nextMargin, nextImg, nextVid, nextRate, nextFree, nextSelar);

  logAdminAction(
    req.user!.userId,
    req.user!.email,
    'UPDATE_ECONOMICS',
    'platform_settings',
    '1',
    `Margin ${nextMargin}x, Img ${nextImg}cr, Vid ${nextVid}cr/s, Rate ₦${nextRate}/$1`,
  );

  res.json({ settings: getPlatformSettings() });
});

app.post('/api/admin/products', requireAdmin, (req: AuthenticatedRequest, res) => {
  const { title, subtitle, description, category, format, priceUsd, priceNgn, previewExcerpt, fileBody } =
    req.body as {
      title?: string;
      subtitle?: string;
      description?: string;
      category?: string;
      format?: string;
      priceUsd?: number;
      priceNgn?: number;
      previewExcerpt?: string;
      fileBody?: string;
    };

  if (!title || title.trim().length < 3) {
    res.status(400).json({ error: 'Product title is required.' });
    return;
  }
  const id = `prod_${crypto.randomBytes(6).toString('hex')}`;
  const slug = `${title
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')}-${crypto.randomBytes(2).toString('hex')}`;

  db.prepare(`
    INSERT INTO products (
      id, slug, title, subtitle, description, category, format,
      price_usd, price_ngn, cover_image_url, preview_excerpt, selar_url, status, featured
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'https://selar.com/m/taistudio', 'published', 0)
  `).run(
    id,
    slug,
    title.trim(),
    (subtitle || 'Curated T.AI STUDIO digital resource').trim(),
    (description || 'Digital creative resource by T.AI STUDIO.').trim(),
    (category || 'Digital Guides & Playbooks').trim(),
    (format || 'Digital Guide (.md)').trim(),
    Math.max(0, Number(priceUsd ?? 19)),
    Math.max(0, Math.round(Number(priceNgn ?? 30400))),
    '/src/assets/images/product_creator_playbook_1796595088736.jpg',
    (previewExcerpt || 'Instant digital download after order verification.').trim(),
  );

  db.prepare(`
    INSERT INTO product_files (id, product_id, file_name, file_type, version, content_body)
    VALUES (?, ?, ?, 'text/markdown', '1.0', ?)
  `).run(
    `file_${id}`,
    id,
    `${slug}.md`,
    (fileBody || `# ${title.trim()}\n\nPublished via T.AI STUDIO Digital Marketplace.`).trim(),
  );

  logAdminAction(req.user!.userId, req.user!.email, 'CREATE_PRODUCT', 'product', id, title.trim());
  res.status(201).json({ ok: true, id });
});

app.patch('/api/admin/products/:id', requireAdmin, (req: AuthenticatedRequest, res) => {
  const { status, priceUsd, priceNgn } = req.body as {
    status?: 'draft' | 'published' | 'archived';
    priceUsd?: number;
    priceNgn?: number;
  };
  const existing = db.prepare('SELECT id, title FROM products WHERE id = ?').get(req.params.id) as
    | { id: string; title: string }
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }
  if (status) {
    db.prepare('UPDATE products SET status = ? WHERE id = ?').run(status, req.params.id);
  }
  if (priceUsd !== undefined) {
    db.prepare('UPDATE products SET price_usd = ? WHERE id = ?').run(Math.max(0, Number(priceUsd)), req.params.id);
  }
  if (priceNgn !== undefined) {
    db.prepare('UPDATE products SET price_ngn = ? WHERE id = ?').run(Math.max(0, Math.round(Number(priceNgn))), req.params.id);
  }
  logAdminAction(req.user!.userId, req.user!.email, 'UPDATE_PRODUCT', 'product', req.params.id, `Updated ${existing.title}`);
  res.json({ ok: true });
});

app.post('/api/admin/courses', requireAdmin, (req: AuthenticatedRequest, res) => {
  const { title, subtitle, description, level } = req.body as {
    title?: string;
    subtitle?: string;
    description?: string;
    level?: string;
  };
  if (!title || title.trim().length < 3) {
    res.status(400).json({ error: 'Course title is required.' });
    return;
  }
  const id = `course_${crypto.randomBytes(6).toString('hex')}`;
  const slug = `${title
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')}-${crypto.randomBytes(2).toString('hex')}`;

  db.prepare(`
    INSERT INTO courses (
      id, slug, title, subtitle, description, level, duration_label,
      cover_image_url, instructor_name, status
    ) VALUES (?, ?, ?, ?, ?, ?, '1 Module · 1 Lesson', '/src/assets/images/learn_academy_atelier_1796595088314.jpg', 'Christiana Ekeada', 'published')
  `).run(
    id,
    slug,
    title.trim(),
    (subtitle || 'Practical creative AI curriculum').trim(),
    (description || 'Structured learning experience by T.AI STUDIO.').trim(),
    (level || 'All Levels').trim(),
  );

  db.prepare(`
    INSERT INTO modules_lessons (id, course_id, module_title, lesson_title, lesson_order, duration_minutes, content_markdown, resource_note)
    VALUES (?, ?, 'Module 1: Orientation', 'Introduction & Creative Framework', 1, 12, ?, 'Complete this lesson to unlock certificate progress.')
  `).run(`lesson_${crypto.randomBytes(5).toString('hex')}`, id, `Welcome to ${title.trim()}. This foundational lesson outlines the workflow and practical deliverables for this course.`);

  logAdminAction(req.user!.userId, req.user!.email, 'CREATE_COURSE', 'course', id, title.trim());
  res.status(201).json({ ok: true, id });
});

app.post('/api/admin/portfolio', requireAdmin, (req: AuthenticatedRequest, res) => {
  const { title, category, provenance, summary, toolsUsed, promptExcerpt, permissionNote } = req.body as {
    title?: string;
    category?: 'AI Video' | 'Prompt Workflows' | 'AI Projects' | 'CSAN Projects';
    provenance?: 'Founder Project' | 'Studio Experiment' | 'Concept Work';
    summary?: string;
    toolsUsed?: string;
    promptExcerpt?: string;
    permissionNote?: string;
  };
  if (!title || title.trim().length < 3) {
    res.status(400).json({ error: 'Portfolio title is required.' });
    return;
  }
  const id = `port_${crypto.randomBytes(6).toString('hex')}`;
  db.prepare(`
    INSERT INTO portfolio_items (
      id, title, category, provenance, summary, tools_used, prompt_excerpt,
      media_url, media_type, year_label, permission_note, published
    ) VALUES (?, ?, ?, ?, ?, ?, ?, '/src/assets/images/hero_editorial_studio_1796595086920.jpg', 'concept', '2026', ?, 1)
  `).run(
    id,
    title.trim(),
    category || 'AI Projects',
    provenance || 'Founder Project',
    (summary || 'Published from T.AI STUDIO Admin Portfolio Manager.').trim(),
    (toolsUsed || 'T.AI STUDIO Workflow').trim(),
    (promptExcerpt || 'Structured creative brief').trim(),
    (permissionNote || 'Founder-published portfolio record.').trim(),
  );
  logAdminAction(req.user!.userId, req.user!.email, 'CREATE_PORTFOLIO_ITEM', 'portfolio', id, title.trim());
  res.status(201).json({ ok: true, id });
});

app.post('/api/admin/credits/adjust', requireAdmin, (req: AuthenticatedRequest, res) => {
  const { targetUserId, delta, note } = req.body as {
    targetUserId?: string;
    delta?: number;
    note?: string;
  };
  const change = Math.round(Number(delta));
  if (!targetUserId || Number.isNaN(change) || change === 0) {
    res.status(400).json({ error: 'Valid target user and non-zero credit delta are required.' });
    return;
  }
  db.exec('BEGIN IMMEDIATE');
  try {
    const acct = db.prepare('SELECT balance FROM credit_accounts WHERE user_id = ?').get(targetUserId) as
      | { balance: number }
      | undefined;
    if (!acct) {
      db.exec('ROLLBACK');
      res.status(404).json({ error: 'User credit account not found.' });
      return;
    }
    const nextBalance = Math.max(0, acct.balance + change);
    db.prepare("UPDATE credit_accounts SET balance = ?, updated_at = datetime('now') WHERE user_id = ?").run(
      nextBalance,
      targetUserId,
    );
    db.prepare(`
      INSERT INTO credit_transactions (id, user_id, tx_type, amount, balance_after, reference_id, note)
      VALUES (?, ?, 'adjustment', ?, ?, ?, ?)
    `).run(
      `tx_${crypto.randomBytes(6).toString('hex')}`,
      targetUserId,
      change,
      nextBalance,
      req.user!.userId,
      (note || `Admin credit adjustment (${change > 0 ? '+' : ''}${change})`).trim(),
    );
    logAdminAction(
      req.user!.userId,
      req.user!.email,
      'ADJUST_CREDITS',
      'credit_account',
      targetUserId,
      `Delta ${change}, new balance ${nextBalance}`,
    );
    db.exec('COMMIT');
    res.json({ ok: true, balance: nextBalance });
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
});

app.patch('/api/admin/inquiries/:id', requireAdmin, (req: AuthenticatedRequest, res) => {
  db.prepare("UPDATE contact_inquiries SET status = 'reviewed' WHERE id = ?").run(req.params.id);
  logAdminAction(req.user!.userId, req.user!.email, 'REVIEW_INQUIRY', 'contact_inquiry', req.params.id, 'Marked reviewed');
  res.json({ ok: true });
});

async function startServer() {
  const PORT = Number(process.env.PORT) || 3000;
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`T.AI STUDIO server listening on http://localhost:${PORT}`);
  });
}

startServer();
