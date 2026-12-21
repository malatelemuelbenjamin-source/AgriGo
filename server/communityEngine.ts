import crypto from 'crypto';
import { FieldValue } from 'firebase-admin/firestore';
import { adminDb, checkServerFirestoreReady, type VerifiedCaller } from './firebaseAdmin';
import { HttpError } from './orderEngine';

const VALID_ID_RE = /^[a-zA-Z0-9_-]{3,128}$/;
const MIN_AGG_GROUP_SIZE = 3;

const POST_CATEGORIES = new Set([
  'coconut_farming',
  'crop_diversification',
  'multi_cropping',
  'pest_disease',
  'farm_business',
  'marketplace',
  'agricultural_education',
  'general_discussion',
]);

const POST_KINDS = new Set([
  'discussion',
  'tip',
  'story',
  'event',
  'announcement',
  'group_harvest',
]);

const PROGRAM_CATEGORIES = new Set([
  'coconut_farming',
  'crop_diversification',
  'multi_cropping',
  'sustainable_agriculture',
  'agricultural_entrepreneurship',
  'farm_technology',
  'financial_literacy',
  'agricultural_marketing',
]);

const EVENT_TYPES = new Set([
  'farmers_fair',
  'coconut_festival',
  'agricultural_exhibit',
  'training_event',
  'cooperative_meeting',
  'farm_demonstration',
  'competition',
]);

const GROUP_TYPES = new Set([
  'municipality',
  'crop',
  'coconut',
  'multi_cropping',
  'cooperative',
]);

const ORG_TYPES = new Set(['cooperative', 'association', 'ngo', 'farmer_group']);
const GOV_OFFICE_TYPES = new Set(['mao', 'pao', 'other_office']);
const ASSISTANCE_STATUSES = new Set([
  'draft',
  'submitted',
  'under_review',
  'info_required',
  'approved',
  'rejected',
  'completed',
]);
const ANNOUNCEMENT_CATEGORIES = new Set([
  'advisory',
  'training',
  'program_update',
  'event',
  'official_notice',
]);

function makeId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
}

function cleanStr(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, maxLen);
}

function cleanImage(val: unknown): string {
  if (typeof val !== 'string' || !val) return '';
  if (val.length > 350_000) {
    throw new HttpError(400, 'Image must be compressed under 350 KB.');
  }
  if (!/^data:image\/(jpeg|webp|png);base64,/.test(val)) {
    throw new HttpError(400, 'Only JPEG, PNG, or WebP images are accepted.');
  }
  return val;
}

function cleanSafeUrl(val: unknown): string {
  const s = cleanStr(val, 300);
  if (!s) return '';
  if (s.startsWith('/') && !s.startsWith('//')) return s;
  try {
    const parsed = new URL(s);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return parsed.toString();
  } catch {
    // invalid url
  }
  throw new HttpError(400, 'Links must start with https://, http://, or /.');
}

async function ensureReady() {
  const probe = await checkServerFirestoreReady();
  if (!probe.ready) {
    throw new HttpError(
      503,
      probe.reason || 'Community backend is currently unavailable.',
      'SERVER_FIRESTORE_UNAVAILABLE'
    );
  }
}

async function writeAudit(
  tx: FirebaseFirestore.Transaction | null,
  entry: {
    action: string;
    targetType: string;
    targetId: string;
    actorUid: string;
    note: string;
    metadata?: Record<string, unknown>;
  }
) {
  const ref = adminDb.collection('organizationAuditLogs').doc(makeId('oaud'));
  const doc = {
    id: ref.id,
    action: entry.action,
    targetType: entry.targetType,
    targetId: entry.targetId,
    actorUid: entry.actorUid,
    note: entry.note.slice(0, 400),
    metadata: entry.metadata ?? {},
    createdAt: FieldValue.serverTimestamp(),
  };
  if (tx) tx.set(ref, doc);
  else await ref.set(doc);
}

async function notify(
  tx: FirebaseFirestore.Transaction | null,
  id: string,
  recipientId: string,
  title: string,
  message: string,
  kind: 'community' | 'verification' | 'system' = 'community'
) {
  if (!recipientId || !VALID_ID_RE.test(recipientId)) return;
  const ref = adminDb.collection('notifications').doc(id.slice(0, 120));
  const payload = {
    recipientId,
    title: title.slice(0, 120),
    message: message.slice(0, 400),
    kind,
    read: false,
    createdAt: FieldValue.serverTimestamp(),
  };
  if (tx) tx.set(ref, payload, { merge: true });
  else await ref.set(payload, { merge: true });
}

function maskBucket(count: number): number | string {
  if (count === 0) return 0;
  return count < MIN_AGG_GROUP_SIZE ? '< 3' : count;
}

// ---------- AUTHORIZATION HELPERS ----------

async function getApprovedGovOffice(uid: string) {
  const snap = await adminDb
    .collection('governmentOfficeProfiles')
    .where('ownerId', '==', uid)
    .where('verificationStatus', '==', 'approved')
    .limit(5)
    .get();
  return snap.empty ? null : { id: snap.docs[0].id, ...snap.docs[0].data() } as Record<string, unknown>;
}

async function getVerifiedOrgByOwner(uid: string, orgId?: string) {
  if (orgId) {
    if (!VALID_ID_RE.test(orgId)) return null;
    const snap = await adminDb.collection('organizationProfiles').doc(orgId).get();
    if (!snap.exists) return null;
    const data = snap.data()!;
    if (data.ownerId !== uid) return null;
    return { id: snap.id, ...data } as Record<string, unknown>;
  }
  const snap = await adminDb
    .collection('organizationProfiles')
    .where('ownerId', '==', uid)
    .limit(5)
    .get();
  return snap.empty ? null : { id: snap.docs[0].id, ...snap.docs[0].data() } as Record<string, unknown>;
}

// ---------- 9.1 FARMER COMMUNITY (reuses existing communityPosts!) ----------

export async function listCommunityFeed(query: {
  category?: string;
  municipality?: string;
  province?: string;
  search?: string;
  limitNum?: number;
}) {
  await ensureReady();
  const lim = Math.max(1, Math.min(60, Number(query.limitNum || 30)));
  const snap = await adminDb.collection('communityPosts').limit(120).get();
  const cat = cleanStr(query.category, 40);
  const muni = cleanStr(query.municipality, 60);
  const prov = cleanStr(query.province, 60);
  const search = cleanStr(query.search, 80).toLowerCase();

  let posts = snap.docs
    .map((d) => ({
      id: d.id,
      ...d.data(),
      _ms: d.data().createdAt?.toMillis?.() ?? 0,
    }))
    .filter((p) => (p as Record<string, unknown>).moderationStatus !== 'removed');

  if (cat && cat !== 'all') {
    posts = posts.filter((p) => (p as Record<string, unknown>).category === cat);
  }
  if (muni && muni !== 'all') {
    posts = posts.filter((p) => String((p as Record<string, unknown>).municipality || '') === muni);
  }
  if (prov && prov !== 'all') {
    posts = posts.filter((p) => String((p as Record<string, unknown>).province || 'Marinduque') === prov);
  }
  if (search) {
    posts = posts.filter((p) => {
      const rec = p as Record<string, unknown>;
      return `${rec.title || ''} ${rec.body || ''} ${rec.authorName || ''}`.toLowerCase().includes(search);
    });
  }

  posts.sort((a, b) => b._ms - a._ms);
  return {
    posts: posts.slice(0, lim).map(({ _ms: _m, ...rest }) => rest),
    totalMatched: posts.length,
  };
}

