import React, { useEffect, useState } from 'react';
import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { Flag, Plus, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { db, handleFirestoreError, OperationType, safeId } from '../lib/firebase';
import {
  COMMUNITY_POST_KINDS,
  COOP_ORG_TYPES,
  formatDate,
  MARINDUQUE_MUNICIPALITIES,
} from '../lib/constants';
import type { CommunityPost, Cooperative } from '../lib/types';
import { EmptyState, Modal, VerificationText } from './ui/Primitives';

export const CommunityView: React.FC<{ onSignIn: () => void }> = ({ onSignIn }) => {
  const { firebaseUser, publicProfile } = useAuth();
  const [tab, setTab] = useState<'feed' | 'coops'>('feed');
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [coops, setCoops] = useState<Cooperative[]>([]);
  const [loading, setLoading] = useState(true);

  const [postModal, setPostModal] = useState(false);
  const [postKind, setPostKind] = useState<CommunityPost['kind']>('discussion');
  const [postTitle, setPostTitle] = useState('');
  const [postBody, setPostBody] = useState('');
  const [postMuni, setPostMuni] = useState('Boac');
  const [postEventDate, setPostEventDate] = useState('');

  const [coopModal, setCoopModal] = useState(false);
  const [coopName, setCoopName] = useState('');
  const [coopType, setCoopType] = useState<Cooperative['orgType']>('cooperative');
  const [coopMuni, setCoopMuni] = useState('Boac');
  const [coopDesc, setCoopDesc] = useState('');
  const [coopCrops, setCoopCrops] = useState('');
  const [msg, setMsg] = useState<string | null>(null);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [pSnap, cSnap] = await Promise.all([
        getDocs(query(collection(db, 'communityPosts'), where('kind', 'in', [...COMMUNITY_POST_KINDS]), limit(60))),
        getDocs(query(collection(db, 'cooperatives'), where('orgType', 'in', [...COOP_ORG_TYPES]), limit(40))),
      ]);
      const pList = pSnap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<CommunityPost, 'id'>) }))
        .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
      setPosts(pList);
      setCoops(cSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Cooperative, 'id'>) })));
    } catch (err) {
      console.error('Community load error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const createPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !publicProfile) {
      onSignIn();
      return;
    }
    const id = safeId('post');
    try {
      await setDoc(doc(db, 'communityPosts', id), {
        authorId: firebaseUser.uid,
        authorName: publicProfile.displayName.slice(0, 120),
        authorRole: publicProfile.role,
        kind: postKind,
        title: postTitle.trim().slice(0, 160),
        body: postBody.trim().slice(0, 2500),
        municipality: postMuni,
        eventDate: postEventDate,
        flagged: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setPostModal(false);
      setPostTitle('');
      setPostBody('');
      setPostEventDate('');
      setMsg('Post published to the AgriGo community.');
      await loadAll();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `communityPosts/${id}`);
    }
  };

  const flagPost = async (post: CommunityPost) => {
    if (!firebaseUser) {
      onSignIn();
      return;
    }
    try {
      await updateDoc(doc(db, 'communityPosts', post.id), {
        flagged: true,
        flagReason: 'Reported by community member for moderator review.',
        updatedAt: serverTimestamp(),
      });
      setMsg('Post flagged for administrator moderation review.');
      await loadAll();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `communityPosts/${post.id}`);
    }
  };

  const createCoop = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) {
      onSignIn();
      return;
    }
    const id = safeId('coop');
    try {
      await setDoc(doc(db, 'cooperatives', id), {
        ownerId: firebaseUser.uid,
        name: coopName.trim().slice(0, 140),
        orgType: coopType,
        municipality: coopMuni,
        description: coopDesc.trim().slice(0, 1500),
        focusCrops: coopCrops.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 12),
        verificationStatus: 'unverified',
        memberCount: 1,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setCoopModal(false);
      setCoopName('');
      setCoopDesc('');
      setCoopCrops('');
      setMsg('Organization profile created.');
      await loadAll();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `cooperatives/${id}`);
    }
  };

  const applyMembership = async (coop: Cooperative) => {
    if (!firebaseUser || !publicProfile) {
      onSignIn();
      return;
    }
    try {
      await setDoc(doc(db, 'cooperatives', coop.id, 'members', firebaseUser.uid), {
        coopId: coop.id,
        userId: firebaseUser.uid,
        memberName: publicProfile.displayName.slice(0, 120),
        role: publicProfile.role,
        note: 'Applied via AgriGo Community Portal.',
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setMsg(`Membership request submitted to ${coop.name}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `cooperatives/${coop.id}/members/${firebaseUser.uid}`);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-[#E0E5DC] pb-5 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-[#142119]">
            Community, Cooperatives & Organizations
          </h1>
          <p className="mt-1 text-sm text-[#4E5D53]">
            Discussions, farming tips, group harvest opportunities, events, and independent organization profiles.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => (firebaseUser ? setPostModal(true) : onSignIn())}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#14532D] px-4 py-2 text-sm font-medium text-white hover:bg-[#0F3F22] whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            New Post
          </button>
          <button
            type="button"
            onClick={() => (firebaseUser ? setCoopModal(true) : onSignIn())}
            className="rounded-lg border border-[#E0E5DC] bg-white px-4 py-2 text-sm font-medium text-[#142119] hover:bg-[#F3F4EE] whitespace-nowrap"
          >
            Register Coop/Org
          </button>
        </div>
      </div>

      {msg && (
        <div className="rounded-lg border border-[#14532D]/20 bg-[#EAF1EE] px-4 py-2.5 text-sm text-[#14532D]">
          {msg}
        </div>
      )}

      <div className="flex gap-1 rounded-lg bg-[#F3F4EE] p-1 w-fit">
        <button
          type="button"
          onClick={() => setTab('feed')}
          className={`rounded-md px-4 py-2 text-xs font-medium ${
            tab === 'feed' ? 'bg-white text-[#142119] shadow-sm' : 'text-[#4E5D53]'
          }`}
        >
          Community Feed ({posts.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('coops')}
          className={`inline-flex items-center gap-1.5 rounded-md px-4 py-2 text-xs font-medium ${
            tab === 'coops' ? 'bg-white text-[#142119] shadow-sm' : 'text-[#4E5D53]'
          }`}
        >
          <Users className="h-3.5 w-3.5" />
          Cooperatives & Orgs ({coops.length})
        </button>
      </div>

      {tab === 'feed' ? (
        loading ? (
          <div className="h-40 animate-pulse rounded-xl bg-[#EAF1EE]" />
        ) : posts.length === 0 ? (
          <EmptyState
            title="No community posts yet"
            description="Share a practical farming tip, ask a question, announce an agricultural training event, or coordinate a group harvest."
            actionLabel="Create First Post"
            onAction={() => (firebaseUser ? setPostModal(true) : onSignIn())}
          />
        ) : (
          <div className="space-y-4">
            {posts.map((p) => (
              <article key={p.id} className="rounded-xl border border-[#E0E5DC] bg-white p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#4E5D53]">
                  <span>
                    <strong className="text-[#14532D] capitalize">{p.kind.replace('_', ' ')}</strong> ·{' '}
                    {p.authorName} · {p.municipality || 'Marinduque'} · {formatDate(p.createdAt)}
                  </span>
                  <button
                    type="button"
                    onClick={() => flagPost(p)}
                    disabled={p.flagged}
                    className="inline-flex items-center gap-1 text-[11px] text-[#4E5D53] hover:text-[#B86B11] disabled:opacity-60"
                  >
                    <Flag className="h-3 w-3" />
                    {p.flagged ? 'Flagged for review' : 'Report'}
                  </button>
                </div>
                <h2 className="mt-2 text-lg font-semibold text-[#142119]">{p.title}</h2>
                <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-[#4E5D53]">
                  {p.body}
                </p>
                {p.eventDate && (
                  <p className="mt-3 text-xs font-medium text-[#14532D]">
                    Scheduled date: {formatDate(p.eventDate)}
                  </p>
                )}
              </article>
            ))}
          </div>
        )
      ) : coops.length === 0 ? (
        <EmptyState
          title="No cooperatives registered yet"
          description="Register an agricultural cooperative, association, or training organization. Official government affiliation is never claimed without authorization."
          actionLabel="Register Cooperative"
          onAction={() => (firebaseUser ? setCoopModal(true) : onSignIn())}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {coops.map((c) => (
            <div key={c.id} className="flex flex-col rounded-xl border border-[#E0E5DC] bg-white p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs capitalize text-[#4E5D53]">
                  {c.orgType.replace('_', ' ')} · {c.municipality}
                </span>
                <VerificationText status={c.verificationStatus} />
              </div>
              <h2 className="mt-2 text-lg font-semibold text-[#142119]">{c.name}</h2>
              <p className="mt-1.5 flex-1 text-xs leading-relaxed text-[#4E5D53]">
                {c.description || 'Community agricultural organization.'}
              </p>
              {c.focusCrops && c.focusCrops.length > 0 && (
                <p className="mt-3 text-xs text-[#142119]">Focus: {c.focusCrops.join(' · ')}</p>
              )}
              <button
                type="button"
                onClick={() => applyMembership(c)}
                className="mt-4 rounded-lg border border-[#14532D] py-2 text-xs font-medium text-[#14532D] hover:bg-[#EAF1EE]"
              >
                Apply for Membership
              </button>
            </div>
          ))}
        </div>
      )}

      <Modal open={postModal} title="Publish Community Post" onClose={() => setPostModal(false)}>
        <form onSubmit={createPost} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="text-xs font-medium">Post type</span>
              <select value={postKind} onChange={(e) => setPostKind(e.target.value as CommunityPost['kind'])} className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm">
                <option value="discussion">Discussion</option>
                <option value="tip">Farming tip</option>
                <option value="story">Success story</option>
                <option value="event">Training / event</option>
                <option value="announcement">Announcement</option>
                <option value="group_harvest">Group harvest opportunity</option>
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-medium">Municipality</span>
              <select value={postMuni} onChange={(e) => setPostMuni(e.target.value)} className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm">
                {MARINDUQUE_MUNICIPALITIES.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </label>
          </div>
          <label className="block">
            <span className="text-xs font-medium">Title *</span>
            <input type="text" required value={postTitle} onChange={(e) => setPostTitle(e.target.value)} className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm" />
          </label>
          {postKind === 'event' && (
            <label className="block">
              <span className="text-xs font-medium">Event date</span>
              <input type="date" value={postEventDate} onChange={(e) => setPostEventDate(e.target.value)} className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm" />
            </label>
          )}
          <label className="block">
            <span className="text-xs font-medium">Message *</span>
            <textarea rows={4} required value={postBody} onChange={(e) => setPostBody(e.target.value)} className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm" />
          </label>
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setPostModal(false)} className="rounded-lg border border-[#E0E5DC] px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="rounded-lg bg-[#14532D] px-5 py-2 text-sm font-medium text-white">Publish</button>
          </div>
        </form>
      </Modal>

      <Modal open={coopModal} title="Register Cooperative or Organization" onClose={() => setCoopModal(false)}>
        <form onSubmit={createCoop} className="space-y-4">
          <p className="text-xs text-[#4E5D53]">
            Do not claim official government agency status without authorization. Verification is reviewed manually by administrators.
          </p>
          <label className="block">
            <span className="text-xs font-medium">Organization name *</span>
            <input type="text" required value={coopName} onChange={(e) => setCoopName(e.target.value)} className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm" />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="text-xs font-medium">Type</span>
              <select value={coopType} onChange={(e) => setCoopType(e.target.value as Cooperative['orgType'])} className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm">
                <option value="cooperative">Cooperative</option>
                <option value="association">Farmers Association</option>
                <option value="ngo">NGO / Support Group</option>
                <option value="lgu_partner">Authorized LGU Partner</option>
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-medium">Municipality</span>
              <select value={coopMuni} onChange={(e) => setCoopMuni(e.target.value)} className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm">
                {MARINDUQUE_MUNICIPALITIES.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </label>
          </div>
          <label className="block">
            <span className="text-xs font-medium">Focus crops (comma-separated)</span>
            <input type="text" value={coopCrops} onChange={(e) => setCoopCrops(e.target.value)} placeholder="Coconut, Ube, Ginger" className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm" />
          </label>
          <label className="block">
            <span className="text-xs font-medium">Description</span>
            <textarea rows={3} value={coopDesc} onChange={(e) => setCoopDesc(e.target.value)} className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm" />
          </label>
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setCoopModal(false)} className="rounded-lg border border-[#E0E5DC] px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="rounded-lg bg-[#14532D] px-5 py-2 text-sm font-medium text-white">Create Profile</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
