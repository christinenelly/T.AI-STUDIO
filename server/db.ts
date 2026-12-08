import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { hashPassword } from './auth';
import type { PlatformSettings } from '../src/types/index';

const DATA_DIR = path.resolve(process.cwd(), 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });
const DB_PATH = path.join(DATA_DIR, 'taistudio.db');

export const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS profiles (
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    display_name TEXT NOT NULL,
    avatar_url TEXT,
    role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('member', 'creator', 'admin')),
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS admin_credentials (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    claimed_by_user_id TEXT NOT NULL,
    passcode_hash TEXT NOT NULL,
    claimed_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS platform_settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    credit_value_usd REAL NOT NULL DEFAULT 0.05,
    margin_multiplier REAL NOT NULL DEFAULT 1.5,
    image_base_credits INTEGER NOT NULL DEFAULT 4,
    video_per_second_credits INTEGER NOT NULL DEFAULT 6,
    ngn_per_usd_rate INTEGER NOT NULL DEFAULT 1600,
    free_starter_credits INTEGER NOT NULL DEFAULT 30,
    selar_store_url TEXT NOT NULL DEFAULT 'https://selar.com/m/taistudio'
  );

  CREATE TABLE IF NOT EXISTS products (
    id TEXT PRIMARY KEY,
    slug TEXT UNIQUE NOT NULL,
    title TEXT NOT NULL,
    subtitle TEXT NOT NULL,
    description TEXT NOT NULL,
    category TEXT NOT NULL,
    format TEXT NOT NULL,
    price_usd REAL NOT NULL,
    price_ngn INTEGER NOT NULL,
    cover_image_url TEXT NOT NULL,
    preview_excerpt TEXT NOT NULL,
    selar_url TEXT,
    status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'archived')),
    featured INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS product_files (
    id TEXT PRIMARY KEY,
    product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    file_name TEXT NOT NULL,
    file_type TEXT NOT NULL,
    version TEXT NOT NULL DEFAULT '1.0',
    content_body TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    total_amount REAL NOT NULL,
    currency TEXT NOT NULL CHECK (currency IN ('USD', 'NGN')),
    payment_status TEXT NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending', 'paid', 'failed', 'refunded')),
    order_status TEXT NOT NULL DEFAULT 'created' CHECK (order_status IN ('created', 'fulfilled', 'cancelled')),
    payment_provider TEXT NOT NULL,
    provider_reference TEXT UNIQUE NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS order_items (
    id TEXT PRIMARY KEY,
    order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    product_id TEXT NOT NULL REFERENCES products(id),
    title_snapshot TEXT NOT NULL,
    price_snapshot REAL NOT NULL
  );

  CREATE TABLE IF NOT EXISTS entitlements (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    order_id TEXT REFERENCES orders(id) ON DELETE SET NULL,
    granted_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE (user_id, product_id)
  );

  CREATE TABLE IF NOT EXISTS courses (
    id TEXT PRIMARY KEY,
    slug TEXT UNIQUE NOT NULL,
    title TEXT NOT NULL,
    subtitle TEXT NOT NULL,
    description TEXT NOT NULL,
    level TEXT NOT NULL,
    duration_label TEXT NOT NULL,
    cover_image_url TEXT NOT NULL,
    instructor_name TEXT NOT NULL DEFAULT 'Christiana Ekeada',
    status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'archived')),
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS modules_lessons (
    id TEXT PRIMARY KEY,
    course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    module_title TEXT NOT NULL,
    lesson_title TEXT NOT NULL,
    lesson_order INTEGER NOT NULL,
    duration_minutes INTEGER NOT NULL DEFAULT 15,
    content_markdown TEXT NOT NULL,
    resource_note TEXT
  );

  CREATE TABLE IF NOT EXISTS lesson_progress (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    lesson_id TEXT NOT NULL REFERENCES modules_lessons(id) ON DELETE CASCADE,
    completed INTEGER NOT NULL DEFAULT 1,
    completed_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE (user_id, lesson_id)
  );

  CREATE TABLE IF NOT EXISTS certificates (
    id TEXT PRIMARY KEY,
    certificate_code TEXT UNIQUE NOT NULL,
    user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    learner_name TEXT NOT NULL,
    course_title TEXT NOT NULL,
    issued_at TEXT NOT NULL DEFAULT (datetime('now')),
    verification_status TEXT NOT NULL DEFAULT 'valid' CHECK (verification_status IN ('valid', 'revoked')),
    UNIQUE (user_id, course_id)
  );

  CREATE TABLE IF NOT EXISTS projects (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    category TEXT NOT NULL DEFAULT 'AI Creative Project',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS assets (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    project_id TEXT REFERENCES projects(id) ON DELETE SET NULL,
    asset_type TEXT NOT NULL CHECK (asset_type IN ('image', 'video', 'upload')),
    title TEXT NOT NULL,
    prompt_used TEXT,
    mime_type TEXT NOT NULL,
    storage_url TEXT NOT NULL,
    aspect_ratio TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS generation_jobs (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    project_id TEXT REFERENCES projects(id) ON DELETE SET NULL,
    mode TEXT NOT NULL CHECK (mode IN ('image', 'video')),
    provider TEXT NOT NULL,
    model TEXT NOT NULL,
    prompt TEXT NOT NULL,
    settings_json TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('queued', 'running', 'completed', 'failed')),
    provider_job_id TEXT,
    estimated_credits INTEGER NOT NULL,
    provider_cost_usd REAL NOT NULL DEFAULT 0,
    failure_reason TEXT,
    asset_id TEXT REFERENCES assets(id) ON DELETE SET NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS credit_accounts (
    user_id TEXT PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
    balance INTEGER NOT NULL DEFAULT 0 CHECK (balance >= 0),
    reserved INTEGER NOT NULL DEFAULT 0 CHECK (reserved >= 0),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS credit_transactions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    tx_type TEXT NOT NULL CHECK (tx_type IN ('grant', 'purchase', 'reserve', 'debit', 'refund', 'adjustment')),
    amount INTEGER NOT NULL,
    balance_after INTEGER NOT NULL,
    reference_id TEXT,
    note TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS assistant_conversations (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    project_id TEXT REFERENCES projects(id) ON DELETE SET NULL,
    title TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS assistant_messages (
    id TEXT PRIMARY KEY,
    conversation_id TEXT NOT NULL REFERENCES assistant_conversations(id) ON DELETE CASCADE,
    role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
    content TEXT NOT NULL,
    model_name TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS portfolio_items (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    category TEXT NOT NULL CHECK (category IN ('AI Video', 'Prompt Workflows', 'AI Projects', 'CSAN Projects')),
    provenance TEXT NOT NULL CHECK (provenance IN ('Founder Project', 'Studio Experiment', 'Concept Work')),
    summary TEXT NOT NULL,
    tools_used TEXT NOT NULL,
    prompt_excerpt TEXT NOT NULL,
    media_url TEXT,
    media_type TEXT NOT NULL CHECK (media_type IN ('image', 'video', 'concept')),
    year_label TEXT NOT NULL,
    permission_note TEXT NOT NULL,
    published INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS contact_inquiries (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    inquiry_type TEXT NOT NULL,
    message TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'reviewed')),
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS admin_audit_logs (
    id TEXT PRIMARY KEY,
    actor_id TEXT NOT NULL,
    actor_email TEXT NOT NULL,
    action TEXT NOT NULL,
    target_type TEXT NOT NULL,
    target_id TEXT NOT NULL,
    details TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);

export function seedInitialData(): void {
  const settingsRow = db.prepare('SELECT id FROM platform_settings WHERE id = 1').get();
  if (!settingsRow) {
    db.prepare(`
      INSERT INTO platform_settings (
        id, credit_value_usd, margin_multiplier, image_base_credits,
        video_per_second_credits, ngn_per_usd_rate, free_starter_credits, selar_store_url
      ) VALUES (1, 0.05, 1.5, 4, 6, 1600, 30, 'https://selar.com/m/taistudio')
    `).run();
  }

  const productCount = (db.prepare('SELECT COUNT(*) as c FROM products').get() as { c: number }).c;
  if (productCount === 0) {
    const products = [
      {
        id: 'prod_cinematic_prompts',
        slug: 'cinematic-ai-video-prompt-compendium',
        title: 'Cinematic AI Video & Lighting Prompt Compendium',
        subtitle: 'Structured camera-motion, lens, and atmospheric lighting formulas',
        description:
          'A precision-tested collection of 60+ cinematic video direction prompts designed for creators, storytellers, and visual brands. Covers camera rigs, depth of field, golden-hour vs noir contrast, pacing cues, and multi-shot continuity.',
        category: 'AI Video & Cinematic Prompts',
        format: 'Markdown + JSON Prompt Library',
        priceUsd: 19,
        priceNgn: 30400,
        coverImageUrl: '/src/assets/images/product_cinematic_prompts_1796595086122.jpg',
        previewExcerpt:
          'Includes: 15 Camera Movement Blueprints · 15 Editorial Lighting Presets · 15 Product Commercial Sequences · 15 Narrative Continuity Templates.',
        selarUrl: 'https://selar.com/m/taistudio',
        featured: 1,
        fileName: 'TAI-Studio-Cinematic-Video-Prompt-Compendium-v1.md',
        fileBody: `# T.AI STUDIO — Cinematic AI Video & Lighting Prompt Compendium\n\nPositioning: Where Creativity Meets AI\nTagline: Create Smarter. Create More.\nCurated by Christiana Ekeada (T.AI STUDIO)\n\n## 1. Camera Movement Blueprints\n- **Slow Architectural Dolly**: "Slow, stabilized 35mm dolly glide moving laterally across obsidian stone surfaces, warm champagne rim light catching subtle metallic edges, 24fps film cadence, shallow depth of field."\n- **Intimate Portrait Reveal**: "Gentle push-in from medium wide to close portrait under soft diffused window light, natural skin texture, quiet editorial stillness."\n\n## 2. Continuity Checklist\n1. Lock color temperature (Kelvin / warm vs cool).\n2. Specify lens focal length (24mm wide, 35mm documentary, 85mm portrait).\n3. Keep one primary subject action per 5-second beat.\n`,
      },
      {
        id: 'prod_ai_workflows',
        slug: 'founder-ai-creative-workflows-system',
        title: 'AI Creative Workflows & Production Systems',
        subtitle: 'End-to-end idea-to-published creative pipeline templates',
        description:
          'Practical, repeatable creative production workflows connecting research, prompt architecture, visual generation, script drafting, and final delivery. Built for solo creators, social media managers, and lean digital teams.',
        category: 'AI Creative Workflows',
        format: 'Workflow Guide + Templates (.md)',
        priceUsd: 24,
        priceNgn: 38400,
        coverImageUrl: '/src/assets/images/product_ai_workflows_1796595086863.jpg',
        previewExcerpt:
          'Includes: Weekly Content Sprint Workflow · Visual Storyboard Matrix · Brand Voice Guardrails · Asset QA Checklist.',
        selarUrl: 'https://selar.com/m/taistudio',
        featured: 1,
        fileName: 'TAI-Studio-AI-Creative-Workflows-System.md',
        fileBody: `# T.AI STUDIO — AI Creative Workflows & Production Systems\n\n## Stage 1: Concept & Audience Alignment\nDefine the single clear message before opening any generation tool.\n\n## Stage 2: Prompt Architecture\n[Subject] + [Environment & Lighting] + [Composition & Lens] + [Materiality & Mood]\n\n## Stage 3: Quality & Brand Governance\nVerify brand color harmony, legibility, and truthful claims before publishing.\n`,
      },
      {
        id: 'prod_creator_playbook',
        slug: 'digital-creator-ai-playbook-ebook',
        title: 'The Practical AI Creator Playbook',
        subtitle: 'Turn raw ideas into consistent visual and written content',
        description:
          'An accessible, editorial digital playbook showing entrepreneurs, freelancers, and aspiring creators how to adopt AI creatively without losing human taste, visual restraint, or brand clarity.',
        category: 'Digital Guides & Playbooks',
        format: 'Editorial Playbook (.md)',
        priceUsd: 15,
        priceNgn: 24000,
        coverImageUrl: '/src/assets/images/product_creator_playbook_1796595088736.jpg',
        previewExcerpt:
          'Includes: 6 Core Chapters · Prompt Critique Framework · Real-World Campaign Planning Sheets.',
        selarUrl: 'https://selar.com/m/taistudio',
        featured: 1,
        fileName: 'TAI-Studio-Practical-AI-Creator-Playbook.md',
        fileBody: `# The Practical AI Creator Playbook — T.AI STUDIO\nBy Christiana Ekeada\n\n## Chapter 1: Taste Before Tools\nTechnology accelerates execution, but editorial taste defines value.\n\n## Chapter 2: Building a Repeatable Visual Grammar\nChoose 2 display & body fonts, 3 neutral tones, and 1 disciplined accent.\n`,
      },
      {
        id: 'prod_social_templates',
        slug: 'editorial-content-creation-toolkit',
        title: 'Editorial Content Creation Resource Kit',
        subtitle: 'Script frameworks, hook architectures & caption templates',
        description:
          'A focused set of copywriting and short-form visual planning templates built for social media managers, digital educators, and founder-led brands seeking calm authority rather than noisy hype.',
        category: 'Content Creation Resources',
        format: 'Template Pack (.md + .json)',
        priceUsd: 14,
        priceNgn: 22400,
        coverImageUrl: '/src/assets/images/product_creator_playbook_1796595088736.jpg',
        previewExcerpt:
          'Includes: 30 Editorial Hook Structures · Carousel Pacing Grids · Short-Form Script Blueprints.',
        selarUrl: 'https://selar.com/m/taistudio',
        featured: 0,
        fileName: 'TAI-Studio-Editorial-Content-Resource-Kit.md',
        fileBody: `# Editorial Content Creation Resource Kit — T.AI STUDIO\n\n## Script Structure: Observation -> Mechanism -> Outcome\n1. State one grounded observation.\n2. Show the exact creative step.\n3. Close with one practical takeaway.\n`,
      },
      {
        id: 'prod_prompt_matrix',
        slug: 'structured-prompt-engineering-templates',
        title: 'Structured Prompt Engineering Templates',
        subtitle: 'Modular JSON & natural-language prompt builders',
        description:
          'Reusable prompt skeletons for brand photography, architectural interiors, product still-lifes, and educational explainers—engineered for predictable framing and minimal visual drift.',
        category: 'Practical AI Tools & Templates',
        format: 'JSON & Prompt Reference',
        priceUsd: 18,
        priceNgn: 28800,
        coverImageUrl: '/src/assets/images/product_ai_workflows_1796595086863.jpg',
        previewExcerpt:
          'Includes: 25 Modular Prompt Schemas · Negative Constraint Library · Aspect Ratio Framing Guide.',
        selarUrl: 'https://selar.com/m/taistudio',
        featured: 0,
        fileName: 'TAI-Studio-Structured-Prompt-Templates.json',
        fileBody: JSON.stringify(
          {
            brand: 'T.AI STUDIO',
            version: '1.0',
            templates: [
              {
                name: 'Editorial Product Still Life',
                formula: '{subject} resting on {surface}, {lighting}, {camera}, minimalist luxury aesthetic',
              },
              {
                name: 'Architectural Studio Scene',
                formula: 'Wide-angle view of {space}, {time_of_day}, {material_palette}, Leica 35mm documentary style',
              },
            ],
          },
          null,
          2,
        ),
      },
      {
        id: 'prod_ebook_systems',
        slug: 'independent-ai-creative-systems-ebook',
        title: 'Designing Independent AI Creative Systems',
        subtitle: 'A technical & creative monograph for solo builders',
        description:
          'An educational e-book bridging computer science fundamentals with creative direction—covering prompt reliability, asset organization, ethical sourcing, and sustainable creative operations.',
        category: 'E-books',
        format: 'Digital Monograph (.md)',
        priceUsd: 22,
        priceNgn: 35200,
        coverImageUrl: '/src/assets/images/product_cinematic_prompts_1796595086122.jpg',
        previewExcerpt:
          'Includes: Full 5-Part Monograph · Asset Taxonomy Worksheet · Independent Tooling Checklist.',
        selarUrl: 'https://selar.com/m/taistudio',
        featured: 0,
        fileName: 'TAI-Studio-Independent-AI-Creative-Systems.md',
        fileBody: `# Designing Independent AI Creative Systems\nT.AI STUDIO Educational Edition\n\n## Part I: Modular Creative Thinking\nTreat prompts, reference frames, and copy as versioned creative artifacts.\n`,
      },
    ];

    const insertProduct = db.prepare(`
      INSERT INTO products (
        id, slug, title, subtitle, description, category, format,
        price_usd, price_ngn, cover_image_url, preview_excerpt, selar_url, status, featured
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'published', ?)
    `);
    const insertFile = db.prepare(`
      INSERT INTO product_files (id, product_id, file_name, file_type, version, content_body)
      VALUES (?, ?, ?, ?, '1.0', ?)
    `);

    for (const p of products) {
      insertProduct.run(
        p.id,
        p.slug,
        p.title,
        p.subtitle,
        p.description,
        p.category,
        p.format,
        p.priceUsd,
        p.priceNgn,
        p.coverImageUrl,
        p.previewExcerpt,
        p.selarUrl,
        p.featured,
      );
      insertFile.run(`file_${p.id}`, p.id, p.fileName, 'text/markdown', p.fileBody);
    }
  }

  const courseCount = (db.prepare('SELECT COUNT(*) as c FROM courses').get() as { c: number }).c;
  if (courseCount === 0) {
    const insertCourse = db.prepare(`
      INSERT INTO courses (
        id, slug, title, subtitle, description, level, duration_label,
        cover_image_url, instructor_name, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Christiana Ekeada', 'published')
    `);
    const insertLesson = db.prepare(`
      INSERT INTO modules_lessons (
        id, course_id, module_title, lesson_title, lesson_order, duration_minutes, content_markdown, resource_note
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    insertCourse.run(
      'course_cinematic_ai',
      'cinematic-ai-video-direction',
      'Cinematic AI Video Direction',
      'From concept treatment to coherent visual motion',
      'Learn how to structure camera movement, lighting continuity, reference framing, and narrative pacing for AI-assisted visual storytelling.',
      'Intermediate',
      '3 Modules · 4 Lessons',
      '/src/assets/images/learn_academy_atelier_1796595088314.jpg',
    );
    insertLesson.run(
      'lesson_cv_1',
      'course_cinematic_ai',
      'Module 1: Visual Grammar',
      'Framing, Lenses & Lighting Mood',
      1,
      18,
      'Great AI video direction starts with traditional cinematography vocabulary. Always define focal length (35mm documentary vs 85mm portrait), primary key light direction, and shadow density before describing motion.',
      'Practice: Write 3 lighting variations for a single interior scene.',
    );
    insertLesson.run(
      'lesson_cv_2',
      'course_cinematic_ai',
      'Module 2: Motion Control',
      'Camera Paths & Subject Pacing',
      2,
      20,
      'Separate camera movement from subject movement. A slow lateral dolly paired with still atmospheric dust reads far more cinematic than competing erratic motions.',
      'Template: Camera Verb + Speed + Stabilization + Focal Anchor.',
    );
    insertLesson.run(
      'lesson_cv_3',
      'course_cinematic_ai',
      'Module 2: Motion Control',
      'Reference Frames & Visual Continuity',
      3,
      22,
      'Use an approved still frame as your anchor when transitioning to video so color palette, wardrobe, and material textures stay consistent across shots.',
      'Checklist: Verify color temperature and framing ratio match.',
    );
    insertLesson.run(
      'lesson_cv_4',
      'course_cinematic_ai',
      'Module 3: Delivery',
      'Sequencing & Editorial Restraint',
      4,
      15,
      'Know when to cut. Strong short-form visual stories rely on deliberate rhythm—combining 4 to 8 second visual beats with concise editorial typography.',
      'Completion unlocks your verified T.AI STUDIO student certificate.',
    );

    insertCourse.run(
      'course_practical_workflows',
      'practical-ai-creative-workflows',
      'Practical AI Creative Workflows',
      'Designing repeatable idea-to-delivery pipelines',
      'Build reliable daily and weekly workflows for content planning, prompt iteration, asset curation, and multi-channel publishing.',
      'Beginner Friendly',
      '2 Modules · 3 Lessons',
      '/src/assets/images/product_ai_workflows_1796595086863.jpg',
    );
    insertLesson.run(
      'lesson_pw_1',
      'course_practical_workflows',
      'Module 1: Foundations',
      'Separating Ideation from Rendering',
      1,
      14,
      'Use a text reasoning assistant to sharpen your creative brief, structure hooks, and refine prompt parameters before spending generation credits on image or video rendering.',
      'Try handing off a refined prompt from the T.AI Assistant to the Studio.',
    );
    insertLesson.run(
      'lesson_pw_2',
      'course_practical_workflows',
      'Module 1: Foundations',
      'Organizing Projects & Asset Libraries',
      2,
      16,
      'Group every prompt, reference upload, and final export under a named Creative Project so client or personal campaigns remain auditable and reusable.',
      'Exercise: Create a dedicated campaign project in your dashboard.',
    );
    insertLesson.run(
      'lesson_pw_3',
      'course_practical_workflows',
      'Module 2: Execution',
      'Quality Review & Brand Consistency',
      3,
      18,
      'Audit outputs for visual artifacts, contrast legibility, and truthful messaging before adding them to your portfolio or store.',
      'Completion unlocks your verified T.AI STUDIO student certificate.',
    );

    insertCourse.run(
      'course_prompt_architecture',
      'prompt-architecture-creative-systems',
      'Prompt Architecture & Creative Systems',
      'Structured prompting grounded in computer science clarity',
      'Apply modular decomposition, constraint design, and iterative evaluation to craft dependable prompts for images, scripts, and digital products.',
      'All Levels',
      '2 Modules · 3 Lessons',
      '/src/assets/images/product_creator_playbook_1796595088736.jpg',
    );
    insertLesson.run(
      'lesson_pa_1',
      'course_prompt_architecture',
      'Module 1: Modularity',
      'Decomposing Prompts into Reusable Slots',
      1,
      15,
      'Instead of writing one-off paragraphs, structure prompts as composable slots: Subject, Materiality, Lighting, Composition, and Exclusions.',
      'Reference: Structured Prompt Templates in the Marketplace.',
    );
    insertLesson.run(
      'lesson_pa_2',
      'course_prompt_architecture',
      'Module 2: Iteration',
      'Diagnosing & Refining Weak Outputs',
      2,
      17,
      'Change one variable per iteration. If lighting feels flat, adjust key light angle and contrast rather than rewriting the entire scene.',
      'Rule: Keep a log of prompt revisions inside your Saved Projects.',
    );
    insertLesson.run(
      'lesson_pa_3',
      'course_prompt_architecture',
      'Module 2: Iteration',
      'Ethical Creative Practice & Attribution',
      3,
      12,
      'Respect permissions, distinguish concept studies from commissioned client work, and never misrepresent unverified outputs as historical fact.',
      'Completion unlocks your verified T.AI STUDIO student certificate.',
    );
  }

  const portfolioCount = (db.prepare('SELECT COUNT(*) as c FROM portfolio_items').get() as { c: number }).c;
  if (portfolioCount === 0) {
    const insertPort = db.prepare(`
      INSERT INTO portfolio_items (
        id, title, category, provenance, summary, tools_used, prompt_excerpt,
        media_url, media_type, year_label, permission_note, published
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
    `);
    insertPort.run(
      'port_1',
      'Atelier Dusk — Architectural Lighting Study',
      'Prompt Workflows',
      'Concept Work',
      'An editorial environment concept exploring how brushed champagne gold light contours interact with deep matte charcoal interiors.',
      'Structured Lighting Prompt · Editorial Art Direction',
      'Architectural interior at dusk, charcoal basalt walls, sculptural brushed champagne gold light ribbon, Leica 35mm aesthetic.',
      '/src/assets/images/hero_editorial_studio_1796595086920.jpg',
      'image',
      '2026',
      'Original T.AI STUDIO brand concept study; not represented as external client work.',
    );
    insertPort.run(
      'port_2',
      'Monograph & Materiality Still-Life Series',
      'AI Projects',
      'Studio Experiment',
      'Tactile product packaging and editorial book direction study balancing travertine stone, linen weave, and gilded edges.',
      'Prompt Decomposition · Color System Alignment',
      'Matte charcoal hardcover edition on pale ivory travertine stone, soft architectural window shadows, 8k product photography.',
      '/src/assets/images/product_cinematic_prompts_1796595086122.jpg',
      'image',
      '2026',
      'Internal studio experiment for T.AI STUDIO digital product presentation.',
    );
    insertPort.run(
      'port_3',
      'Cinematic Motion & Continuity Blueprint',
      'AI Video',
      'Founder Project',
      'A directional study in pacing, lens selection, and keyframe-anchored motion prompts prepared for T.AI STUDIO video education.',
      'Storyboard Framing · Motion Prompt Architecture',
      'Slow lateral camera glide across brushed brass geometry and slate surfaces, 24fps film cadence, subtle warm rim illumination.',
      '/src/assets/images/product_ai_workflows_1796595086863.jpg',
      'concept',
      '2026',
      'Founder creative direction blueprint; upload live rendered clips via Admin Portfolio Manager.',
    );
    insertPort.run(
      'port_4',
      'CSAN Creative Technology Showcase Slot',
      'CSAN Projects',
      'Founder Project',
      'Dedicated showcase slot reserved for verified CSAN-related creative and computer science project documentation curated by Christiana Ekeada.',
      'CSAN Project Documentation · Founder Archive',
      'Structured case-study slot ready for permission-cleared project media and technical notes.',
      '/src/assets/images/learn_academy_atelier_1796595088314.jpg',
      'concept',
      '2026',
      'Verified founder archive slot; media & notes editable from Admin Dashboard.',
    );
  }

  // Seed a demo learner account (non-admin) for immediate testing of customer flows
  const demoUser = db
    .prepare('SELECT id FROM profiles WHERE email = ?')
    .get('learner@taistudio.example') as { id: string } | undefined;

  if (!demoUser) {
    const userId = 'user_demo_learner';
    db.prepare(`
      INSERT INTO profiles (id, email, password_hash, display_name, role)
      VALUES (?, ?, ?, ?, 'member')
    `).run(userId, 'learner@taistudio.example', hashPassword('CreateSmarter2026!'), 'Amara Okafor (Demo Learner)');

    db.prepare(`
      INSERT INTO credit_accounts (user_id, balance, reserved) VALUES (?, 50, 0)
    `).run(userId);

    db.prepare(`
      INSERT INTO credit_transactions (id, user_id, tx_type, amount, balance_after, reference_id, note)
      VALUES (?, ?, 'grant', 50, 50, 'starter_grant', 'Welcome starter studio credits')
    `).run(`tx_${crypto.randomBytes(6).toString('hex')}`, userId);

    db.prepare(`
      INSERT INTO projects (id, user_id, title, description, category)
      VALUES (?, ?, ?, ?, ?)
    `).run(
      'proj_demo_1',
      userId,
      'Editorial Brand Lookbook',
      'Warm ivory and brushed gold visual direction tests for an independent fashion journal.',
      'AI Creative Project',
    );
  }
}

export function getPlatformSettings(): PlatformSettings {
  const row = db.prepare('SELECT * FROM platform_settings WHERE id = 1').get() as {
    credit_value_usd: number;
    margin_multiplier: number;
    image_base_credits: number;
    video_per_second_credits: number;
    ngn_per_usd_rate: number;
    free_starter_credits: number;
    selar_store_url: string;
  };
  return {
    creditValueUsd: row.credit_value_usd,
    marginMultiplier: row.margin_multiplier,
    imageBaseCredits: row.image_base_credits,
    videoPerSecondCredits: row.video_per_second_credits,
    ngnPerUsdRate: row.ngn_per_usd_rate,
    freeStarterCredits: row.free_starter_credits,
    selarStoreUrl: row.selar_store_url,
  };
}

export function grantInitialCreditsIfMissing(userId: string, amount: number): void {
  const existing = db.prepare('SELECT user_id FROM credit_accounts WHERE user_id = ?').get(userId);
  if (!existing) {
    db.prepare('INSERT INTO credit_accounts (user_id, balance, reserved) VALUES (?, ?, 0)').run(userId, amount);
    db.prepare(`
      INSERT INTO credit_transactions (id, user_id, tx_type, amount, balance_after, reference_id, note)
      VALUES (?, ?, 'grant', ?, ?, 'signup_grant', 'Free starter credits upon account creation')
    `).run(`tx_${crypto.randomBytes(6).toString('hex')}`, userId, amount, amount);
  }
}