export async function createCommunityPost(caller: VerifiedCaller, body: Record<string, unknown>) {
  await ensureReady();
  const title = cleanStr(body.title, 160);
  const content = cleanStr(body.body, 2500);
  const category = cleanStr(body.category, 40) || 'general_discussion';
  const kind = cleanStr(body.kind, 32) || 'discussion';
  const municipality = cleanStr(body.municipality, 80) || 'Boac';
  const province = cleanStr(body.province, 80) || 'Marinduque';
  const imageDataUrl = cleanImage(body.imageDataUrl);
  const isQuestion = Boolean(body.isQuestion);

  if (title.length < 3 || content.length < 5) {
    throw new HttpError(400, 'Please enter a title (min 3 chars) and message (min 5 chars).');
  }
  if (!POST_CATEGORIES.has(category)) throw new HttpError(400, 'Invalid post category.');
  if (!POST_KINDS.has(kind)) throw new HttpError(400, 'Invalid post kind.');

  const id = makeId('post');
  const now = FieldValue.serverTimestamp();
  const payload = {
    id,
    authorId: caller.uid,
    authorName: (caller.name || caller.email || 'Farmer').slice(0, 120),
    authorRole: caller.isAdmin ? 'admin' : 'farmer',
    kind,
    category,
    isQuestion,
    title,
    body: content,
    municipality,
    province,
    imageDataUrl,
    reactionCount: 0,
    reactedBy: [] as string[],
    commentCount: 0,
    flagged: false,
    moderationStatus: 'active',
    createdAt: now,
    updatedAt: now,
  };
  await adminDb.collection('communityPosts').doc(id).set(payload);
  return { ok: true, id, post: { ...payload, createdAt: new Date().toISOString() } };
}

export async function updateOrDeleteCommunityPost(
  caller: VerifiedCaller,
  postId: string,
  action: 'edit' | 'delete' | 'react',
  body: Record<string, unknown>
) {
  await ensureReady();
  if (!VALID_ID_RE.test(postId)) throw new HttpError(400, 'Invalid post ID.');
  const ref = adminDb.collection('communityPosts').doc(postId);

  return await adminDb.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new HttpError(404, 'Post not found.');
    const post = snap.data()!;
    const isOwner = post.authorId === caller.uid;

    if (action === 'react') {
      const prev: string[] = Array.isArray(post.reactedBy) ? post.reactedBy.map(String) : [];
      const hasReacted = prev.includes(caller.uid);
      const next = hasReacted ? prev.filter((u) => u !== caller.uid) : [...prev, caller.uid];
      tx.update(ref, { reactedBy: next, reactionCount: next.length, updatedAt: FieldValue.serverTimestamp() });
      return { ok: true, reacted: !hasReacted, reactionCount: next.length };
    }

    if (!isOwner && !caller.isAdmin) {
      throw new HttpError(403, 'Only the post author or an administrator can modify this post.');
    }

    if (action === 'delete') {
      tx.delete(ref);
      await writeAudit(tx, {
        action: 'community_post_deleted',
        targetType: 'communityPosts',
        targetId: postId,
        actorUid: caller.uid,
        note: `Deleted community post "${String(post.title || '').slice(0, 80)}".`,
      });
      return { ok: true, deletedId: postId };
    }

    const title = cleanStr(body.title, 160) || String(post.title || '');
    const content = cleanStr(body.body, 2500) || String(post.body || '');
    const category = cleanStr(body.category, 40) || String(post.category || 'general_discussion');
    if (title.length < 3 || content.length < 5) {
      throw new HttpError(400, 'Valid title and message are required.');
    }
    if (!POST_CATEGORIES.has(category)) throw new HttpError(400, 'Invalid post category.');
    tx.update(ref, {
      title,
      body: content,
      category,
      updatedAt: FieldValue.serverTimestamp(),
    });
    return { ok: true, id: postId };
  });
}

export async function listPostComments(postId: string) {
  await ensureReady();
  if (!VALID_ID_RE.test(postId)) throw new HttpError(400, 'Invalid post ID.');
  const snap = await adminDb
    .collection('communityComments')
    .where('postId', '==', postId)
    .limit(100)
    .get();
  const comments = snap.docs
    .map((d) => ({ id: d.id, ...d.data(), _ms: d.data().createdAt?.toMillis?.() ?? 0 }))
    .filter((c) => (c as Record<string, unknown>).status !== 'removed')
    .sort((a, b) => a._ms - b._ms)
    .map(({ _ms: _m, ...rest }) => rest);
  return { comments };
}

export async function addPostComment(
  caller: VerifiedCaller,
  postId: string,
  body: Record<string, unknown>
) {
  await ensureReady();
  if (!VALID_ID_RE.test(postId)) throw new HttpError(400, 'Invalid post ID.');
  const text = cleanStr(body.body, 1500);
  const parentCommentId = cleanStr(body.parentCommentId, 128);
  if (text.length < 2) throw new HttpError(400, 'Comment cannot be empty.');

  return await adminDb.runTransaction(async (tx) => {
    const postRef = adminDb.collection('communityPosts').doc(postId);
    const postSnap = await tx.get(postRef);
    if (!postSnap.exists) throw new HttpError(404, 'Post not found.');
    const post = postSnap.data()!;

    const cid = makeId('cmt');
    const now = FieldValue.serverTimestamp();
    tx.set(adminDb.collection('communityComments').doc(cid), {
      id: cid,
      postId,
      parentCommentId: parentCommentId && VALID_ID_RE.test(parentCommentId) ? parentCommentId : '',
      authorId: caller.uid,
      authorName: (caller.name || caller.email || 'Member').slice(0, 120),
      authorRole: caller.isAdmin ? 'admin' : 'farmer',
      body: text,
      status: 'active',
      createdAt: now,
      updatedAt: now,
    });
    tx.update(postRef, { commentCount: FieldValue.increment(1), updatedAt: now });

    if (String(post.authorId) !== caller.uid) {
      await notify(
        tx,
        `ntf_p9_cmt_${cid}`,
        String(post.authorId),
        'New reply on your community post',
        `${caller.name || 'A farmer'} replied to "${String(post.title || '').slice(0, 60)}".`,
        'community'
      );
    }
    return { ok: true, id: cid, postId };
  });
}

export async function deletePostComment(caller: VerifiedCaller, commentId: string) {
  await ensureReady();
  if (!VALID_ID_RE.test(commentId)) throw new HttpError(400, 'Invalid comment ID.');
  return await adminDb.runTransaction(async (tx) => {
    const ref = adminDb.collection('communityComments').doc(commentId);
    const snap = await tx.get(ref);
    if (!snap.exists) throw new HttpError(404, 'Comment not found.');
    const c = snap.data()!;
    if (c.authorId !== caller.uid && !caller.isAdmin) {
      throw new HttpError(403, 'Only the comment author or an administrator can delete this comment.');
    }
    tx.delete(ref);
    return { ok: true, deletedId: commentId };
  });
}

export async function submitCommunityReport(caller: VerifiedCaller, body: Record<string, unknown>) {
  await ensureReady();
  const targetType = body.targetType === 'comment' ? 'comment' : 'post';
  const targetId = cleanStr(body.targetId, 128);
  const postId = cleanStr(body.postId, 128) || targetId;
  const reason = cleanStr(body.reason, 400);
  if (!VALID_ID_RE.test(targetId) || reason.length < 4) {
    throw new HttpError(400, 'Valid target ID and report reason (min 4 chars) are required.');
  }
  const id = `rpt_${targetType}_${targetId}_${caller.uid}`.slice(0, 120);
  await adminDb.collection('communityReports').doc(id).set({
    id,
    targetType,
    targetId,
    postId,
    reporterId: caller.uid,
    reason,
    status: 'open',
    createdAt: FieldValue.serverTimestamp(),
  });
  if (targetType === 'post') {
    await adminDb.collection('communityPosts').doc(targetId).set(
      { flagged: true, flagReason: reason, updatedAt: FieldValue.serverTimestamp() },
      { merge: true }
    );
  }
  return { ok: true, id, status: 'open' };
}

