import React, { useState } from 'react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { db, safeId } from '../lib/firebase';
import { PrimaryButton, SecondaryButton } from '../components/shared/Buttons';

export const ContactPage: React.FC<{ onNavigate: (path: string) => void }> = ({ onNavigate }) => {
  const { firebaseUser, publicProfile } = useAuth();
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState('General Inquiry');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !message.trim()) {
      setError('Please enter both a subject and message.');
      return;
    }
    if (!firebaseUser || !publicProfile) {
      setError('Please sign in first so your support request is securely linked to your account.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const id = safeId('post');
      await setDoc(doc(db, 'communityPosts', id), {
        authorId: firebaseUser.uid,
        authorName: publicProfile.displayName.slice(0, 120),
        authorRole: publicProfile.role,
        kind: 'discussion',
        title: `[Support: ${category}] ${subject.trim()}`.slice(0, 160),
        body: message.trim().slice(0, 2500),
        municipality: publicProfile.municipality || 'Boac',
        flagged: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setSubmitted(true);
      setSubject('');
      setMessage('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit message.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-5 py-14 sm:px-6 md:py-16">
      <p className="text-xs font-medium text-[#795548]">Contact & Support</p>
      <h1 className="mt-2 text-4xl font-semibold tracking-tight text-[#14532D]">
        We are here to help
      </h1>
      <p className="mt-3 text-sm leading-relaxed text-[#4E5D53]">
        Reach the AgriGo support team for account setup, farm profile verification questions,
        cooperative onboarding, or technical feedback. Initial service coverage: Marinduque,
        Philippines.
      </p>

      <div className="mt-8 rounded-2xl border border-[#E0E5DC] bg-white p-6 sm:p-8">
        {submitted ? (
          <div className="space-y-4">
            <h2 className="text-xl font-semibold text-[#14532D]">Support request saved</h2>
            <p className="text-sm text-[#4E5D53]">
              Your inquiry has been recorded under your signed-in account so an administrator or
              community moderator can review it.
            </p>
            <SecondaryButton onClick={() => setSubmitted(false)}>
              Send another message
            </SecondaryButton>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <label className="block">
              <span className="text-xs font-medium text-[#142119]">Topic</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#E0E5DC] px-3 py-2.5 text-sm"
              >
                <option value="General Inquiry">General Inquiry</option>
                <option value="Farmer Verification">Farmer Verification</option>
                <option value="Marketplace Support">Marketplace Support</option>
                <option value="Cooperative Onboarding">Cooperative Onboarding</option>
                <option value="Technical Feedback">Technical Feedback</option>
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#142119]">Subject *</span>
              <input
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Short summary of your question"
                className="mt-1.5 w-full rounded-lg border border-[#E0E5DC] px-3 py-2.5 text-sm"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#142119]">Message *</span>
              <textarea
                rows={4}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Share helpful details (municipality, barangay, or issue description)..."
                className="mt-1.5 w-full rounded-lg border border-[#E0E5DC] px-3 py-2.5 text-sm"
              />
            </label>

            {error && (
              <p className="rounded-lg border border-[#9B2C2C]/25 bg-[#FFF5F5] px-3 py-2 text-xs text-[#9B2C2C]">
                {error}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-2">
              {firebaseUser ? (
                <PrimaryButton type="submit" disabled={submitting}>
                  {submitting ? 'Submitting...' : 'Submit Inquiry'}
                </PrimaryButton>
              ) : (
                <PrimaryButton type="button" onClick={() => onNavigate('/login')}>
                  Sign in to Submit Inquiry
                </PrimaryButton>
              )}
              <SecondaryButton onClick={() => onNavigate('/help')}>
                Visit Help Center
              </SecondaryButton>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
