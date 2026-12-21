import { auth } from './firebase';

async function headers(requireAuth: boolean): Promise<Record<string, string>> {
  const h: Record<string, string> = { 'Content-Type': 'application/json' };
  if (requireAuth && auth.currentUser) {
    h.Authorization = `Bearer ${await auth.currentUser.getIdToken()}`;
  }
  return h;
}

async function req<T>(method: string, path: string, body?: unknown, requireAuth = true): Promise<T> {
  const res = await fetch(path, {
    method,
    headers: await headers(requireAuth),
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json: Record<string, unknown> = {};
  try { json = JSON.parse(text); } catch { /* empty */ }
  if (!res.ok) throw new Error(String(json.error || `Request failed (${res.status}).`));
  return json as T;
}

export const communityApi = {
  // Feed & Posts
  listFeed: (params?: { category?: string; municipality?: string; province?: string; search?: string }) => {
    const q = new URLSearchParams();
    if (params?.category) q.set('category', params.category);
    if (params?.municipality) q.set('municipality', params.municipality);
    if (params?.province) q.set('province', params.province);
    if (params?.search) q.set('search', params.search);
    return req<{ posts: Record<string, unknown>[]; totalMatched: number }>('GET', `/api/community/posts?${q.toString()}`, undefined, false);
  },
  createPost: (payload: Record<string, unknown>) => req('POST', '/api/community/posts', payload),
  editPost: (id: string, payload: Record<string, unknown>) => req('PUT', `/api/community/posts/${encodeURIComponent(id)}`, payload),
  deletePost: (id: string) => req('DELETE', `/api/community/posts/${encodeURIComponent(id)}`),
  reactPost: (id: string) => req<{ reacted: boolean; reactionCount: number }>('POST', `/api/community/posts/${encodeURIComponent(id)}/react`, {}),
  listComments: (postId: string) => req<{ comments: Record<string, unknown>[] }>('GET', `/api/community/posts/${encodeURIComponent(postId)}/comments`, undefined, false),
  addComment: (postId: string, body: string, parentCommentId?: string) =>
    req('POST', `/api/community/posts/${encodeURIComponent(postId)}/comments`, { body, parentCommentId }),
  deleteComment: (commentId: string) => req('DELETE', `/api/community/comments/${encodeURIComponent(commentId)}`),
  report: (payload: { targetType: 'post' | 'comment'; targetId: string; postId?: string; reason: string }) =>
    req('POST', '/api/community/reports', payload),
  moderateReport: (reportId: string, payload: { decision: string; resolutionNote?: string }) =>
    req('POST', `/api/community/admin/reports/${encodeURIComponent(reportId)}/moderate`, payload),

  // Organizations & Cooperatives
  listOrgs: (params?: { orgType?: string; municipality?: string; province?: string }) => {
    const q = new URLSearchParams();
    if (params?.orgType) q.set('orgType', params.orgType);
    if (params?.municipality) q.set('municipality', params.municipality);
    if (params?.province) q.set('province', params.province);
    return req<{ organizations: Record<string, unknown>[] }>('GET', `/api/organizations?${q.toString()}`, undefined, false);
  },
  getOrgDetail: (orgId: string) => req<{ organization: Record<string, unknown>; canManage: boolean; myMembership: Record<string, unknown> | null; members: Record<string, unknown>[] }>('GET', `/api/organizations/${encodeURIComponent(orgId)}`),
  registerOrg: (payload: Record<string, unknown>) => req<{ id: string }>('POST', '/api/organizations', payload),
  applyOrgVerification: (orgId: string, payload: { registrationRef?: string; evidenceNote: string }) =>
    req('POST', `/api/organizations/${encodeURIComponent(orgId)}/verify-apply`, payload),
  reviewOrgVerification: (orgId: string, payload: { decision: 'verified' | 'rejected'; note?: string }) =>
    req('POST', `/api/organizations/admin/${encodeURIComponent(orgId)}/verify`, payload),
  applyMembership: (orgId: string, payload: { note?: string; showInDirectory?: boolean }) =>
    req('POST', `/api/organizations/${encodeURIComponent(orgId)}/members/apply`, payload),
  reviewMembership: (orgId: string, memberUserId: string, payload: { decision: string; role?: string }) =>
    req('POST', `/api/organizations/${encodeURIComponent(orgId)}/members/${encodeURIComponent(memberUserId)}/review`, payload),

  // Programs & Assistance
  listPrograms: (category?: string, municipality?: string) => {
    const q = new URLSearchParams();
    if (category) q.set('category', category);
    if (municipality) q.set('municipality', municipality);
    return req<{ programs: Record<string, unknown>[] }>('GET', `/api/organizations/programs/list?${q.toString()}`, undefined, false);
  },
  createProgram: (payload: Record<string, unknown>) => req('POST', '/api/organizations/programs', payload),
  registerProgram: (programId: string) => req('POST', `/api/organizations/programs/${encodeURIComponent(programId)}/register`, {}),
  listAssistance: () => req<{ programs: Record<string, unknown>[] }>('GET', '/api/organizations/assistance/list', undefined, false),
  createAssistance: (payload: Record<string, unknown>) => req('POST', '/api/organizations/assistance', payload),
  submitAssistanceApp: (programId: string, payload: Record<string, unknown>) =>
    req<{ id: string; referenceCode: string }>('POST', `/api/organizations/assistance/${encodeURIComponent(programId)}/apply`, payload),
  listMyAssistanceApps: () => req<{ applications: Record<string, unknown>[] }>('GET', '/api/organizations/assistance/my-applications'),
  reviewAssistanceApp: (appId: string, payload: { status: string; note?: string }) =>
    req('POST', `/api/organizations/assistance/applications/${encodeURIComponent(appId)}/review`, payload),

  // Events & Groups & Announcements
  listEvents: (municipality?: string) =>
    req<{ events: Record<string, unknown>[] }>('GET', `/api/community/events${municipality ? `?municipality=${encodeURIComponent(municipality)}` : ''}`, undefined, false),
  createEvent: (payload: Record<string, unknown>) => req('POST', '/api/community/events', payload),
  registerEvent: (eventId: string) => req('POST', `/api/community/events/${encodeURIComponent(eventId)}/register`, {}),
  listGroups: (municipality?: string) =>
    req<{ groups: Record<string, unknown>[] }>('GET', `/api/community/groups${municipality ? `?municipality=${encodeURIComponent(municipality)}` : ''}`, undefined, false),
  createGroup: (payload: Record<string, unknown>) => req('POST', '/api/community/groups', payload),
  toggleGroup: (groupId: string, join: boolean) =>
    req('POST', `/api/community/groups/${encodeURIComponent(groupId)}/${join ? 'join' : 'leave'}`, {}),
  listAnnouncements: (municipality?: string) =>
    req<{ announcements: Record<string, unknown>[] }>('GET', `/api/community/announcements${municipality ? `?municipality=${encodeURIComponent(municipality)}` : ''}`, undefined, false),
  publishAnnouncement: (payload: Record<string, unknown>) => req('POST', '/api/community/announcements', payload),

  // Government Portal & Analytics
  getGovPublic: () => req<Record<string, unknown>>('GET', '/api/government/public', undefined, false),
  applyGovOffice: (payload: Record<string, unknown>) => req('POST', '/api/government/apply', payload),
  reviewGovOffice: (officeId: string, payload: { decision: string; note?: string }) =>
    req('POST', `/api/government/admin/${encodeURIComponent(officeId)}/review`, payload),
  getGovDashboard: () => req<Record<string, unknown>>('GET', '/api/government/dashboard'),
  getAnalytics: () => req<Record<string, unknown>>('GET', '/api/organizations/analytics/summary'),
};