export async function moderateCommunityReport(
  caller: VerifiedCaller,
  reportId: string,
  body: Record<string, unknown>
) {
  await ensureReady();
  if (!caller.isAdmin) throw new HttpError(403, 'Moderator or administrator access required.');
  if (!VALID_ID_RE.test(reportId)) throw new HttpError(400, 'Invalid report ID.');
  const decision = cleanStr(body.decision, 30);
  const resolutionNote = cleanStr(body.resolutionNote, 300);
  if (!['dismiss', 'remove_content'].includes(decision)) {
    throw new HttpError(400, 'Decision must be dismiss or remove_content.');
  }
  return await adminDb.runTransaction(async (tx) => {
    const rRef = adminDb.collection('communityReports').doc(reportId);
    const rSnap = await tx.get(rRef);
    if (!rSnap.exists) throw new HttpError(404, 'Report not found.');
    const r = rSnap.data()!;
    const now = FieldValue.serverTimestamp();
    if (decision === 'remove_content') {
      const col = r.targetType === 'comment' ? 'communityComments' : 'communityPosts';
      tx.set(adminDb.collection(col).doc(String(r.targetId)), {
        ...(r.targetType === 'comment' ? { status: 'removed' } : { moderationStatus: 'removed' }),
        updatedAt: now,
      }, { merge: true });
    } else if (r.targetType === 'post') {
      tx.set(adminDb.collection('communityPosts').doc(String(r.targetId)), {
        flagged: false,
        updatedAt: now,
      }, { merge: true });
    }
    tx.update(rRef, {
      status: decision === 'remove_content' ? 'action_taken' : 'dismissed',
      reviewedBy: caller.uid,
      resolutionNote,
      updatedAt: now,
    });
    await writeAudit(tx, {
      action: `moderation_${decision}`,
      targetType: 'communityReports',
      targetId: reportId,
      actorUid: caller.uid,
      note: resolutionNote || `Moderated ${r.targetType} ${r.targetId}.`,
    });
    return { ok: true, id: reportId, decision };
  });
}

// ---------- 9.2 & 9.3 COOPERATIVES & AGRICULTURAL ORGANIZATIONS ----------

export async function listOrganizations(query: { orgType?: string; municipality?: string; province?: string }) {
  await ensureReady();
  const [coopSnap, orgSnap] = await Promise.all([
    adminDb.collection('cooperatives').limit(80).get(),
    adminDb.collection('organizationProfiles').limit(80).get(),
  ]);
  const map = new Map<string, Record<string, unknown>>();
  for (const d of coopSnap.docs) {
    map.set(d.id, { id: d.id, source: 'cooperatives', province: 'Marinduque', ...d.data() });
  }
  for (const d of orgSnap.docs) {
    map.set(d.id, { id: d.id, source: 'organizationProfiles', ...d.data() });
  }
  let list = Array.from(map.values());
  const ot = cleanStr(query.orgType, 40);
  const muni = cleanStr(query.municipality, 60);
  const prov = cleanStr(query.province, 60);
  if (ot && ot !== 'all') list = list.filter((o) => String(o.orgType) === ot);
  if (muni && muni !== 'all') list = list.filter((o) => String(o.municipality) === muni);
  if (prov && prov !== 'all') list = list.filter((o) => String(o.province || 'Marinduque') === prov);
  return { organizations: list };
}

export async function getOrganizationDetail(caller: VerifiedCaller | null, orgId: string) {
  await ensureReady();
  if (!VALID_ID_RE.test(orgId)) throw new HttpError(400, 'Invalid organization ID.');
  const [orgSnap, coopSnap] = await Promise.all([
    adminDb.collection('organizationProfiles').doc(orgId).get(),
    adminDb.collection('cooperatives').doc(orgId).get(),
  ]);
  if (!orgSnap.exists && !coopSnap.exists) throw new HttpError(404, 'Organization not found.');
  const org = (orgSnap.exists ? { id: orgSnap.id, ...orgSnap.data() } : { id: coopSnap.id, ...coopSnap.data() }) as Record<string, unknown>;
  const isOwner = Boolean(caller && org.ownerId === caller.uid);
  const canManage = Boolean(caller && (isOwner || caller.isAdmin));

  let members: Record<string, unknown>[] = [];
  let myMembership: Record<string, unknown> | null = null;
  if (caller) {
    const mSnap = await adminDb
      .collection('cooperativeMemberships')
      .where('coopId', '==', orgId)
      .limit(100)
      .get();
    const allM = mSnap.docs.map((d) => ({ id: d.id, ...d.data() } as Record<string, unknown>));
    myMembership = allM.find((m) => m.userId === caller.uid) ?? null;
    if (canManage) {
      members = allM;
    } else if (myMembership?.status === 'approved') {
      // Directory privacy: only show approved members who opted into directory, without private contact fields
      members = allM
        .filter((m) => m.status === 'approved' && m.showInDirectory !== false)
        .map((m) => ({ id: m.id, memberName: m.memberName, role: m.role, status: m.status }));
    }
  }

  return { organization: org, canManage, myMembership, members };
}

export async function registerOrganization(caller: VerifiedCaller, body: Record<string, unknown>) {
  await ensureReady();
  const name = cleanStr(body.name, 140);
  const orgType = cleanStr(body.orgType, 32) || 'cooperative';
  const municipality = cleanStr(body.municipality, 80) || 'Boac';
  const province = cleanStr(body.province, 80) || 'Marinduque';
  const description = cleanStr(body.description, 1500);
  const contactEmail = cleanStr(body.contactEmail, 120);
  const contactPhone = cleanStr(body.contactPhone, 40);
  const logoDataUrl = cleanImage(body.logoDataUrl);
  const coverDataUrl = cleanImage(body.coverDataUrl);
  const focusCrops = Array.isArray(body.focusCrops)
    ? body.focusCrops.map((s) => cleanStr(s, 40)).filter(Boolean).slice(0, 12)
    : [];

  if (name.length < 3) throw new HttpError(400, 'Organization name (min 3 chars) is required.');
  if (!ORG_TYPES.has(orgType)) throw new HttpError(400, 'Invalid organization type.');

  const id = makeId('org');
  const now = FieldValue.serverTimestamp();
  const orgDoc = {
    id,
    ownerId: caller.uid,
    name,
    orgType,
    municipality,
    province,
    description,
    contactEmail,
    contactPhone,
    logoDataUrl,
    coverDataUrl,
    focusCrops,
    verificationStatus: 'unverified', // Never automatically government-accredited!
    memberCount: 1,
    createdAt: now,
    updatedAt: now,
  };

  await adminDb.runTransaction(async (tx) => {
    tx.set(adminDb.collection('organizationProfiles').doc(id), orgDoc);
    // Keep cooperatives collection synced for cooperative types (reuses Phase 1-8 collection)
    if (orgType === 'cooperative' || orgType === 'association' || orgType === 'ngo') {
      tx.set(adminDb.collection('cooperatives').doc(id), {
        ownerId: caller.uid,
        name,
        orgType,
        municipality,
        description,
        focusCrops,
        verificationStatus: 'unverified',
        memberCount: 1,
        createdAt: now,
        updatedAt: now,
      });
    }
    const ownerMemId = `mem_${id}_${caller.uid}`;
    tx.set(adminDb.collection('cooperativeMemberships').doc(ownerMemId), {
      id: ownerMemId,
      coopId: id,
      coopName: name,
      coopOwnerId: caller.uid,
      userId: caller.uid,
      memberName: (caller.name || caller.email || 'Owner').slice(0, 120),
      role: 'owner',
      status: 'approved',
      showInDirectory: true,
      createdAt: now,
      updatedAt: now,
    });
    await writeAudit(tx, {
      action: 'organization_registered',
      targetType: 'organizationProfiles',
      targetId: id,
      actorUid: caller.uid,
      note: `Registered ${orgType} "${name}" in ${municipality}, ${province}.`,
    });
  });

  return { ok: true, id, organization: { ...orgDoc, createdAt: new Date().toISOString() } };
}

