import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import { MapPin, Search } from 'lucide-react';
import { db } from '../lib/firebase';
import { MARINDUQUE_MUNICIPALITIES, PUBLIC_USER_ROLES, ROLE_META } from '../lib/constants';
import type { PublicProfile, UserRole } from '../lib/types';
import { EmptyState, ResilientImage, VerificationText } from './ui/Primitives';
import { ErrorState } from './shared/States';

export const FarmersDirectoryView: React.FC<{
  onViewStorefront: (sellerId: string) => void;
  onViewProfile?: (uid: string) => void;
}> = ({ onViewStorefront, onViewProfile }) => {
  const [profiles, setProfiles] = useState<PublicProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [muni, setMuni] = useState('all');
  const [roleFilter, setRoleFilter] = useState<UserRole | 'all'>('farmer');

  const loadProfiles = useCallback(async (activeRole: UserRole | 'all') => {
    setLoading(true);
    setError(null);
    try {
      const roleConstraint =
        activeRole === 'all'
          ? where('role', 'in', [...PUBLIC_USER_ROLES])
          : where('role', '==', activeRole);
      const snap = await getDocs(query(collection(db, 'publicProfiles'), roleConstraint, limit(100)));
      setProfiles(snap.docs.map((d) => d.data() as PublicProfile));
    } catch (err) {
      console.error('Directory load error:', err);
      setError(err instanceof Error ? err.message : 'Unable to load the farmers directory.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProfiles(roleFilter);
  }, [loadProfiles, roleFilter]);

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return profiles.filter((p) => {
      if (roleFilter !== 'all' && p.role !== roleFilter) return false;
      if (muni !== 'all' && p.municipality !== muni) return false;
      if (q) {
        const hay = `${p.displayName} ${p.farmName || ''} ${(p.primaryCrops || []).join(' ')} ${p.municipality || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [profiles, roleFilter, muni, searchTerm]);

  return (
    <div className="space-y-6">
      <div className="border-b border-[#E0E5DC] pb-5">
        <h1 className="text-3xl font-semibold tracking-tight text-[#142119]">
          Local Farmers & Directory
        </h1>
        <p className="mt-1 text-sm text-[#4E5D53]">
          Authentic profiles registered on AgriGo. Verification badges appear only after administrator approval.
        </p>
      </div>

      <div className="grid gap-3 rounded-xl border border-[#E0E5DC] bg-white p-4 md:grid-cols-12">
        <div className="relative md:col-span-5">
          <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[#4E5D53]" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search farm name, farmer, or crop..."
            className="w-full rounded-lg border border-[#E0E5DC] py-2 pr-3 pl-9 text-sm"
          />
        </div>
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value as UserRole | 'all')}
          className="rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm md:col-span-4"
        >
          <option value="all">All roles</option>
          {(Object.keys(ROLE_META) as UserRole[]).map((r) => (
            <option key={r} value={r}>{ROLE_META[r].label}</option>
          ))}
        </select>
        <select
          value={muni}
          onChange={(e) => setMuni(e.target.value)}
          className="rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm md:col-span-3"
        >
          <option value="all">All municipalities</option>
          {MARINDUQUE_MUNICIPALITIES.map((m) => (
            <option key={m} value={m}>{m}</option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="agrigo-skeleton h-64 rounded-xl border border-[#E0E5DC]" />
          ))}
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={() => loadProfiles(roleFilter)} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No matching profiles yet"
          description="No accounts match this filter yet. Every profile in this directory comes from a real registered user."
        />
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((p) => (
            <div
              key={p.uid}
              className="flex flex-col overflow-hidden rounded-xl border border-[#E0E5DC] bg-white"
            >
              <ResilientImage
                mediaId={p.coverMediaId || p.avatarMediaId}
                alt={p.farmName || p.displayName}
                aspectClass="aspect-[16/9]"
              />
              <div className="flex flex-1 flex-col p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-[#4E5D53]">
                    {ROLE_META[p.role]?.label}
                    {p.featured ? ' · Featured' : ''}
                  </span>
                  <VerificationText status={p.verificationStatus} />
                </div>
                <h2 className="mt-2 text-lg font-semibold text-[#142119]">
                  {p.farmName || p.displayName}
                </h2>
                <p className="mt-1 flex items-center gap-1 text-xs text-[#4E5D53]">
                  <MapPin className="h-3.5 w-3.5" />
                  {[p.barangay, p.municipality, p.province].filter(Boolean).join(', ') || 'Location private'}
                </p>
                {p.bio && (
                  <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[#4E5D53]">{p.bio}</p>
                )}
                {p.primaryCrops && p.primaryCrops.length > 0 && (
                  <p className="mt-3 text-xs text-[#142119]">
                    Primary crops: {p.primaryCrops.join(' · ')}
                  </p>
                )}
                <div className="mt-auto flex flex-col gap-2 pt-4">
                  {onViewProfile && (
                    <button
                      type="button"
                      onClick={() => onViewProfile(p.uid)}
                      className="w-full rounded-lg bg-[#14532D] py-2 text-xs font-medium text-white transition-colors hover:bg-[#0F3F22]"
                    >
                      View Farmer Profile
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onViewStorefront(p.uid)}
                    className="w-full rounded-lg border border-[#E0E5DC] py-2 text-xs font-medium text-[#142119] transition-colors hover:bg-[#FAFAF5]"
                  >
                    View Storefront
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
