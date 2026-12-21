import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { checkServerFirestoreReady, verifyBearerUser } from './server/firebaseAdmin';
import {
  getPublicApiFarms,
  getPublicApiOverview,
  getPublicApiPrices,
  getPublicApiProducts,
  getPublicApiTrace,
  publicApiRateLimit,
} from './server/publicApiEngine';
import {
  executeCheckout,
  getAdminOrderSummary,
  HttpError,
  transitionOrderStatus,
  updateOrderPayment,
} from './server/orderEngine';
import {
  acceptDeliveryOffer,
  assignRiderToDelivery,
  confirmRiderPayout,
  fileDeliveryDispute,
  getAdminLogisticsOverview,
  getDeliveryFeeConfig,
  getDeliveryTracking,
  getMyRiderEarnings,
  getMyRiderState,
  listAvailableOffers,
  quoteDeliveryFees,
  rejectDeliveryOffer,
  requestDeliveryForOrder,
  reviewRiderApplication,
  saveDeliveryFeeConfig,
  submitRiderApplication,
  transitionDeliveryStatus,
  updateRiderAvailability,
  updateRiderLocation,
} from './server/logisticsEngine';
import {
  deleteKnowledgeArticle,
  deleteMyConversation,
  getAdminAiOverview,
  getAiPublicStatus,
  getConversationMessages,
  getExternalIntelligenceStatus,
  getFarmIntelligenceSummary,
  listKnowledgeArticles,
  listMyConversations,
  runAiTurn,
  saveKnowledgeArticle,
  submitAiFeedback,
  updateAdminAiConfig,
} from './server/aiEngine';
import {
  applyFeaturedPlacement,
  cancelOrRefundSubscription,
  createAdCampaign,
  getAdminRevenueOverview,
  getFarmerFinancialDashboard,
  getMonetizationConfigAndTiers,
  getUserEntitlements,
  listActiveAdCampaigns,
  listActiveFeaturedPlacements,
  requestSubscription,
  reviewAdCampaign,
  reviewFeaturedPlacement,
  runSubscriptionMaintenance,
  saveMonetizationConfig,
  saveSubscriptionTier,
  trackAdEvent,
  verifyAndActivateSubscription,
} from './server/revenueEngine';
import {
  addPostComment,
  applyCoopMembership,
  applyGovernmentOffice,
  applyOrgVerification,
  createAssistanceProgram,
  createCommunityPost,
  createEvent,
  createFarmerGroup,
  createProgram,
  deletePostComment,
  getAggregatedAnalytics,
  getGovernmentDashboard,
  getGovernmentPortalPublic,
  getOrganizationDetail,
  joinOrLeaveGroup,
  listAssistancePrograms,
  listCommunityFeed,
  listEvents,
  listFarmerGroups,
  listMyAssistanceApplications,
  listOrganizations,
  listPostComments,
  listPrograms,
  listVerifiedAnnouncements,
  moderateCommunityReport,
  publishVerifiedAnnouncement,
  registerForEvent,
  registerForProgram,
  registerOrganization,
  reviewAssistanceApplication,
  reviewCoopMembership,
  reviewGovernmentOffice,
  reviewOrgVerification,
  submitAssistanceApplication,
  submitCommunityReport,
  updateOrDeleteCommunityPost,
} from './server/communityEngine';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