export async function applyOrgVerification(caller: VerifiedCaller, orgId: string, body: Record<string, unknown>) {
  await ensureReady();
  if (!VALID_ID_RE.test(orgId)) throw new HttpError(400, 'Invalid organization ID.');
  const evidenceNote = cleanStr(body.evidenceNote, 800);
  const registrationRef = cleanStr(body.registrationRef, 120);
  if (evidenceNote.length < 10) throw new HttpError(400, 'Please provide verification details (registration reference and document summary).');

  return await adminDb.runTransaction(async (tx) => {
    const oRef = adminDb.collection('organizationProfiles').doc(orgId);
    const oSnap = await tx.get(oRef);
    if (!oSnap.exists) throw new HttpError(404, 'Organization not found.');
    const o = oSnap.data()!;
    if (o.ownerId !== caller.uid && !caller.isAdmin) {
      throw new HttpError(403, 'Only the organization owner can submit a verification application.');
    }
    const appId = `oapp_${orgId}`;
    const now = FieldValue.serverTimestamp();
    tx.set(adminDb.collection('organizationApplications').doc(appId), {
      id: appId,
      orgId,
      orgName: String(o.name || ''),
      applicantId: caller.uid,
      registrationRef,
      evidenceNote,
      status: 'pending_review',
      createdAt: now,
      updatedAt: now,
    });
    tx.update(oRef, { verificationStatus: 'pending_review', updatedAt: now });
    return { ok: true, id: appId, status: 'pending_review' };
  });
}

export async function reviewOrgVerification(caller: VerifiedCaller, orgId: string, body: Record<string, unknown>) {
  await ensureReady();
  if (!caller.isAdmin) throw new HttpError(403, 'Administrator access required to verify organizations.');
  if (!VALID_ID_RE.test(orgId)) throw new HttpError(400, 'Invalid organization ID.');
  const decision = body.decision === 'verified' ? 'verified' : 'rejected';
  const note = cleanStr(body.note, 300);

  return await adminDb.runTransaction(async (tx) => {
    const oRef = adminDb.collection('organizationProfiles').doc(orgId);
    const oSnap = await tx.get(oRef);
    if (!oSnap.exists) throw new HttpError(404, 'Organization not found.');
    const coopRef = adminDb.collection('cooperatives').doc(orgId);
    const coopSnap = await tx.get(coopRef);
    const o = oSnap.data()!;
    const now = FieldValue.serverTimestamp();

    tx.update(oRef, { verificationStatus: decision, verifiedBy: caller.uid, updatedAt: now });
    if (coopSnap.exists) {
      tx.update(coopRef, { verificationStatus: decision, updatedAt: now });
    }
    tx.set(adminDb.collection('organizationApplications').doc(`oapp_${orgId}`), {
      status: decision,
      reviewedBy: caller.uid,
      reviewNote: note,
      updatedAt: now,
    }, { merge: true });

    await notify(
      tx,
      `ntf_p9_orgv_${orgId}_${decision}`,
      String(o.ownerId),
      `Organization verification: ${decision === 'verified' ? 'Verified' : 'Rejected'}`,
      note || `Your organization "${o.name}" verification status was updated to ${decision}.`,
      'verification'
    );
    await writeAudit(tx, {
      action: `org_verification_${decision}`,
      targetType: 'organizationProfiles',
      targetId: orgId,
      actorUid: caller.uid,
      note: note || `Organization marked ${decision}.`,
    });
    return { ok: true, id: orgId, verificationStatus: decision };
  });
}

export async function applyCoopMembership(caller: VerifiedCaller, coopId: string, body: Record<string, unknown>) {
  await ensureReady();
  if (!VALID_ID_RE.test(coopId)) throw new HttpError(400, 'Invalid cooperative ID.');
  const note = cleanStr(body.note, 400);
  const showInDirectory = body.showInDirectory !== false;

  return await adminDb.runTransaction(async (tx) => {
    const [oSnap, cSnap] = await Promise.all([
      tx.get(adminDb.collection('organizationProfiles').doc(coopId)),
      tx.get(adminDb.collection('cooperatives').doc(coopId)),
    ]);
    if (!oSnap.exists && !cSnap.exists) throw new HttpError(404, 'Cooperative not found.');
    const org = (oSnap.exists ? oSnap.data() : cSnap.data())!;
    const memId = `mem_${coopId}_${caller.uid}`;
    const mRef = adminDb.collection('cooperativeMemberships').doc(memId);
    const mSnap = await tx.get(mRef);
    if (mSnap.exists && ['pending', 'approved'].includes(String(mSnap.data()?.status))) {
      return { ok: true, id: memId, status: String(mSnap.data()?.status), deduplicated: true };
    }
    const now = FieldValue.serverTimestamp();
    tx.set(mRef, {
      id: memId,
      coopId,
      coopName: String(org.name || ''),
      coopOwnerId: String(org.ownerId || ''),
      userId: caller.uid,
      memberName: (caller.name || caller.email || 'Farmer').slice(0, 120),
      role: 'member',
      status: 'pending',
      note,
      showInDirectory,
      createdAt: now,
      updatedAt: now,
    });
    await notify(
      tx,
      `ntf_p9_mapp_${memId}`,
      String(org.ownerId),
      `New membership request for ${org.name}`,
      `${caller.name || 'A farmer'} requested to join your cooperative.`,
      'community'
    );
    return { ok: true, id: memId, status: 'pending' };
  });
}

export async function reviewCoopMembership(
  caller: VerifiedCaller,
  coopId: string,
  memberUserId: string,
  body: Record<string, unknown>
) {
  await ensureReady();
  if (!VALID_ID_RE.test(coopId) || !VALID_ID_RE.test(memberUserId)) {
    throw new HttpError(400, 'Invalid cooperative or member ID.');
  }
  const decision = cleanStr(body.decision, 20);
  const role = ['admin', 'officer', 'member'].includes(String(body.role)) ? String(body.role) : 'member';
  if (!['approved', 'rejected', 'removed'].includes(decision)) {
    throw new HttpError(400, 'Decision must be approved, rejected, or removed.');
  }

  return await adminDb.runTransaction(async (tx) => {
    const oRef = adminDb.collection('organizationProfiles').doc(coopId);
    const cRef = adminDb.collection('cooperatives').doc(coopId);
    const memId = `mem_${coopId}_${memberUserId}`;
    const mRef = adminDb.collection('cooperativeMemberships').doc(memId);
    const [oSnap, cSnap, mSnap] = await Promise.all([tx.get(oRef), tx.get(cRef), tx.get(mRef)]);
    if (!oSnap.exists && !cSnap.exists) throw new HttpError(404, 'Cooperative not found.');
    const org = (oSnap.exists ? oSnap.data() : cSnap.data())!;
    if (org.ownerId !== caller.uid && !caller.isAdmin) {
      throw new HttpError(403, 'Only the cooperative owner or an admin can review membership requests.');
    }
    if (!mSnap.exists) throw new HttpError(404, 'Membership application not found.');
    const prevStatus = String(mSnap.data()?.status || '');
    const now = FieldValue.serverTimestamp();
    tx.update(mRef, { status: decision, role, reviewedBy: caller.uid, updatedAt: now });
    if (decision === 'approved' && prevStatus !== 'approved') {
      if (oSnap.exists) tx.update(oRef, { memberCount: FieldValue.increment(1), updatedAt: now });
      if (cSnap.exists) tx.update(cRef, { memberCount: FieldValue.increment(1), updatedAt: now });
    }
    await notify(
      tx,
      `ntf_p9_mdec_${memId}_${decision}`,
      memberUserId,
      `Membership update: ${org.name}`,
      `Your membership status is now "${decision}".`,
      'community'
    );
    await writeAudit(tx, {
      action: `coop_member_${decision}`,
      targetType: 'cooperativeMemberships',
      targetId: memId,
      actorUid: caller.uid,
      note: `Member ${memberUserId} marked ${decision} in ${coopId}.`,
    });
    return { ok: true, id: memId, status: decision, role };
  });
}

