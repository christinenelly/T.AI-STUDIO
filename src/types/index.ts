export type UserRole = 'member' | 'creator' | 'admin';

export type CurrencyCode = 'USD' | 'NGN';

export interface UserProfile {
  id: string;
  email: string;
  displayName: string;
  role: UserRole;
  avatarUrl: string | null;
  createdAt: string;
}

export interface CreditAccount {
  userId: string;
  balance: number;
  reserved: number;
  updatedAt: string;
}

export interface CreditTransaction {
  id: string;
  userId: string;
  txType: 'grant' | 'purchase' | 'reserve' | 'debit' | 'refund' | 'adjustment';
  amount: number;
  balanceAfter: number;
  referenceId: string | null;
  note: string;
  createdAt: string;
}

export interface ProductFile {
  id: string;
  productId: string;
  fileName: string;
  fileType: string;
  version: string;
  contentBody?: string;
}

export interface DigitalProduct {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  category: string;
  format: string;
  priceUsd: number;
  priceNgn: number;
  coverImageUrl: string;
  previewExcerpt: string;
  selarUrl: string | null;
  status: 'draft' | 'published' | 'archived';
  featured: boolean;
  createdAt: string;
  files?: ProductFile[];
}

export interface OrderItem {
  id: string;
  orderId: string;
  productId: string;
  titleSnapshot: string;
  priceSnapshot: number;
}

export interface OrderRecord {
  id: string;
  userId: string;
  totalAmount: number;
  currency: CurrencyCode;
  paymentStatus: 'pending' | 'paid' | 'failed' | 'refunded';
  orderStatus: 'created' | 'fulfilled' | 'cancelled';
  paymentProvider: string;
  providerReference: string;
  createdAt: string;
  items: OrderItem[];
}

export interface CourseLesson {
  id: string;
  courseId: string;
  moduleTitle: string;
  lessonTitle: string;
  lessonOrder: number;
  durationMinutes: number;
  contentMarkdown: string;
  resourceNote: string | null;
  completed?: boolean;
}

export interface Course {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  level: string;
  durationLabel: string;
  coverImageUrl: string;
  instructorName: string;
  status: 'draft' | 'published' | 'archived';
  createdAt: string;
  lessons: CourseLesson[];
}

export interface StudentCertificate {
  id: string;
  certificateCode: string;
  userId: string;
  courseId: string;
  learnerName: string;
  courseTitle: string;
  issuedAt: string;
  verificationStatus: 'valid' | 'revoked';
}

export interface CreativeProject {
  id: string;
  userId: string;
  title: string;
  description: string;
  category: string;
  createdAt: string;
  assetCount?: number;
}

export interface StudioAsset {
  id: string;
  userId: string;
  projectId: string | null;
  assetType: 'image' | 'video' | 'upload';
  title: string;
  promptUsed: string | null;
  mimeType: string;
  storageUrl: string;
  aspectRatio: string | null;
  createdAt: string;
}

export interface GenerationJob {
  id: string;
  userId: string;
  projectId: string | null;
  mode: 'image' | 'video';
  provider: string;
  model: string;
  prompt: string;
  settingsJson: string;
  status: 'queued' | 'running' | 'completed' | 'failed';
  providerJobId: string | null;
  estimatedCredits: number;
  providerCostUsd: number;
  failureReason: string | null;
  assetId: string | null;
  createdAt: string;
}

export interface AssistantConversation {
  id: string;
  userId: string;
  projectId: string | null;
  title: string;
  createdAt: string;
}

export interface AssistantMessage {
  id: string;
  conversationId: string;
  role: 'user' | 'assistant';
  content: string;
  modelName: string | null;
  createdAt: string;
}

export interface PortfolioItem {
  id: string;
  title: string;
  category: 'AI Video' | 'Prompt Workflows' | 'AI Projects' | 'CSAN Projects';
  provenance: 'Founder Project' | 'Studio Experiment' | 'Concept Work';
  summary: string;
  toolsUsed: string;
  promptExcerpt: string;
  mediaUrl: string | null;
  mediaType: 'image' | 'video' | 'concept';
  yearLabel: string;
  permissionNote: string;
  published: boolean;
  createdAt: string;
}

export interface PlatformSettings {
  creditValueUsd: number;
  marginMultiplier: number;
  imageBaseCredits: number;
  videoPerSecondCredits: number;
  ngnPerUsdRate: number;
  freeStarterCredits: number;
  selarStoreUrl: string;
}

export interface AdminAuditLog {
  id: string;
  actorId: string;
  actorEmail: string;
  action: string;
  targetType: string;
  targetId: string;
  details: string;
  createdAt: string;
}

export interface ContactInquiry {
  id: string;
  name: string;
  email: string;
  inquiryType: string;
  message: string;
  status: 'new' | 'reviewed';
  createdAt: string;
}
