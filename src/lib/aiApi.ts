import { auth } from './firebase';
import type {
  AiAssistantMode,
  AiConfig,
  AiConversation,
  AiFeedback,
  AiMessage,
  AiUsageLog,
  KnowledgeArticle,
  KnowledgeCategory,
  PreferredLanguage,
} from './types';

async function getAuthHeaders(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) throw new Error('Please sign in first.');
  const token = await user.getIdToken();
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

async function handleJson<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data?.error || 'Request failed.') as Error & { status?: number; code?: string };
    err.status = res.status;
    err.code = data?.code;
    throw err;
  }
  return data as T;
}

export interface AiStatusResponse {
  configured: boolean;
  enabled: boolean;
  model: string;
  allowImageInput: boolean;
  allowedModels: string[];
  limits: {
    maxRequestsPerMinute: number;
    maxDailyRequestsPerUser: number;
    maxPromptChars: number;
  };
  provider: string;
}

export interface FarmIntelligenceSummary {
  generatedAt: string;
  farmCount: number;
  farmNames: string[];
  totalPlans: number;
  activePlans: number;
  crops: string[];
  plansPreview: {
    plotName: string;
    crop: string;
    intercrop: string;
    status: string;
    areaSqm: number;
    expectedHarvestDate: string;
  }[];
  expenseCount: number;
  totalExpenses: number;
  recordedIncome: number;
  estimatedNet: number;
  expenseByCategory: Record<string, number>;
  harvestCount: number;
  estimatedHarvestQty: number;
  actualHarvestQty: number;
  actualHarvestSalesEstimate: number;
  activityCount: number;
  recentActivities: { date: string; type: string; crop: string; description: string }[];
  completedLearningModules: number;
  disclaimer: string;
}

export interface ExternalIntelligenceStatus {
  checkedAt: string;
  weather: { configured: boolean; source: string; status: string; limitation: string };
  marketPrices: { configured: boolean; source: string; status: string; limitation: string };
}

export async function fetchAiStatus(): Promise<AiStatusResponse> {
  const res = await fetch('/api/ai/status');
  return handleJson(res);
}

export async function sendAiChatTurn(payload: {
  conversationId?: string;
  mode: AiAssistantMode;
  language: PreferredLanguage;
  prompt: string;
  context?: string;
  imageBase64?: string;
  mimeType?: string;
}): Promise<{
  conversationId: string;
  userMessageId: string;
  messageId: string;
  reply: string;
  disclaimer: string;
  citations: { id: string; title: string; category: string; source: string }[];
  model: string;
  mode: AiAssistantMode;
  language: PreferredLanguage;
  latencyMs: number;
}> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/ai/chat', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  return handleJson(res);
}

export async function fetchAiConversations(): Promise<{ conversations: AiConversation[] }> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/ai/conversations', { headers });
  return handleJson(res);
}

export async function fetchConversationDetail(conversationId: string): Promise<{
  conversation: AiConversation;
  messages: AiMessage[];
}> {
  const headers = await getAuthHeaders();
  const res = await fetch(`/api/ai/conversations/${encodeURIComponent(conversationId)}`, { headers });
  return handleJson(res);
}

export async function deleteAiConversation(conversationId: string): Promise<{ ok: boolean }> {
  const headers = await getAuthHeaders();
  const res = await fetch(`/api/ai/conversations/${encodeURIComponent(conversationId)}`, {
    method: 'DELETE',
    headers,
  });
  return handleJson(res);
}

export async function submitMessageFeedback(payload: {
  conversationId: string;
  messageId: string;
  rating: 'helpful' | 'not_helpful';
  comment?: string;
}): Promise<{ ok: boolean }> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/ai/feedback', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  return handleJson(res);
}

export async function fetchFarmIntelligence(): Promise<FarmIntelligenceSummary> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/ai/farm-summary', { headers });
  return handleJson(res);
}

export async function fetchExternalIntelligence(): Promise<ExternalIntelligenceStatus> {
  const res = await fetch('/api/ai/intelligence');
  return handleJson(res);
}

export async function fetchKnowledgeBase(): Promise<{ articles: KnowledgeArticle[] }> {
  const res = await fetch('/api/ai/knowledge');
  return handleJson(res);
}

// ---------- ADMIN ----------

export async function fetchAdminAiOverview(): Promise<{
  serviceStatus: {
    configured: boolean;
    enabled: boolean;
    model: string;
    allowedModels: string[];
    provider: string;
    externalIntelligence: ExternalIntelligenceStatus;
  };
  config: AiConfig;
  usageSummary: {
    totalConversations: number;
    recentRequests: number;
    okCount: number;
    errorCount: number;
    rateLimitedCount: number;
    averageLatencyMs: number | null;
    byMode: Record<string, number>;
  };
  recentLogs: AiUsageLog[];
  errorLogs: AiUsageLog[];
  feedback: AiFeedback[];
  knowledge: KnowledgeArticle[];
}> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/ai/admin/overview', { headers });
  return handleJson(res);
}

export async function updateAdminAiSettings(payload: {
  enabled: boolean;
  model: string;
  allowImageInput: boolean;
  maxRequestsPerMinute: number;
  maxDailyRequestsPerUser: number;
}) {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/ai/admin/config', {
    method: 'PUT',
    headers,
    body: JSON.stringify(payload),
  });
  return handleJson(res);
}

export async function adminSaveKnowledgeArticle(
  payload: {
    title: string;
    category: KnowledgeCategory;
    language: PreferredLanguage;
    summary: string;
    content: string;
    tags: string[];
    source: string;
    status: 'draft' | 'published';
  },
  articleId?: string
) {
  const headers = await getAuthHeaders();
  const url = articleId
    ? `/api/ai/admin/knowledge/${encodeURIComponent(articleId)}`
    : '/api/ai/admin/knowledge';
  const method = articleId ? 'PUT' : 'POST';
  const res = await fetch(url, {
    method,
    headers,
    body: JSON.stringify(payload),
  });
  return handleJson(res);
}

export async function adminDeleteKnowledgeArticle(articleId: string) {
  const headers = await getAuthHeaders();
  const res = await fetch(`/api/ai/admin/knowledge/${encodeURIComponent(articleId)}`, {
    method: 'DELETE',
    headers,
  });
  return handleJson(res);
}