// ---------- 9.4 GOVERNMENT INFORMATION PORTAL ----------

export async function applyGovernmentOffice(caller: VerifiedCaller, body: Record<string, unknown>) {
  await ensureReady();
  const officeName = cleanStr(body.officeName, 140);
  const officeType = cleanStr(body.officeType, 32) || 'mao';
  const municipality = cleanStr(body.municipality, 80) || 'Boac';
  const province = cleanStr(body.province, 80) || 'Marinduque';
  const description = cleanStr(body.description, 1000);
  const contactEmail = cleanStr(body.contactEmail, 120);
  const authorizationNote = cleanStr(body.authorizationNote, 800);

  if (officeName.length < 3 || authorizationNote.length < 10) {
    throw new HttpError(400, 'Office name and authorization documentation note are required.');
  }
  if (!GOV_OFFICE_TYPES.has(officeType)) throw new HttpError(400, 'Invalid office type.');

  const id = `gov_${caller.uid}`;
  const now = FieldValue.serverTimestamp();
  await adminDb.runTransaction(async (tx) => {
    tx.set(adminDb.collection('governmentOfficeApplications').doc(id), {
      id,
      ownerId: caller.uid,
      officeName,
      officeType,
      municipality,
      province,
      description,
      contactEmail,
      authorizationNote,
      status: 'pending_review',
      createdAt: now,
      updatedAt: now,
    });
    tx.set(adminDb.collection('governmentOfficeProfiles').doc(id), {
      id,
      ownerId: caller.uid,
      officeName,
      officeType,
      municipality,
      province,
      description,
      contactEmail,
      verificationStatus: 'pending_review',
      disclaimerNote:
        'Independent AgriGo government-facing information account. Does not imply official government partnership or system integration without documented authorization.',
      createdAt: now,
      updatedAt: now,
    });
    await writeAudit(tx, {
      action: 'government_office_applied',
      targetType: 'governmentOfficeProfiles',
      targetId: id,
      actorUid: caller.uid,
      note: `Applied gov office account "${officeName}" (${municipality}, ${province}).`,
    });
  });
  return { ok: true, id, verificationStatus: 'pending_review' };
}

export async function reviewGovernmentOffice(caller: VerifiedCaller, officeId: string, body: Record<string, unknown>) {
  await ensureReady();
  if (!caller.isAdmin) throw new HttpError(403, 'Administrator access required to verify government office accounts.');
  if (!VALID_ID_RE.test(officeId)) throw new HttpError(400, 'Invalid office ID.');
  const decision = ['approved', 'rejected', 'suspended'].includes(String(body.decision))
    ? String(body.decision)
    : 'rejected';
  const note = cleanStr(body.note, 300);

  return await adminDb.runTransaction(async (tx) => {
    const pRef = adminDb.collection('governmentOfficeProfiles').doc(officeId);
    const pSnap = await tx.get(pRef);
    if (!pSnap.exists) throw new HttpError(404, 'Government office profile not found.');
    const o = pSnap.data()!;
    const now = FieldValue.serverTimestamp();
    tx.update(pRef, { verificationStatus: decision, verifiedBy: caller.uid, updatedAt: now });
    tx.set(adminDb.collection('governmentOfficeApplications').doc(officeId), {
      status: decision,
      reviewedBy: caller.uid,
      reviewNote: note,
      updatedAt: now,
    }, { merge: true });
    await notify(
      tx,
      `ntf_p9_gov_${officeId}_${decision}`,
      String(o.ownerId),
      `Government portal account: ${decision}`,
      note || `Your office profile "${o.officeName}" status is now ${decision}.`,
      'verification'
    );
    await writeAudit(tx, {
      action: `gov_office_${decision}`,
      targetType: 'governmentOfficeProfiles',
      targetId: officeId,
      actorUid: caller.uid,
      note: note || `Office marked ${decision}.`,
    });
    return { ok: true, id: officeId, verificationStatus: decision };
  });
}

export async function getGovernmentPortalPublic() {
  await ensureReady();
  const [officesSnap, annSnap] = await Promise.all([
    adminDb.collection('governmentOfficeProfiles').where('verificationStatus', '==', 'approved').limit(40).get(),
    adminDb.collection('verifiedAnnouncements').where('status', '==', 'published').limit(50).get(),
  ]);
  return {
    disclaimer:
      'This is an AgriGo government-facing information and coordination portal. AgriGo does not claim official partnership, endorsement, or live integration with any government agency without documented authorization.',
    approvedOffices: officesSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
    announcements: annSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
  };
}

export async function getGovernmentDashboard(caller: VerifiedCaller) {
  await ensureReady();
  const office = await getApprovedGovOffice(caller.uid);
  if (!office && !caller.isAdmin) {
    throw new HttpError(403, 'Verified government office approval or administrator access is required.');
  }
  const analytics = await getAggregatedAnalytics(caller, office ? String(office.municipality || '') : undefined);
  const apps = caller.isAdmin
    ? (await adminDb.collection('governmentOfficeApplications').limit(50).get()).docs.map((d) => ({ id: d.id, ...d.data() }))
    : [];
  const orgApps = caller.isAdmin
    ? (await adminDb.collection('organizationApplications').limit(50).get()).docs.map((d) => ({ id: d.id, ...d.data() }))
    : [];
  const reports = caller.isAdmin
    ? (await adminDb.collection('communityReports').limit(50).get()).docs.map((d) => ({ id: d.id, ...d.data() }))
    : [];

  return {
    office,
    isAdmin: caller.isAdmin,
    disclaimer:
      'Aggregated participation data only. Private individual farmer records are never exposed here.',
    analytics,
    pendingGovApplications: apps,
    pendingOrgApplications: orgApps,
    communityReports: reports,
  };
}

// ---------- 9.5 PROGRAMS & TRAINING ----------

export async function listPrograms(query: { category?: string; municipality?: string }) {
  await ensureReady();
  const snap = await adminDb.collection('organizationPrograms').limit(80).get();
  let programs = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Record<string, unknown>));
  if (query.category && query.category !== 'all') programs = programs.filter((p) => p.category === query.category);
  if (query.municipality && query.municipality !== 'all') programs = programs.filter((p) => p.municipality === query.municipality);
  return { programs };
}