async function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Baseline security headers (X-Frame-Options intentionally omitted for iframe embedding)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'geolocation=(self), camera=(self), microphone=()');
    next();
  });

  // Lightweight per-IP sliding-window rate limit for /api/* (excludes /api/health)
  const apiHits = new Map<string, number[]>();
  const RATE_WINDOW_MS = 60_000;
  const RATE_LIMIT_MAX = 180;
  app.use('/api', (req, res, next) => {
    if (req.path === '/health') return next();
    const ip = String(req.ip || req.socket.remoteAddress || 'unknown');
    const now = Date.now();
    const recent = (apiHits.get(ip) || []).filter((t) => now - t < RATE_WINDOW_MS);
    if (recent.length >= RATE_LIMIT_MAX) {
      res.setHeader('Retry-After', '60');
      res.status(429).json({ error: 'Too many requests. Please try again in a minute.' });
      return;
    }
    recent.push(now);
    apiHits.set(ip, recent);
    if (apiHits.size > 5000) {
      for (const [k, v] of apiHits.entries()) {
        if (v.every((t) => now - t >= RATE_WINDOW_MS)) apiHits.delete(k);
      }
    }
    next();
  });

  app.use(express.json({ limit: '5mb' }));
  app.use((err: { type?: string; status?: number }, _req: Request, res: Response, next: (e?: unknown) => void) => {
    if (err && (err.type === 'entity.parse.failed' || err.status === 400)) {
      res.status(400).json({ error: 'Invalid JSON request payload.' });
      return;
    }
    if (err && err.type === 'entity.too.large') {
      res.status(413).json({ error: 'Request payload exceeds the 5 MB limit.' });
      return;
    }
    next(err);
  });

  // Lightweight health check
  app.get('/api/health', async (_req: Request, res: Response) => {
    const aiStatus = await getAiPublicStatus().catch(() => ({ configured: false }));
    res.json({
      ok: true,
      service: 'agrigo-api',
      aiConfigured: aiStatus.configured,
    });
  });

  // Phase 4: Trusted order backend capabilities
  app.get('/api/orders/capabilities', async (_req: Request, res: Response) => {
    const probe = await checkServerFirestoreReady();
    res.json({
      serverTransactionsReady: probe.ready,
      message: probe.ready
        ? 'Trusted server-side order transactions are active.'
        : probe.reason,
    });
  });

  // Phase 4: Atomic multi-farmer checkout
  app.post('/api/orders/checkout', async (req: Request, res: Response) => {
    try {
      const caller = await verifyBearerUser(req);
      const result = await executeCheckout(caller, req.body ?? {});
      res.status(result.deduplicated ? 200 : 201).json(result);
    } catch (err) {
      const status = err instanceof HttpError ? err.status : (err as { status?: number })?.status || 500;
      const message = err instanceof Error ? err.message : 'Unable to complete checkout.';
      const code = err instanceof HttpError ? err.code : undefined;
      res.status(status).json({ error: message, ...(code ? { code } : {}) });
    }
  });

  // Phase 4: Order status transitions (buyer/seller/admin state machine)
  app.post('/api/orders/:orderId/status', async (req: Request, res: Response) => {
    try {
      const caller = await verifyBearerUser(req);
      const result = await transitionOrderStatus(caller, String(req.params.orderId), req.body ?? {});
      res.json(result);
    } catch (err) {
      const status = err instanceof HttpError ? err.status : (err as { status?: number })?.status || 500;
      const message = err instanceof Error ? err.message : 'Unable to update order status.';
      res.status(status).json({ error: message });
    }
  });

  // Phase 4: Auditable payment evidence & confirmations
  app.post('/api/orders/:orderId/payment', async (req: Request, res: Response) => {
    try {
      const caller = await verifyBearerUser(req);
      const result = await updateOrderPayment(caller, String(req.params.orderId), req.body ?? {});
      res.json(result);
    } catch (err) {
      const status = err instanceof HttpError ? err.status : (err as { status?: number })?.status || 500;
      const message = err instanceof Error ? err.message : 'Unable to update payment record.';
      res.status(status).json({ error: message });
    }
  });

  // Phase 4: Admin real transaction summary
  app.get('/api/orders/admin/summary', async (req: Request, res: Response) => {
    try {
      const caller = await verifyBearerUser(req);
      const summary = await getAdminOrderSummary(caller);
      res.json(summary);
    } catch (err) {
      const status = err instanceof HttpError ? err.status : (err as { status?: number })?.status || 500;
      const message = err instanceof Error ? err.message : 'Unable to load admin summary.';
      res.status(status).json({ error: message });
    }
  });

  // Phase 6: Delivery & Logistics API
  const wrapRoute = (fn: (req: Request, res: Response) => Promise<void>) => async (req: Request, res: Response) => {
    try {
      await fn(req, res);
    } catch (err) {
      const status = err instanceof HttpError ? err.status : (err as { status?: number })?.status || 500;
      const message = err instanceof Error ? err.message : 'Logistics request failed.';
      res.status(status).json({ error: message });
    }
  };

  app.get('/api/logistics/fees', wrapRoute(async (_req, res) => {
    res.json(await getDeliveryFeeConfig());
  }));
  app.post('/api/logistics/fees/quote', wrapRoute(async (req, res) => {
    res.json(await quoteDeliveryFees(req.body ?? {}));
  }));
  app.get('/api/logistics/riders/me', wrapRoute(async (req, res) => {
    const caller = await verifyBearerUser(req);
    res.json(await getMyRiderState(caller));
  }));
  app.post('/api/logistics/riders/apply', wrapRoute(async (req, res) => {
    const caller = await verifyBearerUser(req);
    res.json(await submitRiderApplication(caller, req.body ?? {}));
  }));
  app.post('/api/logistics/riders/availability', wrapRoute(async (req, res) => {
    const caller = await verifyBearerUser(req);
    res.json(await updateRiderAvailability(caller, req.body ?? {}));
  }));
  app.get('/api/logistics/riders/earnings', wrapRoute(async (req, res) => {
    const caller = await verifyBearerUser(req);
    res.json(await getMyRiderEarnings(caller));
  }));
  app.get('/api/logistics/offers', wrapRoute(async (req, res) => {
    const caller = await verifyBearerUser(req);
    res.json(await listAvailableOffers(caller));
  }));
  app.post('/api/logistics/orders/:orderId/request', wrapRoute(async (req, res) => {
    const caller = await verifyBearerUser(req);
    res.json(await requestDeliveryForOrder(caller, String(req.params.orderId)));
  }));
  app.get('/api/logistics/deliveries/:deliveryId', wrapRoute(async (req, res) => {
    const caller = await verifyBearerUser(req);
    res.json(await getDeliveryTracking(caller, String(req.params.deliveryId)));
  }));
  app.post('/api/logistics/deliveries/:deliveryId/accept', wrapRoute(async (req, res) => {
    const caller = await verifyBearerUser(req);
    res.json(await acceptDeliveryOffer(caller, String(req.params.deliveryId)));
  }));
  app.post('/api/logistics/deliveries/:deliveryId/reject', wrapRoute(async (req, res) => {
    const caller = await verifyBearerUser(req);
    res.json(await rejectDeliveryOffer(caller, String(req.params.deliveryId), req.body ?? {}));
  }));
  app.post('/api/logistics/deliveries/:deliveryId/status', wrapRoute(async (req, res) => {
    const caller = await verifyBearerUser(req);
    res.json(await transitionDeliveryStatus(caller, String(req.params.deliveryId), req.body ?? {}));
  }));
  app.post('/api/logistics/deliveries/:deliveryId/dispute', wrapRoute(async (req, res) => {
    const caller = await verifyBearerUser(req);
    res.json(await fileDeliveryDispute(caller, String(req.params.deliveryId), req.body ?? {}));
  }));
  app.post('/api/logistics/deliveries/:deliveryId/location', wrapRoute(async (req, res) => {
    const caller = await verifyBearerUser(req);
    res.json(await updateRiderLocation(caller, String(req.params.deliveryId), req.body ?? {}));
  }));
  app.get('/api/logistics/admin/overview', wrapRoute(async (req, res) => {
    const caller = await verifyBearerUser(req);
    res.json(await getAdminLogisticsOverview(caller));
  }));
  app.post('/api/logistics/admin/riders/:riderUid/review', wrapRoute(async (req, res) => {
    const caller = await verifyBearerUser(req);
    res.json(await reviewRiderApplication(caller, String(req.params.riderUid), req.body ?? {}));
  }));
  app.post('/api/logistics/admin/deliveries/:deliveryId/assign', wrapRoute(async (req, res) => {
    const caller = await verifyBearerUser(req);
    res.json(await assignRiderToDelivery(caller, String(req.params.deliveryId), req.body ?? {}));
  }));
  app.put('/api/logistics/admin/fees', wrapRoute(async (req, res) => {
    const caller = await verifyBearerUser(req);
    res.json(await saveDeliveryFeeConfig(caller, req.body ?? {}));
  }));
  app.post('/api/logistics/admin/payouts', wrapRoute(async (req, res) => {
    const caller = await verifyBearerUser(req);
    res.json(await confirmRiderPayout(caller, req.body ?? {}));
  }));

  // Phase 7: AI Agricultural Assistant (Authenticated, Rate-Limited, KB-Grounded, Gemini API)
  const wrapAi = (fn: (req: Request, res: Response) => Promise<void>) => async (req: Request, res: Response) => {
    try {
      await fn(req, res);
    } catch (err) {
      const status = err instanceof HttpError ? err.status : (err as { status?: number })?.status || 500;
      const message = err instanceof Error ? err.message : 'AI assistant request failed.';
      const code = err instanceof HttpError ? err.code : undefined;
      res.status(status).json({ error: message, ...(code ? { code } : {}) });
    }
  };

  app.get('/api/ai/status', wrapAi(async (_req, res) => {
    res.json(await getAiPublicStatus());
  }));
  app.get('/api/ai/intelligence', wrapAi(async (_req, res) => {
    res.json(getExternalIntelligenceStatus());
  }));
  app.get('/api/ai/knowledge', wrapAi(async (_req, res) => {
    res.json(await listKnowledgeArticles(null, false));
  }));
  app.post('/api/ai/chat', wrapAi(async (req, res) => {
    const caller = await verifyBearerUser(req);
    res.json(await runAiTurn(caller, req.body ?? {}));
  }));
  app.post('/api/ai/assistant', wrapAi(async (req, res) => {
    const caller = await verifyBearerUser(req);
    res.json(await runAiTurn(caller, { ...(req.body ?? {}), mode: req.body?.mode || 'chat' }));
  }));
  app.post('/api/ai/crop-check', wrapAi(async (req, res) => {
    const caller = await verifyBearerUser(req);
    res.json(await runAiTurn(caller, {
      ...(req.body ?? {}),
      mode: 'image_analysis',
      prompt: req.body?.note || req.body?.prompt || 'Inspect this crop photo as a preliminary educational observation.',
    }));
  }));
  app.get('/api/ai/farm-summary', wrapAi(async (req, res) => {
    const caller = await verifyBearerUser(req);
    res.json(await getFarmIntelligenceSummary(caller));
  }));
  app.get('/api/ai/conversations', wrapAi(async (req, res) => {
    const caller = await verifyBearerUser(req);
    res.json(await listMyConversations(caller));
  }));
  app.get('/api/ai/conversations/:conversationId', wrapAi(async (req, res) => {
    const caller = await verifyBearerUser(req);
    res.json(await getConversationMessages(caller, String(req.params.conversationId)));
  }));
  app.delete('/api/ai/conversations/:conversationId', wrapAi(async (req, res) => {
    const caller = await verifyBearerUser(req);
    res.json(await deleteMyConversation(caller, String(req.params.conversationId)));
  }));
  app.post('/api/ai/feedback', wrapAi(async (req, res) => {
    const caller = await verifyBearerUser(req);
    res.json(await submitAiFeedback(caller, req.body ?? {}));
  }));
  app.get('/api/ai/admin/overview', wrapAi(async (req, res) => {
    const caller = await verifyBearerUser(req);
    res.json(await getAdminAiOverview(caller));
  }));
  app.put('/api/ai/admin/config', wrapAi(async (req, res) => {
    const caller = await verifyBearerUser(req);
    res.json(await updateAdminAiConfig(caller, req.body ?? {}));
  }));
  app.post('/api/ai/admin/knowledge', wrapAi(async (req, res) => {
    const caller = await verifyBearerUser(req);
    res.status(201).json(await saveKnowledgeArticle(caller, req.body ?? {}));
  }));
  app.put('/api/ai/admin/knowledge/:articleId', wrapAi(async (req, res) => {
    const caller = await verifyBearerUser(req);
    res.json(await saveKnowledgeArticle(caller, req.body ?? {}, String(req.params.articleId)));
  }));
  app.delete('/api/ai/admin/knowledge/:articleId', wrapAi(async (req, res) => {
    const caller = await verifyBearerUser(req);
    res.json(await deleteKnowledgeArticle(caller, String(req.params.articleId)));
  }));

  // Phase 8: Revenue & Monetization System (Server-Authoritative, Immutable Ledger)
  const wrapRev =
    (handler: (req: Request, res: Response) => Promise<void>) =>
    async (req: Request, res: Response) => {
      try {
        await handler(req, res);
      } catch (err) {
        const status = err instanceof HttpError ? err.status : (err as { status?: number })?.status || 500;
        const message = err instanceof Error ? err.message : 'Revenue service encountered an unexpected error.';
        const code = err instanceof HttpError ? err.code : undefined;
        if (status >= 500) {
          console.error('Revenue API error:', message);
        }
        res.status(status).json({ error: message, ...(code ? { code } : {}) });
      }
    };

  app.get('/api/revenue/config', wrapRev(async (_req, res) => {
    res.json(await getMonetizationConfigAndTiers());
  }));
  app.get('/api/revenue/featured', wrapRev(async (_req, res) => {
    res.json(await listActiveFeaturedPlacements());
  }));
  app.get('/api/revenue/ads', wrapRev(async (_req, res) => {
    res.json(await listActiveAdCampaigns());
  }));
  app.post('/api/revenue/ads/:campaignId/track', wrapRev(async (req, res) => {
    const actorKey = String(req.ip || 'anon');
    res.json(await trackAdEvent(String(req.params.campaignId), String(req.body?.event || ''), actorKey));
  }));

  // Authenticated farmer / advertiser routes
  app.get('/api/revenue/entitlements', wrapRev(async (req, res) => {
    const caller = await verifyBearerUser(req);
    res.json(await getUserEntitlements(caller.uid));
  }));
  app.get('/api/revenue/farmer-dashboard', wrapRev(async (req, res) => {
    const caller = await verifyBearerUser(req);
    res.json(await getFarmerFinancialDashboard(caller));
  }));
  app.post('/api/revenue/subscriptions/request', wrapRev(async (req, res) => {
    const caller = await verifyBearerUser(req);
    res.status(201).json(await requestSubscription(caller, req.body ?? {}));
  }));
  app.post('/api/revenue/subscriptions/:subId/cancel', wrapRev(async (req, res) => {
    const caller = await verifyBearerUser(req);
    res.json(await cancelOrRefundSubscription(caller, String(req.params.subId), 'cancel', req.body ?? {}));
  }));
  app.post('/api/revenue/featured/apply', wrapRev(async (req, res) => {
    const caller = await verifyBearerUser(req);
    res.status(201).json(await applyFeaturedPlacement(caller, req.body ?? {}));
  }));
  app.post('/api/revenue/ads/create', wrapRev(async (req, res) => {
    const caller = await verifyBearerUser(req);
    res.status(201).json(await createAdCampaign(caller, req.body ?? {}));
  }));

  // Admin Revenue Console routes
  app.get('/api/revenue/admin/overview', wrapRev(async (req, res) => {
    const caller = await verifyBearerUser(req);
    res.json(await getAdminRevenueOverview(caller));
  }));
  app.put('/api/revenue/admin/config', wrapRev(async (req, res) => {
    const caller = await verifyBearerUser(req);
    res.json(await saveMonetizationConfig(caller, req.body ?? {}));
  }));
  app.put('/api/revenue/admin/tiers/:tierId', wrapRev(async (req, res) => {
    const caller = await verifyBearerUser(req);
    res.json(await saveSubscriptionTier(caller, String(req.params.tierId), req.body ?? {}));
  }));
  app.post('/api/revenue/admin/subscriptions/:subId/verify', wrapRev(async (req, res) => {
    const caller = await verifyBearerUser(req);
    res.json(await verifyAndActivateSubscription(caller, String(req.params.subId), req.body ?? {}));
  }));
  app.post('/api/revenue/admin/subscriptions/:subId/refund', wrapRev(async (req, res) => {
    const caller = await verifyBearerUser(req);
    res.json(await cancelOrRefundSubscription(caller, String(req.params.subId), 'refund', req.body ?? {}));
  }));
  app.post('/api/revenue/admin/subscriptions/maintenance', wrapRev(async (req, res) => {
    const caller = await verifyBearerUser(req);
    res.json(await runSubscriptionMaintenance(caller));
  }));
  app.post('/api/revenue/admin/featured/:placementId/review', wrapRev(async (req, res) => {
    const caller = await verifyBearerUser(req);
    res.json(await reviewFeaturedPlacement(caller, String(req.params.placementId), req.body ?? {}));
  }));
  app.post('/api/revenue/admin/ads/:campaignId/review', wrapRev(async (req, res) => {
    const caller = await verifyBearerUser(req);
    res.json(await reviewAdCampaign(caller, String(req.params.campaignId), req.body ?? {}));
  }));

  // Phase 9: Community, Organizations & Government Portal
  const wrapP9 =
    (handler: (req: Request, res: Response) => Promise<void>) =>
    async (req: Request, res: Response) => {
      try {
        await handler(req, res);
      } catch (err) {
        const status = err instanceof HttpError ? err.status : (err as { status?: number })?.status || 500;
        const message = err instanceof Error ? err.message : 'Community service error.';
        const code = err instanceof HttpError ? err.code : undefined;
        if (status >= 500) console.error('Phase 9 API error:', message);
        res.status(status).json({ error: message, ...(code ? { code } : {}) });
      }
    };

  // Community Feed, Comments, Reactions & Moderation
  app.get('/api/community/posts', wrapP9(async (req, res) => {
    res.json(await listCommunityFeed({
      category: String(req.query.category || ''),
      municipality: String(req.query.municipality || ''),
      province: String(req.query.province || ''),
      search: String(req.query.search || ''),
      limitNum: Number(req.query.limit || 30),
    }));
  }));
  app.post('/api/community/posts', wrapP9(async (req, res) => {
    const caller = await verifyBearerUser(req);
    res.status(201).json(await createCommunityPost(caller, req.body ?? {}));
  }));
  app.put('/api/community/posts/:postId', wrapP9(async (req, res) => {
    const caller = await verifyBearerUser(req);
    res.json(await updateOrDeleteCommunityPost(caller, String(req.params.postId), 'edit', req.body ?? {}));
  }));
  app.delete('/api/community/posts/:postId', wrapP9(async (req, res) => {
    const caller = await verifyBearerUser(req);
    res.json(await updateOrDeleteCommunityPost(caller, String(req.params.postId), 'delete', {}));
  }));
  app.post('/api/community/posts/:postId/react', wrapP9(async (req, res) => {
    const caller = await verifyBearerUser(req);
    res.json(await updateOrDeleteCommunityPost(caller, String(req.params.postId), 'react', {}));
  }));
  app.get('/api/community/posts/:postId/comments', wrapP9(async (req, res) => {
    res.json(await listPostComments(String(req.params.postId)));
  }));
  app.post('/api/community/posts/:postId/comments', wrapP9(async (req, res) => {
    const caller = await verifyBearerUser(req);
    res.status(201).json(await addPostComment(caller, String(req.params.postId), req.body ?? {}));
  }));
  app.delete('/api/community/comments/:commentId', wrapP9(async (req, res) => {
    const caller = await verifyBearerUser(req);
    res.json(await deletePostComment(caller, String(req.params.commentId)));
  }));
  app.post('/api/community/reports', wrapP9(async (req, res) => {
    const caller = await verifyBearerUser(req);
    res.status(201).json(await submitCommunityReport(caller, req.body ?? {}));
  }));
  app.post('/api/community/admin/reports/:reportId/moderate', wrapP9(async (req, res) => {
    const caller = await verifyBearerUser(req);
    res.json(await moderateCommunityReport(caller, String(req.params.reportId), req.body ?? {}));
  }));

  // Events, Farmer Groups & Verified Announcements
  app.get('/api/community/events', wrapP9(async (req, res) => {
    res.json(await listEvents({ municipality: String(req.query.municipality || '') }));
  }));
  app.post('/api/community/events', wrapP9(async (req, res) => {
    const caller = await verifyBearerUser(req);
    res.status(201).json(await createEvent(caller, req.body ?? {}));
  }));
  app.post('/api/community/events/:eventId/register', wrapP9(async (req, res) => {
    const caller = await verifyBearerUser(req);
    res.json(await registerForEvent(caller, String(req.params.eventId)));
  }));
  app.get('/api/community/groups', wrapP9(async (req, res) => {
    res.json(await listFarmerGroups({
      municipality: String(req.query.municipality || ''),
      province: String(req.query.province || ''),
      groupType: String(req.query.groupType || ''),
    }));
  }));
  app.post('/api/community/groups', wrapP9(async (req, res) => {
    const caller = await verifyBearerUser(req);
    res.status(201).json(await createFarmerGroup(caller, req.body ?? {}));
  }));
  app.post('/api/community/groups/:groupId/join', wrapP9(async (req, res) => {
    const caller = await verifyBearerUser(req);
    res.json(await joinOrLeaveGroup(caller, String(req.params.groupId), true));
  }));
  app.post('/api/community/groups/:groupId/leave', wrapP9(async (req, res) => {
    const caller = await verifyBearerUser(req);
    res.json(await joinOrLeaveGroup(caller, String(req.params.groupId), false));
  }));
  app.get('/api/community/announcements', wrapP9(async (req, res) => {
    res.json(await listVerifiedAnnouncements({ municipality: String(req.query.municipality || '') }));
  }));
  app.post('/api/community/announcements', wrapP9(async (req, res) => {
    const caller = await verifyBearerUser(req);
    res.status(201).json(await publishVerifiedAnnouncement(caller, req.body ?? {}));
  }));

  // Organizations, Cooperatives, Programs & Assistance (static paths BEFORE :orgId!)
  app.get('/api/organizations', wrapP9(async (req, res) => {
    res.json(await listOrganizations({
      orgType: String(req.query.orgType || ''),
      municipality: String(req.query.municipality || ''),
      province: String(req.query.province || ''),
    }));
  }));
  app.post('/api/organizations', wrapP9(async (req, res) => {
    const caller = await verifyBearerUser(req);
    res.status(201).json(await registerOrganization(caller, req.body ?? {}));
  }));
  app.get('/api/organizations/programs/list', wrapP9(async (req, res) => {
    res.json(await listPrograms({
      category: String(req.query.category || ''),
      municipality: String(req.query.municipality || ''),
    }));
  }));
  app.post('/api/organizations/programs', wrapP9(async (req, res) => {
    const caller = await verifyBearerUser(req);
    res.status(201).json(await createProgram(caller, req.body ?? {}));
  }));
  app.post('/api/organizations/programs/:programId/register', wrapP9(async (req, res) => {
    const caller = await verifyBearerUser(req);
    res.json(await registerForProgram(caller, String(req.params.programId)));
  }));
  app.get('/api/organizations/assistance/list', wrapP9(async (_req, res) => {
    res.json(await listAssistancePrograms());
  }));
  app.post('/api/organizations/assistance', wrapP9(async (req, res) => {
    const caller = await verifyBearerUser(req);
    res.status(201).json(await createAssistanceProgram(caller, req.body ?? {}));
  }));
  app.get('/api/organizations/assistance/my-applications', wrapP9(async (req, res) => {
    const caller = await verifyBearerUser(req);
    res.json(await listMyAssistanceApplications(caller));
  }));
  app.post('/api/organizations/assistance/:programId/apply', wrapP9(async (req, res) => {
    const caller = await verifyBearerUser(req);
    res.status(201).json(await submitAssistanceApplication(caller, String(req.params.programId), req.body ?? {}));
  }));
  app.post('/api/organizations/assistance/applications/:appId/review', wrapP9(async (req, res) => {
    const caller = await verifyBearerUser(req);
    res.json(await reviewAssistanceApplication(caller, String(req.params.appId), req.body ?? {}));
  }));
  app.get('/api/organizations/analytics/summary', wrapP9(async (req, res) => {
    const caller = await verifyBearerUser(req);
    res.json(await getAggregatedAnalytics(caller));
  }));
  app.post('/api/organizations/admin/:orgId/verify', wrapP9(async (req, res) => {
    const caller = await verifyBearerUser(req);
    res.json(await reviewOrgVerification(caller, String(req.params.orgId), req.body ?? {}));
  }));
  app.get('/api/organizations/:orgId', wrapP9(async (req, res) => {
    let caller = null;
    try {
      if (req.headers.authorization) caller = await verifyBearerUser(req);
    } catch { /* public view fallback */ }
    res.json(await getOrganizationDetail(caller, String(req.params.orgId)));
  }));
  app.post('/api/organizations/:orgId/verify-apply', wrapP9(async (req, res) => {
    const caller = await verifyBearerUser(req);
    res.json(await applyOrgVerification(caller, String(req.params.orgId), req.body ?? {}));
  }));
  app.post('/api/organizations/:orgId/members/apply', wrapP9(async (req, res) => {
    const caller = await verifyBearerUser(req);
    res.json(await applyCoopMembership(caller, String(req.params.orgId), req.body ?? {}));
  }));
  app.post('/api/organizations/:orgId/members/:memberUserId/review', wrapP9(async (req, res) => {
    const caller = await verifyBearerUser(req);
    res.json(await reviewCoopMembership(caller, String(req.params.orgId), String(req.params.memberUserId), req.body ?? {}));
  }));

  // Government Information & Coordination Portal
  app.get('/api/government/public', wrapP9(async (_req, res) => {
    res.json(await getGovernmentPortalPublic());
  }));
  app.post('/api/government/apply', wrapP9(async (req, res) => {
    const caller = await verifyBearerUser(req);
    res.status(201).json(await applyGovernmentOffice(caller, req.body ?? {}));
  }));
  app.get('/api/government/dashboard', wrapP9(async (req, res) => {
    const caller = await verifyBearerUser(req);
    res.json(await getGovernmentDashboard(caller));
  }));
  app.post('/api/government/admin/:officeId/review', wrapP9(async (req, res) => {
    const caller = await verifyBearerUser(req);
    res.json(await reviewGovernmentOffice(caller, String(req.params.officeId), req.body ?? {}));
  }));

  // Public Read-Only Developer API v1 (PII-free, rate-limited)
  app.get('/api/public/v1/overview', publicApiRateLimit, async (_req, res) => {
    try {
      res.setHeader('Cache-Control', 'public, max-age=15');
      res.json(await getPublicApiOverview());
    } catch {
      res.status(500).json({ error: 'Unable to load platform overview.' });
    }
  });
  app.get('/api/public/v1/products', publicApiRateLimit, async (req, res) => {
    try {
      res.setHeader('Cache-Control', 'public, max-age=15');
      res.json(
        await getPublicApiProducts({
          category: typeof req.query.category === 'string' ? req.query.category : undefined,
          municipality: typeof req.query.municipality === 'string' ? req.query.municipality : undefined,
          harvestStatus: typeof req.query.harvestStatus === 'string' ? req.query.harvestStatus : undefined,
          q: typeof req.query.q === 'string' ? req.query.q : undefined,
          limit: typeof req.query.limit === 'string' ? Number(req.query.limit) : undefined,
        })
      );
    } catch {
      res.status(500).json({ error: 'Unable to load marketplace products.' });
    }
  });
  app.get('/api/public/v1/prices', publicApiRateLimit, async (req, res) => {
    try {
      res.setHeader('Cache-Control', 'public, max-age=15');
      res.json(
        await getPublicApiPrices({
          category: typeof req.query.category === 'string' ? req.query.category : undefined,
          municipality: typeof req.query.municipality === 'string' ? req.query.municipality : undefined,
          harvestStatus: typeof req.query.harvestStatus === 'string' ? req.query.harvestStatus : undefined,
          q: typeof req.query.q === 'string' ? req.query.q : undefined,
        })
      );
    } catch {
      res.status(500).json({ error: 'Unable to compute live market prices.' });
    }
  });
  app.get('/api/public/v1/farms', publicApiRateLimit, async (req, res) => {
    try {
      res.setHeader('Cache-Control', 'public, max-age=15');
      res.json(
        await getPublicApiFarms({
          municipality: typeof req.query.municipality === 'string' ? req.query.municipality : undefined,
          verifiedOnly: req.query.verified === 'true',
          limit: typeof req.query.limit === 'string' ? Number(req.query.limit) : undefined,
        })
      );
    } catch {
      res.status(500).json({ error: 'Unable to load public farms.' });
    }
  });
  app.get('/api/public/v1/trace/:productId', publicApiRateLimit, async (req, res) => {
    try {
      const record = await getPublicApiTrace(String(req.params.productId));
      if (!record) {
        res.status(404).json({ error: 'Active product traceability record not found.' });
        return;
      }
      res.setHeader('Cache-Control', 'public, max-age=30');
      res.json(record);
    } catch {
      res.status(500).json({ error: 'Unable to load product traceability record.' });
    }
  });

  if (isProd) {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AgriGo server listening on http://localhost:${PORT}`);
  });
}

createApp().catch((err) => {
  console.error('Failed to start AgriGo server:', err);
  process.exit(1);
});
