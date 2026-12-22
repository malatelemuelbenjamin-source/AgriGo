import React, { useEffect, useState } from 'react';
import {
  CalendarDays,
  Flag,
  Heart,
  Megaphone,
  MessageSquare,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { communityApi } from '../lib/communityApi';
import { formatDate, MARINDUQUE_MUNICIPALITIES, PROVINCES } from '../lib/constants';
import { EmptyState, Modal } from '../components/ui/Primitives';

const CATEGORIES = [
  { id: 'all', label: 'All Categories' },
  { id: 'coconut_farming', label: 'Coconut Farming' },
  { id: 'crop_diversification', label: 'Crop Diversification' },
  { id: 'multi_cropping', label: 'Multi-Cropping' },
  { id: 'pest_disease', label: 'Pest & Disease' },
  { id: 'farm_business', label: 'Farm Business' },
  { id: 'marketplace', label: 'Marketplace' },
  { id: 'agricultural_education', label: 'Agri Education' },
  { id: 'general_discussion', label: 'General Discussion' },
];

type Tab = 'feed' | 'events' | 'groups' | 'announcements';

export const CommunityPortalPage: React.FC<{ onNavigate: (path: string) => void }> = ({ onNavigate }) => {
  const { firebaseUser, isAdmin } = useAuth();
  const [tab, setTab] = useState<Tab>('feed');
  const [posts, setPosts] = useState<Record<string, unknown>[]>([]);
  const [events, setEvents] = useState<Record<string, unknown>[]>([]);
  const [groups, setGroups] = useState<Record<string, unknown>[]>([]);
  const [announcements, setAnnouncements] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const [category, setCategory] = useState('all');
  const [municipality, setMunicipality] = useState('all');
  const [province, setProvince] = useState('Marinduque');
  const [search, setSearch] = useState('');

  // Comments
  const [openCommentsPostId, setOpenCommentsPostId] = useState<string | null>(null);
  const [comments, setComments] = useState<Record<string, unknown>[]>([]);
  const [commentText, setCommentText] = useState('');

  // Modals
  const [postModal, setPostModal] = useState(false);
  const [guidelinesOpen, setGuidelinesOpen] = useState(false);
  const [eventModal, setEventModal] = useState(false);
  const [groupModal, setGroupModal] = useState(false);
  const [reportTarget, setReportTarget] = useState<{ id: string; title: string } | null>(null);
  const [reportReason, setReportReason] = useState('');

  const [postForm, setPostForm] = useState({
    title: '', body: '', category: 'coconut_farming', kind: 'discussion', municipality: 'Boac', province: 'Marinduque', isQuestion: false,
  });
  const [eventForm, setEventForm] = useState({
    title: '', eventType: 'training_event', description: '', municipality: 'Boac', province: 'Marinduque', eventDate: '', venue: '', capacity: 50,
  });
  const [groupForm, setGroupForm] = useState({
    name: '', groupType: 'municipality', municipality: 'Boac', province: 'Marinduque', description: '', focusCrop: '',
  });

  const loadTab = async () => {
    setLoading(true);
    setErr(null);
    try {
      if (tab === 'feed') {
        const res = await communityApi.listFeed({
          category,
          municipality,
          province: province === 'All Provinces' ? '' : province,
          search,
        });
        setPosts(res.posts);
      } else if (tab === 'events') {
        setEvents((await communityApi.listEvents(municipality === 'all' ? '' : municipality)).events);
      } else if (tab === 'groups') {
        setGroups((await communityApi.listGroups(municipality === 'all' ? '' : municipality)).groups);
      } else {
        setAnnouncements((await communityApi.listAnnouncements(municipality === 'all' ? '' : municipality)).announcements);
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Unable to load community data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTab();
  }, [tab, category, municipality, province]);

  const requireLogin = () => {
    if (!firebaseUser) {
      onNavigate('/login');
      return false;
    }
    return true;
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requireLogin()) return;
    try {
      await communityApi.createPost(postForm);
      setPostModal(false);
      setPostForm({ ...postForm, title: '', body: '' });
      setMsg('Post published to the AgriGo community.');
      await loadTab();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to publish post.');
    }
  };

  const handleToggleComments = async (postId: string) => {
    if (openCommentsPostId === postId) {
      setOpenCommentsPostId(null);
      return;
    }
    setOpenCommentsPostId(postId);
    try {
      setComments((await communityApi.listComments(postId)).comments);
    } catch {
      setComments([]);
    }
  };

  const handleAddComment = async (postId: string) => {
    if (!requireLogin()) return;
    if (!commentText.trim()) return;
    try {
      await communityApi.addComment(postId, commentText.trim());
      setCommentText('');
      setComments((await communityApi.listComments(postId)).comments);
      await loadTab();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to post comment.');
    }
  };

  const handleReact = async (postId: string) => {
    if (!requireLogin()) return;
    try {
      await communityApi.reactPost(postId);
      await loadTab();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to update reaction.');
    }
  };

  const handleDeletePost = async (postId: string) => {
    try {
      await communityApi.deletePost(postId);
      setMsg('Post deleted.');
      await loadTab();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not delete post.');
    }
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requireLogin() || !reportTarget) return;
    try {
      await communityApi.report({ targetType: 'post', targetId: reportTarget.id, reason: reportReason });
      setReportTarget(null);
      setReportReason('');
      setMsg('Report submitted for moderator review.');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to submit report.');
    }
  };

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requireLogin()) return;
    try {
      await communityApi.createEvent(eventForm);
      setEventModal(false);
      setMsg('Event published.');
      await loadTab();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to create event.');
    }
  };

  const handleRegisterEvent = async (eventId: string) => {
    if (!requireLogin()) return;
    try {
      await communityApi.registerEvent(eventId);
      setMsg('Event registration confirmed.');
      await loadTab();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Registration failed.');
    }
  };

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requireLogin()) return;
    try {
      await communityApi.createGroup(groupForm);
      setGroupModal(false);
      setMsg('Farmer group created.');
      await loadTab();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not create group.');
    }
  };

  return (
    <div className="mx-auto max-w-[1200px] space-y-6 px-5 py-10 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E0E5DC] pb-6">
        <div>
          <p className="text-xs font-medium text-[#795548]">AgriGo Ecosystem</p>
          <h1 className="mt-1.5 font-display text-3xl font-semibold tracking-tight text-[#142119] sm:text-4xl">
            Farmer Community, Events &amp; Groups
          </h1>
          <p className="mt-1.5 text-sm text-[#4E5D53]">
            Peer Q&amp;A, local agricultural events, farmer groups, and verified advisories across Marinduque and beyond.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setGuidelinesOpen(true)} className="rounded-lg border border-[#E0E5DC] bg-white px-3.5 py-2 text-xs font-medium text-[#4E5D53] hover:bg-[#F3F4EE]">
            Guidelines
          </button>
          <button type="button" onClick={() => onNavigate('/organizations')} className="rounded-lg border border-[#E0E5DC] bg-white px-3.5 py-2 text-xs font-medium text-[#14532D] hover:bg-[#ECFDF3]">
            Coops &amp; Orgs
          </button>
          <button type="button" onClick={() => onNavigate('/government')} className="rounded-lg border border-[#E0E5DC] bg-white px-3.5 py-2 text-xs font-medium text-[#14532D] hover:bg-[#ECFDF3]">
            Gov Portal
          </button>
          <button
            type="button"
            onClick={() => {
              if (!requireLogin()) return;
              if (tab === 'events') setEventModal(true);
              else if (tab === 'groups') setGroupModal(true);
              else setPostModal(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#14532D] px-4 py-2 text-xs font-medium text-white hover:bg-[#0F3F22]"
          >
            <Plus className="h-3.5 w-3.5" />
            {tab === 'events' ? 'New Event' : tab === 'groups' ? 'New Group' : 'New Post'}
          </button>
        </div>
      </div>

      {msg && <div className="rounded-lg border border-[#14532D]/25 bg-[#ECFDF3] px-4 py-2.5 text-sm text-[#14532D]">{msg}</div>}
      {err && <div className="rounded-lg border border-[#9B2C2C]/25 bg-[#FFF5F5] px-4 py-2.5 text-sm text-[#9B2C2C]">{err}</div>}

      <div className="inline-flex flex-wrap gap-1 rounded-xl border border-[#E0E5DC] bg-[#F3F4EE]/80 p-1">
        {[
          { id: 'feed' as Tab, label: 'Community Feed', icon: MessageSquare },
          { id: 'events' as Tab, label: 'Agricultural Events', icon: CalendarDays },
          { id: 'groups' as Tab, label: 'Farmer Groups', icon: Users },
          { id: 'announcements' as Tab, label: 'Verified Advisories', icon: Megaphone },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
              tab === t.id ? 'bg-white text-[#14532D] shadow-xs' : 'text-[#4E5D53] hover:text-[#142119]'
            }`}
          >
            <t.icon className="h-3.5 w-3.5" />
            {t.label}
          </button>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[#E0E5DC] bg-white p-3.5">
        {tab === 'feed' && (
          <div className="flex flex-1 items-center gap-2 rounded-lg border border-[#E0E5DC] px-3 py-1.5 min-w-[200px]">
            <Search className="h-4 w-4 text-[#4E5D53]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && loadTab()}
              placeholder="Search discussions..."
              className="w-full text-xs outline-none"
            />
          </div>
        )}
        {tab === 'feed' && (
          <select value={category} onChange={(e) => setCategory(e.target.value)} className="rounded-lg border border-[#E0E5DC] px-3 py-1.5 text-xs">
            {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
          </select>
        )}
        <select value={municipality} onChange={(e) => setMunicipality(e.target.value)} className="rounded-lg border border-[#E0E5DC] px-3 py-1.5 text-xs">
          <option value="all">All Municipalities</option>
          {MARINDUQUE_MUNICIPALITIES.map((m) => <option key={m} value={m}>{m}</option>)}
        </select>
        <select value={province} onChange={(e) => setProvince(e.target.value)} className="rounded-lg border border-[#E0E5DC] px-3 py-1.5 text-xs">
          <option value="All Provinces">All Provinces</option>
          {PROVINCES.map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
      </div>

      {loading ? (
        <div className="h-40 animate-pulse rounded-xl bg-[#ECFDF3]" />
      ) : tab === 'feed' ? (
        posts.length === 0 ? (
          <EmptyState title="No discussions yet" description="Start a conversation about coconut farming, crop diversification, or market tips." actionLabel="Create First Post" onAction={() => (requireLogin() && setPostModal(true))} />
        ) : (
          <div className="space-y-4">
            {posts.map((p) => {
              const id = String(p.id);
              const canDelete = Boolean(firebaseUser && (p.authorId === firebaseUser.uid || isAdmin));
              return (
                <article key={id} className="rounded-xl border border-[#E0E5DC] bg-white p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#4E5D53]">
                    <span>
                      <strong className="text-[#14532D] capitalize">{String(p.category || p.kind || 'discussion').replace(/_/g, ' ')}</strong> ·{' '}
                      {String(p.authorName)} · {String(p.municipality || 'Marinduque')} · {formatDate(p.createdAt as never)}
                      {Boolean(p.isQuestion) && <span className="ml-2 rounded bg-[#FEF9C3] px-1.5 py-0.5 text-[10px] font-semibold text-[#854D0E]">Q&amp;A</span>}
                    </span>
                    <div className="flex items-center gap-3">
                      {canDelete && (
                        <button type="button" onClick={() => handleDeletePost(id)} className="inline-flex items-center gap-1 text-[#9B2C2C] hover:underline">
                          <Trash2 className="h-3 w-3" /> Delete
                        </button>
                      )}
                      <button type="button" onClick={() => setReportTarget({ id, title: String(p.title) })} className="inline-flex items-center gap-1 hover:text-[#B45309]">
                        <Flag className="h-3 w-3" /> Report
                      </button>
                    </div>
                  </div>
                  <h2 className="mt-2 text-lg font-semibold text-[#142119]">{String(p.title)}</h2>
                  <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-[#4E5D53]">{String(p.body)}</p>
                  <div className="mt-4 flex items-center gap-4 border-t border-[#E0E5DC] pt-3 text-xs">
                    <button type="button" onClick={() => handleReact(id)} className="inline-flex items-center gap-1.5 text-[#4E5D53] hover:text-[#14532D]">
                      <Heart className="h-3.5 w-3.5" /> {Number(p.reactionCount || 0)} Helpful
                    </button>
                    <button type="button" onClick={() => handleToggleComments(id)} className="inline-flex items-center gap-1.5 text-[#4E5D53] hover:text-[#14532D]">
                      <MessageSquare className="h-3.5 w-3.5" /> {Number(p.commentCount || 0)} Replies
                    </button>
                  </div>
                  {openCommentsPostId === id && (
                    <div className="mt-3 space-y-2 border-t border-[#E0E5DC] pt-3">
                      {comments.map((c) => (
                        <div key={String(c.id)} className="rounded-lg bg-[#FAFAF5] px-3 py-2 text-xs">
                          <strong className="text-[#142119]">{String(c.authorName)}</strong>: <span className="text-[#4E5D53]">{String(c.body)}</span>
                        </div>
                      ))}
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={commentText}
                          onChange={(e) => setCommentText(e.target.value)}
                          placeholder="Write a helpful reply..."
                          className="flex-1 rounded-lg border border-[#E0E5DC] px-3 py-1.5 text-xs"
                        />
                        <button type="button" onClick={() => handleAddComment(id)} className="rounded-lg bg-[#14532D] px-3 py-1.5 text-xs font-medium text-white">
                          Reply
                        </button>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )
      ) : tab === 'events' ? (
        events.length === 0 ? (
          <EmptyState title="No upcoming events" description="Publish farmers' fairs, coconut festivals, training events, or cooperative meetings." actionLabel="Create Event" onAction={() => (requireLogin() && setEventModal(true))} />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {events.map((ev) => (
              <div key={String(ev.id)} className="rounded-xl border border-[#E0E5DC] bg-white p-5">
                <p className="text-xs font-medium text-[#14532D] capitalize">{String(ev.eventType).replace(/_/g, ' ')} · {String(ev.municipality)}</p>
                <h2 className="mt-1 text-lg font-semibold text-[#142119]">{String(ev.title)}</h2>
                <p className="mt-1 text-xs text-[#4E5D53]">{String(ev.description)}</p>
                <p className="mt-3 text-xs text-[#142119]">Date: {String(ev.eventDate)} · Venue: {String(ev.venue)}</p>
                <p className="mt-1 text-xs font-mono text-[#4E5D53]">Seats: {Number(ev.registeredCount || 0)} / {Number(ev.capacity || 0)}</p>
                <button type="button" onClick={() => handleRegisterEvent(String(ev.id))} className="mt-4 w-full rounded-lg bg-[#14532D] py-2 text-xs font-medium text-white hover:bg-[#0F3F22]">
                  Register for Event
                </button>
              </div>
            ))}
          </div>
        )
      ) : tab === 'groups' ? (
        groups.length === 0 ? (
          <EmptyState title="No farmer groups yet" description="Create a municipality or crop-specific farmer group across Marinduque or nationwide." actionLabel="Create Farmer Group" onAction={() => (requireLogin() && setGroupModal(true))} />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {groups.map((g) => (
              <div key={String(g.id)} className="rounded-xl border border-[#E0E5DC] bg-white p-5">
                <p className="text-xs capitalize text-[#4E5D53]">{String(g.groupType).replace(/_/g, ' ')} · {String(g.municipality)}, {String(g.province)}</p>
                <h2 className="mt-1 text-base font-semibold text-[#142119]">{String(g.name)}</h2>
                <p className="mt-1 text-xs text-[#4E5D53]">{String(g.description)}</p>
                <p className="mt-3 text-xs font-mono text-[#14532D]">{Number(g.memberCount || 0)} members</p>
                <button
                  type="button"
                  onClick={async () => {
                    if (!requireLogin()) return;
                    await communityApi.toggleGroup(String(g.id), true);
                    setMsg(`Joined ${String(g.name)}.`);
                    loadTab();
                  }}
                  className="mt-3 w-full rounded-lg border border-[#14532D] py-1.5 text-xs font-medium text-[#14532D] hover:bg-[#ECFDF3]"
                >
                  Join Group
                </button>
              </div>
            ))}
          </div>
        )
      ) : announcements.length === 0 ? (
        <EmptyState title="No verified advisories published yet" description="Approved government offices, verified organizations, and AgriGo administrators publish advisories here." />
      ) : (
        <div className="space-y-4">
          {announcements.map((a) => (
            <div key={String(a.id)} className="rounded-xl border border-[#14532D]/25 bg-white p-5">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                {Boolean(a.sourceVerified) && (
                  <span className="inline-flex items-center gap-1 rounded bg-[#ECFDF3] px-2 py-0.5 font-medium text-[#14532D]">
                    <ShieldCheck className="h-3 w-3" /> Verified Source
                  </span>
                )}
                <span className="font-medium text-[#142119]">{String(a.sourceName)}</span>
                <span className="text-[#4E5D53]">· {String(a.municipality)}</span>
              </div>
              <h2 className="mt-2 text-lg font-semibold text-[#142119]">{String(a.title)}</h2>
              <p className="mt-1.5 whitespace-pre-wrap text-sm text-[#4E5D53]">{String(a.body)}</p>
            </div>
          ))}
        </div>
      )}

      {/* Modals */}
      <Modal open={postModal} title="New Community Post" onClose={() => setPostModal(false)}>
        <form onSubmit={handleCreatePost} className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <select value={postForm.category} onChange={(e) => setPostForm({ ...postForm, category: e.target.value })} className="rounded-lg border border-[#E0E5DC] px-2.5 py-2 text-xs">
              {CATEGORIES.filter((c) => c.id !== 'all').map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
            <select value={postForm.municipality} onChange={(e) => setPostForm({ ...postForm, municipality: e.target.value })} className="rounded-lg border border-[#E0E5DC] px-2.5 py-2 text-xs">
              {MARINDUQUE_MUNICIPALITIES.map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>
          <input required placeholder="Post title" value={postForm.title} onChange={(e) => setPostForm({ ...postForm, title: e.target.value })} className="w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm" />
          <textarea required rows={4} placeholder="Share your farming question, experience, or tip..." value={postForm.body} onChange={(e) => setPostForm({ ...postForm, body: e.target.value })} className="w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm" />
          <label className="flex items-center gap-2 text-xs">
            <input type="checkbox" checked={postForm.isQuestion} onChange={(e) => setPostForm({ ...postForm, isQuestion: e.target.checked })} />
            Mark as Q&amp;A question
          </label>
          <button type="submit" className="w-full rounded-lg bg-[#14532D] py-2 text-sm font-medium text-white">Publish Post</button>
        </form>
      </Modal>

      <Modal open={eventModal} title="Create Agricultural Event" onClose={() => setEventModal(false)}>
        <form onSubmit={handleCreateEvent} className="space-y-3">
          <input required placeholder="Event title" value={eventForm.title} onChange={(e) => setEventForm({ ...eventForm, title: e.target.value })} className="w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm" />
          <div className="grid grid-cols-2 gap-2">
            <select value={eventForm.eventType} onChange={(e) => setEventForm({ ...eventForm, eventType: e.target.value })} className="rounded-lg border border-[#E0E5DC] px-2.5 py-2 text-xs">
              <option value="farmers_fair">Farmers&apos; Fair</option>
              <option value="coconut_festival">Coconut Festival</option>
              <option value="agricultural_exhibit">Agricultural Exhibit</option>
              <option value="training_event">Training Event</option>
              <option value="cooperative_meeting">Cooperative Meeting</option>
              <option value="farm_demonstration">Farm Demonstration</option>
              <option value="competition">Competition</option>
            </select>
            <input required type="date" value={eventForm.eventDate} onChange={(e) => setEventForm({ ...eventForm, eventDate: e.target.value })} className="rounded-lg border border-[#E0E5DC] px-2.5 py-2 text-xs" />
          </div>
          <input required placeholder="Venue" value={eventForm.venue} onChange={(e) => setEventForm({ ...eventForm, venue: e.target.value })} className="w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm" />
          <textarea rows={3} placeholder="Event details" value={eventForm.description} onChange={(e) => setEventForm({ ...eventForm, description: e.target.value })} className="w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm" />
          <button type="submit" className="w-full rounded-lg bg-[#14532D] py-2 text-sm font-medium text-white">Publish Event</button>
        </form>
      </Modal>

      <Modal open={groupModal} title="Create Farmer Group" onClose={() => setGroupModal(false)}>
        <form onSubmit={handleCreateGroup} className="space-y-3">
          <input required placeholder="Group name" value={groupForm.name} onChange={(e) => setGroupForm({ ...groupForm, name: e.target.value })} className="w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm" />
          <div className="grid grid-cols-2 gap-2">
            <select value={groupForm.groupType} onChange={(e) => setGroupForm({ ...groupForm, groupType: e.target.value })} className="rounded-lg border border-[#E0E5DC] px-2.5 py-2 text-xs">
              <option value="municipality">Municipality Group</option>
              <option value="coconut">Coconut Farmers</option>
              <option value="multi_cropping">Multi-Cropping</option>
              <option value="crop">Crop-Specific</option>
              <option value="cooperative">Cooperative Group</option>
            </select>
            <select value={groupForm.municipality} onChange={(e) => setGroupForm({ ...groupForm, municipality: e.target.value })} className="rounded-lg border border-[#E0E5DC] px-2.5 py-2 text-xs">
              {MARINDUQUE_MUNICIPALITIES.map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>
          <textarea rows={3} placeholder="Group purpose" value={groupForm.description} onChange={(e) => setGroupForm({ ...groupForm, description: e.target.value })} className="w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm" />
          <button type="submit" className="w-full rounded-lg bg-[#14532D] py-2 text-sm font-medium text-white">Create Group</button>
        </form>
      </Modal>

      <Modal open={Boolean(reportTarget)} title="Report Community Post" onClose={() => setReportTarget(null)}>
        <form onSubmit={handleSubmitReport} className="space-y-3">
          <p className="text-xs text-[#4E5D53]">Reporting: <strong>{reportTarget?.title}</strong></p>
          <textarea required rows={3} placeholder="Describe why this post needs moderator review..." value={reportReason} onChange={(e) => setReportReason(e.target.value)} className="w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm" />
          <button type="submit" className="w-full rounded-lg bg-[#9B2C2C] py-2 text-sm font-medium text-white">Submit Report</button>
        </form>
      </Modal>

      <Modal open={guidelinesOpen} title="AgriGo Community Guidelines" onClose={() => setGuidelinesOpen(false)}>
        <ul className="space-y-2 text-xs leading-relaxed text-[#4E5D53]">
          <li>1. Keep discussions respectful, practical, and focused on farming, cooperatives, and local agribusiness.</li>
          <li>2. Do not post misleading agricultural claims, banned chemical dosages, or impersonate government agencies.</li>
          <li>3. Respect member privacy: never post someone else’s phone number or home address without permission.</li>
          <li>4. AI-generated suggestions are educational only and must not be shared as official government advisories.</li>
        </ul>
      </Modal>
    </div>
  );
};