export async function createProgram(caller: VerifiedCaller, body: Record<string, unknown>) {
  await ensureReady();
  const orgId = cleanStr(body.orgId, 128);
  const org = orgId ? await getVerifiedOrgByOwner(caller.uid, orgId) : null;
  const gov = await getApprovedGovOffice(caller.uid);
  if (!org && !gov && !caller.isAdmin) {
    throw new HttpError(403, 'Only organization owners, approved government offices, or administrators can publish programs.');
  }

  const title = cleanStr(body.title, 160);
  const category = cleanStr(body.category, 40) || 'sustainable_agriculture';
  const description = cleanStr(body.description, 1500);
  const municipality = cleanStr(body.municipality, 80) || (gov ? String(gov.municipality) : 'Boac');
  const province = cleanStr(body.province, 80) || (gov ? String(gov.province) : 'Marinduque');
  const scheduleDate = cleanStr(body.scheduleDate, 40);
  const venue = cleanStr(body.venue, 160);
  const onlineLink = cleanSafeUrl(body.onlineLink);
  const capacity = Math.max(1, Math.min(5000, Math.round(Number(body.capacity || 50))));
  const orgVerified = Boolean(org?.verificationStatus === 'verified' || gov || caller.isAdmin);
  const certificatesEnabled = Boolean(body.certificatesEnabled) && orgVerified;

  if (title.length < 3 || !scheduleDate) throw new HttpError(400, 'Program title and schedule date are required.');
  if (!PROGRAM_CATEGORIES.has(category)) throw new HttpError(400, 'Invalid program category.');

  const id = makeId('prg');
  const now = FieldValue.serverTimestamp();
  await adminDb.collection('organizationPrograms').doc(id).set({
    id,
    orgId: org ? String(org.id) : gov ? String(gov.id) : 'agrigo_admin',
    orgName: org ? String(org.name) : gov ? String(gov.officeName) : 'AgriGo Platform',
    orgVerified,
    ownerId: caller.uid,
    title,
    category,
    description,
    municipality,
    province,
    scheduleDate,
    venue,
    onlineLink,
    capacity,
    registeredCount: 0,
    status: 'published',
    certificatesEnabled,
    createdAt: now,
    updatedAt: now,
  });
  return { ok: true, id, orgVerified, certificatesEnabled };
}

export async function registerForProgram(caller: VerifiedCaller, programId: string) {
  await ensureReady();
  if (!VALID_ID_RE.test(programId)) throw new HttpError(400, 'Invalid program ID.');
  return await adminDb.runTransaction(async (tx) => {
    const pRef = adminDb.collection('organizationPrograms').doc(programId);
    const regId = `preg_${programId}_${caller.uid}`;
    const rRef = adminDb.collection('programRegistrations').doc(regId);
    const [pSnap, rSnap] = await Promise.all([tx.get(pRef), tx.get(rRef)]);
    if (!pSnap.exists) throw new HttpError(404, 'Program not found.');
    if (rSnap.exists) return { ok: true, id: regId, deduplicated: true };
    const p = pSnap.data()!;
    if (p.status !== 'published') throw new HttpError(409, 'Program registration is closed.');
    if (Number(p.registeredCount || 0) >= Number(p.capacity || 0)) {
      throw new HttpError(409, 'Program capacity is full.');
    }
    const now = FieldValue.serverTimestamp();
    tx.set(rRef, {
      id: regId,
      programId,
      programOwnerId: String(p.ownerId),
      userId: caller.uid,
      participantName: (caller.name || caller.email || 'Participant').slice(0, 120),
      attendanceStatus: 'registered',
      completionStatus: 'in_progress',
      createdAt: now,
    });
    tx.update(pRef, { registeredCount: FieldValue.increment(1), updatedAt: now });
    await notify(
      tx,
      `ntf_p9_preg_${regId}`,
      caller.uid,
      `Registered: ${p.title}`,
      `Your seat is confirmed for ${p.scheduleDate} (${p.venue || 'Online'}).`,
      'community'
    );
    return { ok: true, id: regId, status: 'registered' };
  });
}

// ---------- 9.6 FARMER ASSISTANCE PROGRAMS & APPLICATIONS ----------

export async function listAssistancePrograms() {
  await ensureReady();
  const snap = await adminDb.collection('assistancePrograms').limit(60).get();
  return { programs: snap.docs.map((d) => ({ id: d.id, ...d.data() })) };
}

export async function createAssistanceProgram(caller: VerifiedCaller, body: Record<string, unknown>) {
  await ensureReady();
  const gov = await getApprovedGovOffice(caller.uid);
  const org = body.orgId ? await getVerifiedOrgByOwner(caller.uid, String(body.orgId)) : null;
  if (!gov && !org && !caller.isAdmin) {
    throw new HttpError(403, 'Only verified organizations, approved offices, or admins can publish assistance info.');
  }
  const title = cleanStr(body.title, 160);
  const description = cleanStr(body.description, 1500);
  const eligibility = cleanStr(body.eligibility, 1000);
  const municipality = cleanStr(body.municipality, 80) || (gov ? String(gov.municipality) : 'Boac');
  const province = cleanStr(body.province, 80) || 'Marinduque';
  const deadline = cleanStr(body.deadline, 40);
  if (title.length < 3 || eligibility.length < 5) throw new HttpError(400, 'Title and eligibility requirements are required.');
  const id = makeId('astp');
  await adminDb.collection('assistancePrograms').doc(id).set({
    id,
    orgId: gov ? String(gov.id) : org ? String(org.id) : 'agrigo_admin',
    orgName: gov ? String(gov.officeName) : org ? String(org.name) : 'AgriGo Admin',
    orgVerified: Boolean(gov || org?.verificationStatus === 'verified' || caller.isAdmin),
    ownerId: caller.uid,
    title,
    description,
    eligibility,
    municipality,
    province,
    deadline,
    status: 'published',
    disclaimer:
      'AgriGo does not promise grants, subsidies, loans, or approval. Evaluation is performed strictly by the named responsible organization.',
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });
  return { ok: true, id };
}

export async function submitAssistanceApplication(caller: VerifiedCaller, programId: string, body: Record<string, unknown>) {
  await ensureReady();
  if (!VALID_ID_RE.test(programId)) throw new HttpError(400, 'Invalid assistance program ID.');
  const summary = cleanStr(body.summary, 1500);
  const documentNote = cleanStr(body.documentNote, 400);
  const documentDataUrl = cleanImage(body.documentDataUrl);
  const municipality = cleanStr(body.municipality, 80) || 'Boac';
  const province = cleanStr(body.province, 80) || 'Marinduque';
  const status = body.isDraft ? 'draft' : 'submitted';

  if (summary.length < 10) throw new HttpError(400, 'Please describe your assistance request (min 10 chars).');

  return await adminDb.runTransaction(async (tx) => {
    const pRef = adminDb.collection('assistancePrograms').doc(programId);
    const pSnap = await tx.get(pRef);
    if (!pSnap.exists) throw new HttpError(404, 'Assistance program not found.');
    const p = pSnap.data()!;
    if (p.status !== 'published') throw new HttpError(409, 'This assistance program is closed.');
    const id = makeId('aapp');
    const refCode = `AST-${id.slice(-6).toUpperCase()}`;
    const now = FieldValue.serverTimestamp();
    const docData = {
      id,
      referenceCode: refCode,
      programId,
      programTitle: String(p.title || ''),
      orgId: String(p.orgId || ''),
      orgName: String(p.orgName || ''),
      programOwnerId: String(p.ownerId || ''),
      applicantId: caller.uid,
      applicantName: (caller.name || caller.email || 'Applicant').slice(0, 120),
      municipality,
      province,
      summary,
      documentNote,
      documentDataUrl,
      status,
      history: [{ status, actorUid: caller.uid, note: status === 'draft' ? 'Saved as draft.' : 'Application submitted.', at: new Date().toISOString() }],
      createdAt: now,
      updatedAt: now,
    };
    tx.set(adminDb.collection('assistanceApplications').doc(id), docData);
    await notify(
      tx,
      `ntf_p9_aapp_${id}_${status}`,
      caller.uid,
      `Assistance application ${status}: ${refCode}`,
      `Your application for "${p.title}" is marked ${status}. AgriGo does not guarantee approval.`,
      'community'
    );
    return { ok: true, id, referenceCode: refCode, status };
  });
}

export async function listMyAssistanceApplications(caller: VerifiedCaller) {
  await ensureReady();
  const snap = await adminDb
    .collection('assistanceApplications')
    .where('applicantId', '==', caller.uid)
    .limit(50)
    .get();
  return { applications: snap.docs.map((d) => ({ id: d.id, ...d.data() })) };
}

export async function reviewAssistanceApplication(caller: VerifiedCaller, appId: string, body: Record<string, unknown>) {
  await ensureReady();
  if (!VALID_ID_RE.test(appId)) throw new HttpError(400, 'Invalid application ID.');
  const nextStatus = cleanStr(body.status, 32);
  const note = cleanStr(body.note, 400);
  if (!ASSISTANCE_STATUSES.has(nextStatus)) throw new HttpError(400, 'Invalid application status.');

  return await adminDb.runTransaction(async (tx) => {
    const aRef = adminDb.collection('assistanceApplications').doc(appId);
    const aSnap = await tx.get(aRef);
    if (!aSnap.exists) throw new HttpError(404, 'Application not found.');
    const a = aSnap.data()!;
    const isProgramOwner = a.programOwnerId === caller.uid;
    if (!caller.isAdmin && !isProgramOwner) {
      throw new HttpError(403, 'Not authorized to review this assistance application.');
    }
    if ((nextStatus === 'approved' || nextStatus === 'completed') && !caller.isAdmin) {
      throw new HttpError(403, 'Only authorized administrators can finalize approval.');
    }
    const hist = Array.isArray(a.history) ? a.history : [];
    const nextHist = [...hist, { status: nextStatus, actorUid: caller.uid, note: note || `Status updated to ${nextStatus}.`, at: new Date().toISOString() }];
    tx.update(aRef, { status: nextStatus, history: nextHist, updatedAt: FieldValue.serverTimestamp() });
    await notify(
      tx,
      `ntf_p9_astd_${appId}_${nextStatus}`,
      String(a.applicantId),
      `Assistance update (${a.referenceCode}): ${nextStatus.replace(/_/g, ' ')}`,
      note || `Your application status is now ${nextStatus.replace(/_/g, ' ')}.`,
      'community'
    );
    await writeAudit(tx, {
      action: `assistance_${nextStatus}`,
      targetType: 'assistanceApplications',
      targetId: appId,
      actorUid: caller.uid,
      note: note || `Application updated to ${nextStatus}.`,
    });
    return { ok: true, id: appId, status: nextStatus };
  });
}

// ---------- 9.7 AGRICULTURAL EVENTS ----------

export async function listEvents(query: { municipality?: string }) {
  await ensureReady();
  const snap = await adminDb.collection('agriculturalEvents').limit(80).get();
  let events = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Record<string, unknown>));
  if (query.municipality && query.municipality !== 'all') {
    events = events.filter((e) => e.municipality === query.municipality);
  }
  return { events };
}

export async function createEvent(caller: VerifiedCaller, body: Record<string, unknown>) {
  await ensureReady();
  const title = cleanStr(body.title, 160);
  const eventType = cleanStr(body.eventType, 40) || 'training_event';
  const description = cleanStr(body.description, 1500);
  const municipality = cleanStr(body.municipality, 80) || 'Boac';
  const province = cleanStr(body.province, 80) || 'Marinduque';
  const eventDate = cleanStr(body.eventDate, 40);
  const venue = cleanStr(body.venue, 160);
  const capacity = Math.max(1, Math.min(10_000, Math.round(Number(body.capacity || 100))));
  if (title.length < 3 || !eventDate || !venue) throw new HttpError(400, 'Title, date, and venue are required.');
  if (!EVENT_TYPES.has(eventType)) throw new HttpError(400, 'Invalid event type.');
  const gov = await getApprovedGovOffice(caller.uid);
  const id = makeId('evt');
  await adminDb.collection('agriculturalEvents').doc(id).set({
    id,
    organizerId: caller.uid,
    organizerName: gov ? String(gov.officeName) : (caller.name || caller.email || 'Organizer').slice(0, 120),
    organizerVerified: Boolean(gov || caller.isAdmin),
    title,
    eventType,
    description,
    municipality,
    province,
    eventDate,
    venue,
    capacity,
    registeredCount: 0,
    status: 'published',
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });
  return { ok: true, id };
}

export async function registerForEvent(caller: VerifiedCaller, eventId: string) {
  await ensureReady();
  if (!VALID_ID_RE.test(eventId)) throw new HttpError(400, 'Invalid event ID.');
  return await adminDb.runTransaction(async (tx) => {
    const eRef = adminDb.collection('agriculturalEvents').doc(eventId);
    const regId = `ereg_${eventId}_${caller.uid}`;
    const rRef = adminDb.collection('eventRegistrations').doc(regId);
    const [eSnap, rSnap] = await Promise.all([tx.get(eRef), tx.get(rRef)]);
    if (!eSnap.exists) throw new HttpError(404, 'Event not found.');
    if (rSnap.exists) return { ok: true, id: regId, deduplicated: true };
    const ev = eSnap.data()!;
    if (ev.status !== 'published') throw new HttpError(409, 'Event registration is not open.');
    if (Number(ev.registeredCount || 0) >= Number(ev.capacity || 0)) {
      throw new HttpError(409, 'Event capacity is full.');
    }
    const now = FieldValue.serverTimestamp();
    tx.set(rRef, {
      id: regId,
      eventId,
      organizerId: String(ev.organizerId),
      userId: caller.uid,
      participantName: (caller.name || caller.email || 'Participant').slice(0, 120),
      createdAt: now,
    });
    tx.update(eRef, { registeredCount: FieldValue.increment(1), updatedAt: now });
    await notify(
      tx,
      `ntf_p9_ereg_${regId}`,
      caller.uid,
      `Event registration confirmed: ${ev.title}`,
      `Scheduled on ${ev.eventDate} at ${ev.venue}.`,
      'community'
    );
    return { ok: true, id: regId, status: 'registered' };
  });
}

// ---------- 9.8 FARMER GROUPS ----------

export async function listFarmerGroups(query: { municipality?: string; province?: string; groupType?: string }) {
  await ensureReady();
  const snap = await adminDb.collection('farmerGroups').limit(80).get();
  let groups = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Record<string, unknown>));
  if (query.municipality && query.municipality !== 'all') groups = groups.filter((g) => g.municipality === query.municipality);
  if (query.province && query.province !== 'all') groups = groups.filter((g) => g.province === query.province);
  if (query.groupType && query.groupType !== 'all') groups = groups.filter((g) => g.groupType === query.groupType);
  return { groups };
}

export async function createFarmerGroup(caller: VerifiedCaller, body: Record<string, unknown>) {
  await ensureReady();
  const name = cleanStr(body.name, 120);
  const groupType = cleanStr(body.groupType, 32) || 'municipality';
  const municipality = cleanStr(body.municipality, 80) || 'Boac';
  const province = cleanStr(body.province, 80) || 'Marinduque';
  const description = cleanStr(body.description, 1000);
  const focusCrop = cleanStr(body.focusCrop, 60);
  if (name.length < 3) throw new HttpError(400, 'Group name (min 3 chars) is required.');
  if (!GROUP_TYPES.has(groupType)) throw new HttpError(400, 'Invalid group type.');

  const id = makeId('grp');
  const now = FieldValue.serverTimestamp();
  await adminDb.runTransaction(async (tx) => {
    tx.set(adminDb.collection('farmerGroups').doc(id), {
      id,
      ownerId: caller.uid,
      name,
      groupType,
      municipality,
      province,
      description,
      focusCrop,
      memberCount: 1,
      moderatorIds: [caller.uid],
      createdAt: now,
      updatedAt: now,
    });
    const mId = `gmem_${id}_${caller.uid}`;
    tx.set(adminDb.collection('groupMemberships').doc(mId), {
      id: mId,
      groupId: id,
      groupOwnerId: caller.uid,
      userId: caller.uid,
      role: 'moderator',
      createdAt: now,
    });
  });
  return { ok: true, id };
}

export async function joinOrLeaveGroup(caller: VerifiedCaller, groupId: string, join: boolean) {
  await ensureReady();
  if (!VALID_ID_RE.test(groupId)) throw new HttpError(400, 'Invalid group ID.');
  return await adminDb.runTransaction(async (tx) => {
    const gRef = adminDb.collection('farmerGroups').doc(groupId);
    const mId = `gmem_${groupId}_${caller.uid}`;
    const mRef = adminDb.collection('groupMemberships').doc(mId);
    const [gSnap, mSnap] = await Promise.all([tx.get(gRef), tx.get(mRef)]);
    if (!gSnap.exists) throw new HttpError(404, 'Farmer group not found.');
    if (join) {
      if (mSnap.exists) return { ok: true, joined: true, deduplicated: true };
      tx.set(mRef, {
        id: mId,
        groupId,
        groupOwnerId: String(gSnap.data()?.ownerId || ''),
        userId: caller.uid,
        role: 'member',
        createdAt: FieldValue.serverTimestamp(),
      });
      tx.update(gRef, { memberCount: FieldValue.increment(1), updatedAt: FieldValue.serverTimestamp() });
      return { ok: true, joined: true };
    }
    if (!mSnap.exists) return { ok: true, joined: false };
    tx.delete(mRef);
    tx.update(gRef, { memberCount: FieldValue.increment(-1), updatedAt: FieldValue.serverTimestamp() });
    return { ok: true, joined: false };
  });
}

// ---------- 9.9 VERIFIED ANNOUNCEMENTS ----------

export async function listVerifiedAnnouncements(query: { municipality?: string }) {
  await ensureReady();
  const snap = await adminDb
    .collection('verifiedAnnouncements')
    .where('status', '==', 'published')
    .limit(60)
    .get();
  let items = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Record<string, unknown>));
  if (query.municipality && query.municipality !== 'all') {
    items = items.filter((a) => a.municipality === query.municipality || a.municipality === 'All Municipalities');
  }
  return { announcements: items };
}

export async function publishVerifiedAnnouncement(caller: VerifiedCaller, body: Record<string, unknown>) {
  await ensureReady();
  const gov = await getApprovedGovOffice(caller.uid);
  const org = body.orgId ? await getVerifiedOrgByOwner(caller.uid, String(body.orgId)) : null;
  const orgVerified = Boolean(org && org.verificationStatus === 'verified');

  if (!caller.isAdmin && !gov && !orgVerified) {
    throw new HttpError(
      403,
      'Only approved government offices, verified organizations, or administrators can publish verified announcements.'
    );
  }

  const title = cleanStr(body.title, 160);
  const content = cleanStr(body.body, 2500);
  const category = cleanStr(body.category, 32) || 'advisory';
  let municipality = cleanStr(body.municipality, 80) || (gov ? String(gov.municipality) : 'All Municipalities');
  const province = cleanStr(body.province, 80) || (gov ? String(gov.province) : 'Marinduque');
  const expiresAt = cleanStr(body.expiresAt, 40);

  if (title.length < 3 || content.length < 10) {
    throw new HttpError(400, 'Announcement title and body are required.');
  }
  if (!ANNOUNCEMENT_CATEGORIES.has(category)) throw new HttpError(400, 'Invalid announcement category.');

  // Municipality restriction enforcement for Municipal Agriculture Offices
  if (gov && !caller.isAdmin && gov.officeType === 'mao') {
    if (municipality !== String(gov.municipality)) {
      throw new HttpError(
        403,
        `Your municipal office is authorized only for ${String(gov.municipality)}. Cannot publish advisories for ${municipality}.`
      );
    }
    municipality = String(gov.municipality);
  }

  const id = makeId('ann');
  const sourceType = caller.isAdmin ? 'agrigo_admin' : gov ? 'government_office' : 'organization';
  const sourceName = caller.isAdmin
    ? 'AgriGo Platform Administration'
    : gov
    ? String(gov.officeName)
    : String(org?.name || 'Verified Organization');

  await adminDb.collection('verifiedAnnouncements').doc(id).set({
    id,
    authorId: caller.uid,
    sourceName,
    sourceType,
    sourceVerified: true,
    title,
    body: content,
    category,
    municipality,
    province,
    publishDate: new Date().toISOString(),
    expiresAt,
    status: 'published',
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });
  await writeAudit(null, {
    action: 'announcement_published',
    targetType: 'verifiedAnnouncements',
    targetId: id,
    actorUid: caller.uid,
    note: `Published ${sourceType} announcement "${title}" (${municipality}).`,
  });
  return { ok: true, id, sourceType, sourceVerified: true };
}

// ---------- 9.10 AGGREGATED ANALYTICS (PRIVACY-THRESHOLDED) ----------

export async function getAggregatedAnalytics(caller: VerifiedCaller, scopedMunicipality?: string) {
  await ensureReady();
  if (!caller.isAdmin) {
    const gov = await getApprovedGovOffice(caller.uid);
    const org = await getVerifiedOrgByOwner(caller.uid);
    if (!gov && !org) {
      throw new HttpError(403, 'Authorized organization, approved government office, or admin access required.');
    }
  }

  const [memSnap, grpSnap, progSnap, pregSnap, astAppSnap, evtSnap, eregSnap] = await Promise.all([
    adminDb.collection('cooperativeMemberships').where('status', '==', 'approved').limit(500).get(),
    adminDb.collection('farmerGroups').limit(200).get(),
    adminDb.collection('organizationPrograms').limit(200).get(),
    adminDb.collection('programRegistrations').limit(500).get(),
    adminDb.collection('assistanceApplications').limit(500).get(),
    adminDb.collection('agriculturalEvents').limit(200).get(),
    adminDb.collection('eventRegistrations').limit(500).get(),
  ]);

  const byMunicipalityRaw: Record<string, number> = {};
  for (const d of grpSnap.docs) {
    const m = String(d.data().municipality || 'Unspecified');
    if (scopedMunicipality && m !== scopedMunicipality) continue;
    byMunicipalityRaw[m] = (byMunicipalityRaw[m] || 0) + Number(d.data().memberCount || 0);
  }
  for (const d of astAppSnap.docs) {
    const m = String(d.data().municipality || 'Unspecified');
    if (scopedMunicipality && m !== scopedMunicipality) continue;
    byMunicipalityRaw[m] = (byMunicipalityRaw[m] || 0) + 1;
  }

  const participationByMunicipality: Record<string, number | string> = {};
  for (const [m, count] of Object.entries(byMunicipalityRaw)) {
    participationByMunicipality[m] = maskBucket(count);
  }

  return {
    privacyThreshold: MIN_AGG_GROUP_SIZE,
    note: 'Strictly aggregated metrics only. Municipality buckets below 3 participants are masked as "< 3" to prevent re-identification.',
    registeredCooperativeMembers: maskBucket(memSnap.size),
    activeFarmerGroups: grpSnap.size,
    publishedPrograms: progSnap.size,
    trainingRegistrations: maskBucket(pregSnap.size),
    assistanceApplications: maskBucket(astAppSnap.size),
    publishedEvents: evtSnap.size,
    eventAttendanceRegistrations: maskBucket(eregSnap.size),
    participationByMunicipality,
  };
}
