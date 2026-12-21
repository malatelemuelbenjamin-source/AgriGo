import React, { useEffect, useRef, useState } from 'react';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import {
  Camera,
  ExternalLink,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  AGRICULTURAL_ACTIVITY_OPTIONS,
  calculateProfileCompletion,
  FARMING_METHOD_OPTIONS,
  formatDate,
  getProfileCompletionDetails,
  HARVEST_PERIOD_OPTIONS,
  LAND_OWNERSHIP_OPTIONS,
  MARINDUQUE_MUNICIPALITIES,
  normalizeVerificationStatus,
  PROVINCES,
  ROLE_META,
  VERIFICATION_STATUS_META,
} from '../lib/constants';
import { deleteMediaAsset, uploadMediaAsset } from '../lib/media';
import type {
  FarmerVerification,
  FarmProfile,
  FarmSizeUnit,
  PreferredLanguage,
  ProfileSection,
  UserRole,
} from '../lib/types';
import { EmptyState, ResilientImage, VerificationText } from './ui/Primitives';
import { SavedAddressesPanel } from './SavedAddressesPanel';

export const ProfileView: React.FC<{
  onSignIn: () => void;
  focusSection?: ProfileSection | null;
  onViewPublicProfile?: (uid: string) => void;
}> = ({ onSignIn, focusSection, onViewPublicProfile }) => {
  const { firebaseUser, publicProfile, privateProfile, refreshProfiles } = useAuth();

  const personalRef = useRef<HTMLDivElement>(null);
  const farmRef = useRef<HTMLDivElement>(null);
  const cropsRef = useRef<HTMLDivElement>(null);
  const photosRef = useRef<HTMLDivElement>(null);
  const verificationRef = useRef<HTMLDivElement>(null);

  // Personal
  const [displayName, setDisplayName] = useState('');
  const [role, setRole] = useState<UserRole>('farmer');
  const [preferredLanguage, setPreferredLanguage] = useState<PreferredLanguage>('en');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [province, setProvince] = useState('Marinduque');
  const [municipality, setMunicipality] = useState('Boac');
  const [barangay, setBarangay] = useState('');
  const [privacyPublicPhone, setPrivacyPublicPhone] = useState(false);
  const [privacyPublicLocation, setPrivacyPublicLocation] = useState(true);

  // Farm Profile (farms/farm_{uid})
  const [farmExists, setFarmExists] = useState(false);
  const [farmName, setFarmName] = useState('');
  const [bio, setBio] = useState('');
  const [farmLocationText, setFarmLocationText] = useState('');
  const [farmSize, setFarmSize] = useState('');
  const [sizeUnit, setSizeUnit] = useState<FarmSizeUnit>('hectares');
  const [landTenure, setLandTenure] = useState<string>('Owned');
  const [farmingYears, setFarmingYears] = useState('');
  const [productionInfo, setProductionInfo] = useState('');
  const [primaryActivities, setPrimaryActivities] = useState<string[]>([]);

  // Agricultural Info
  const [primaryCrops, setPrimaryCrops] = useState('');
  const [secondaryCrops, setSecondaryCrops] = useState('');
  const [agriculturalProducts, setAgriculturalProducts] = useState('');
  const [farmingMethods, setFarmingMethods] = useState<string[]>([]);
  const [expectedHarvestPeriods, setExpectedHarvestPeriods] = useState<string[]>([]);

  // Rider
  const [vehicleType, setVehicleType] = useState('');
  const [riderAvailable, setRiderAvailable] = useState(true);

  // Verification record (farmerVerifications/ver_{uid})
  const [verificationDoc, setVerificationDoc] = useState<FarmerVerification | null>(null);
  const [applicantNotes, setApplicantNotes] = useState('');

  // UI states
  const [saving, setSaving] = useState(false);
  const [submittingVer, setSubmittingVer] = useState(false);
  const [uploading, setUploading] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!publicProfile || !privateProfile) return;
    setDisplayName(publicProfile.displayName || '');
    setRole(publicProfile.role || 'farmer');
    setPreferredLanguage(privateProfile.preferredLanguage || publicProfile.preferredLanguage || 'en');
    setPhone(privateProfile.phone || '');
    setAddress(privateProfile.address || '');
    setFarmName(publicProfile.farmName || '');
    setBio(publicProfile.bio || '');
    setProvince(publicProfile.province || 'Marinduque');
    setMunicipality(publicProfile.municipality || 'Boac');
    setBarangay(publicProfile.barangay || '');
    setSizeUnit(publicProfile.sizeUnit || 'hectares');
    setFarmSize(publicProfile.farmSizeHa ? String(publicProfile.farmSizeHa) : '');
    setLandTenure(publicProfile.landTenure || 'Owned');
    setFarmingYears(publicProfile.farmingYears != null ? String(publicProfile.farmingYears) : '');
    setPrimaryActivities(publicProfile.primaryActivities || []);
    setPrimaryCrops((publicProfile.primaryCrops || []).join(', '));
    setSecondaryCrops((publicProfile.secondaryCrops || []).join(', '));
    setAgriculturalProducts((publicProfile.agriculturalProducts || []).join(', '));
    setFarmingMethods(publicProfile.farmingMethods || []);
    setExpectedHarvestPeriods(publicProfile.expectedHarvestPeriods || []);
    setVehicleType(publicProfile.vehicleType || '');
    setRiderAvailable(publicProfile.riderAvailable ?? true);
    setPrivacyPublicPhone(privateProfile.privacyPublicPhone ?? false);
    setPrivacyPublicLocation(privateProfile.privacyPublicLocation ?? true);
    setApplicantNotes(publicProfile.verificationNote || '');
  }, [publicProfile, privateProfile]);

  useEffect(() => {
    if (!firebaseUser) return;
    const farmId = `farm_${firebaseUser.uid}`;
    const verId = `ver_${firebaseUser.uid}`;

    Promise.all([
      getDoc(doc(db, 'farms', farmId)).catch(() => null),
      getDoc(doc(db, 'farmerVerifications', verId)).catch(() => null),
    ]).then(([farmSnap, verSnap]) => {
      if (farmSnap && farmSnap.exists()) {
        const farm = farmSnap.data() as Omit<FarmProfile, 'id'>;
        setFarmExists(true);
        if (farm.farmName) setFarmName(farm.farmName);
        if (farm.description) setBio(farm.description);
        if (farm.locationText) setFarmLocationText(farm.locationText);
        if (farm.farmSize != null && farm.farmSize > 0) setFarmSize(String(farm.farmSize));
        if (farm.sizeUnit) setSizeUnit(farm.sizeUnit);
        if (farm.landOwnership) setLandTenure(farm.landOwnership);
        if (farm.yearsExperience != null) setFarmingYears(String(farm.yearsExperience));
        if (farm.productionInfo) setProductionInfo(farm.productionInfo);
        if (farm.primaryActivities?.length) setPrimaryActivities(farm.primaryActivities);
        if (farm.primaryCrops?.length) setPrimaryCrops(farm.primaryCrops.join(', '));
        if (farm.secondaryCrops?.length) setSecondaryCrops(farm.secondaryCrops.join(', '));
        if (farm.agriculturalProducts?.length) {
          setAgriculturalProducts(farm.agriculturalProducts.join(', '));
        }
        if (farm.farmingMethods?.length) setFarmingMethods(farm.farmingMethods);
        if (farm.expectedHarvestPeriods?.length) {
          setExpectedHarvestPeriods(farm.expectedHarvestPeriods);
        }
      }
      if (verSnap && verSnap.exists()) {
        const vData = {
          id: verSnap.id,
          ...(verSnap.data() as Omit<FarmerVerification, 'id'>),
        };
        setVerificationDoc(vData);
        if (vData.applicantNotes) setApplicantNotes(vData.applicantNotes);
      }
    });
  }, [firebaseUser]);

  useEffect(() => {
    if (!focusSection) return;
    const map = {
      personal: personalRef,
      addresses: personalRef,
      farm: farmRef,
      crops: cropsRef,
      photos: photosRef,
      verification: verificationRef,
    };
    const target = map[focusSection]?.current;
    if (target) {
      setTimeout(() => target.scrollIntoView({ behavior: 'smooth', block: 'start' }), 120);
    }
  }, [focusSection]);

  if (!firebaseUser || !publicProfile || !privateProfile) {
    return (
      <EmptyState
        title="Sign in to manage your farm profile"
        description="Create your digital identity as a farmer, buyer, seller, rider, cooperative, or organization."
        actionLabel="Sign in with Google"
        onAction={onSignIn}
      />
    );
  }

  const toggleItem = (list: string[], value: string, setter: (next: string[]) => void) => {
    setter(list.includes(value) ? list.filter((item) => item !== value) : [...list, value]);
  };

  const splitList = (text: string, max: number) =>
    text
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, max);

  const isFarmRole = role === 'farmer' || role === 'seller' || role === 'cooperative';
  const farmId = `farm_${firebaseUser.uid}`;
  const verId = `ver_${firebaseUser.uid}`;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim()) {
      setErrorMsg('Full name is required.');
      return;
    }
    setSaving(true);
    setStatusMsg(null);
    setErrorMsg(null);

    try {
      const pCrops = splitList(primaryCrops, 16);
      const sCrops = splitList(secondaryCrops, 16);
      const agProducts = splitList(agriculturalProducts, 20);
      const rawSize = Number(farmSize) || 0;
      const sizeHa = sizeUnit === 'sqm' ? Math.round((rawSize / 10000) * 1000) / 1000 : rawSize;
      const yearsNum = Math.max(0, Math.min(120, Number(farmingYears) || 0));

      const completion = calculateProfileCompletion({
        displayName,
        farmName,
        bio,
        municipality,
        barangay,
        farmSizeHa: sizeHa,
        landTenure,
        primaryCrops: pCrops,
        farmingMethods,
        expectedHarvestPeriods,
        farmingYears: yearsNum,
        avatarMediaId: publicProfile.avatarMediaId,
        role,
      });

      await updateDoc(doc(db, 'users', firebaseUser.uid), {
        displayName: displayName.trim().slice(0, 120),
        role,
        preferredLanguage,
        phone: phone.trim().slice(0, 40),
        address: address.trim().slice(0, 300),
        privacyPublicPhone,
        privacyPublicLocation,
        updatedAt: serverTimestamp(),
      });

      await updateDoc(doc(db, 'publicProfiles', firebaseUser.uid), {
        displayName: displayName.trim().slice(0, 120),
        role,
        farmId: isFarmRole ? farmId : '',
        farmName: farmName.trim().slice(0, 140),
        bio: bio.trim().slice(0, 1200),
        province,
        municipality,
        barangay: barangay.trim().slice(0, 100),
        preferredLanguage,
        farmSizeHa: sizeHa,
        sizeUnit,
        landTenure: landTenure.slice(0, 80),
        primaryActivities: primaryActivities.slice(0, 16),
        farmingYears: yearsNum,
        primaryCrops: pCrops,
        secondaryCrops: sCrops,
        agriculturalProducts: agProducts,
        farmingMethods: farmingMethods.slice(0, 12),
        expectedHarvestPeriods: expectedHarvestPeriods.slice(0, 12),
        vehicleType: vehicleType.trim().slice(0, 80),
        riderAvailable,
        profileCompletion: completion,
        updatedAt: serverTimestamp(),
      });

      if (isFarmRole) {
        const farmPayload = {
          ownerId: firebaseUser.uid,
          farmName: (farmName.trim() || `${displayName.trim()}'s Farm`).slice(0, 140),
          description: bio.trim().slice(0, 2000),
          locationText: (
            farmLocationText.trim() ||
            [barangay.trim(), municipality, province].filter(Boolean).join(', ')
          ).slice(0, 240),
          municipality,
          barangay: barangay.trim().slice(0, 100),
          province,
          farmSize: rawSize,
          sizeUnit,
          landOwnership: landTenure.slice(0, 80),
          yearsExperience: yearsNum,
          primaryActivities: primaryActivities.slice(0, 16),
          primaryCrops: pCrops,
          secondaryCrops: sCrops,
          agriculturalProducts: agProducts,
          farmingMethods: farmingMethods.slice(0, 12),
          expectedHarvestPeriods: expectedHarvestPeriods.slice(0, 12),
          productionInfo: productionInfo.trim().slice(0, 1200),
          coverMediaId: publicProfile.coverMediaId || '',
          galleryIds: (publicProfile.farmGalleryIds || []).slice(0, 12),
          updatedAt: serverTimestamp(),
        };

        if (farmExists) {
          await updateDoc(doc(db, 'farms', farmId), farmPayload);
        } else {
          await setDoc(doc(db, 'farms', farmId), {
            ...farmPayload,
            createdAt: serverTimestamp(),
          });
          setFarmExists(true);
        }
      }

      await refreshProfiles();
      setStatusMsg('Profile and digital farm details saved successfully.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save profile.');
      handleFirestoreError(err, OperationType.UPDATE, `publicProfiles/${firebaseUser.uid}`);
    } finally {
      setSaving(false);
    }
  };

  const handlePhotoUpload = async (
    file: File | undefined,
    target: 'avatar' | 'cover' | 'farm',
    replaceMediaId?: string
  ) => {
    if (!file) return;
    setUploading(replaceMediaId ? `replace:${replaceMediaId}` : target);
    setUploadProgress(5);
    setErrorMsg(null);
    setStatusMsg(null);

    try {
      const mediaId = await uploadMediaAsset(
        firebaseUser.uid,
        file,
        target,
        farmName || displayName,
        (pct) => setUploadProgress(pct)
      );

      if (target === 'avatar') {
        const oldId = publicProfile.avatarMediaId;
        await updateDoc(doc(db, 'publicProfiles', firebaseUser.uid), {
          avatarMediaId: mediaId,
          updatedAt: serverTimestamp(),
        });
        if (oldId) {
          deleteMediaAsset(oldId).catch(() => {});
        }
      } else if (target === 'cover') {
        const oldId = publicProfile.coverMediaId;
        await updateDoc(doc(db, 'publicProfiles', firebaseUser.uid), {
          coverMediaId: mediaId,
          updatedAt: serverTimestamp(),
        });
        if (farmExists) {
          await updateDoc(doc(db, 'farms', farmId), {
            coverMediaId: mediaId,
            updatedAt: serverTimestamp(),
          });
        }
        if (oldId) {
          deleteMediaAsset(oldId).catch(() => {});
        }
      } else {
        const current = publicProfile.farmGalleryIds || [];
        let nextGallery: string[];
        if (replaceMediaId) {
          nextGallery = current.map((id) => (id === replaceMediaId ? mediaId : id));
        } else {
          if (current.length >= 12) {
            throw new Error('Gallery limit reached (12 photos). Remove or replace a photo first.');
          }
          nextGallery = [...current, mediaId];
        }
        await updateDoc(doc(db, 'publicProfiles', firebaseUser.uid), {
          farmGalleryIds: nextGallery,
          updatedAt: serverTimestamp(),
        });
        if (farmExists) {
          await updateDoc(doc(db, 'farms', farmId), {
            galleryIds: nextGallery,
            updatedAt: serverTimestamp(),
          });
        }
        if (replaceMediaId) {
          deleteMediaAsset(replaceMediaId).catch(() => {});
        }
      }

      await refreshProfiles();
      setStatusMsg(replaceMediaId ? 'Photo replaced successfully.' : 'Photo uploaded successfully.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Photo upload failed.');
    } finally {
      setUploading(null);
      setUploadProgress(0);
    }
  };

  const handleRemoveGalleryPhoto = async (mediaId: string) => {
    setUploading(`remove:${mediaId}`);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const nextGallery = (publicProfile.farmGalleryIds || []).filter((id) => id !== mediaId);
      await updateDoc(doc(db, 'publicProfiles', firebaseUser.uid), {
        farmGalleryIds: nextGallery,
        updatedAt: serverTimestamp(),
      });
      if (farmExists) {
        await updateDoc(doc(db, 'farms', farmId), {
          galleryIds: nextGallery,
          updatedAt: serverTimestamp(),
        });
      }
      await deleteMediaAsset(mediaId).catch(() => {});
      await refreshProfiles();
      setStatusMsg('Photo removed from gallery.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not remove photo.');
    } finally {
      setUploading(null);
    }
  };

  const handleSubmitVerification = async () => {
    if (!barangay.trim() || !municipality.trim()) {
      setErrorMsg('Please complete your municipality and barangay before applying.');
      return;
    }
    setSubmittingVer(true);
    setErrorMsg(null);
    setStatusMsg(null);

    try {
      const farmingSummary = [
        farmSize ? `${farmSize} ${sizeUnit}` : '',
        landTenure,
        farmingYears ? `${farmingYears} yrs experience` : '',
      ]
        .filter(Boolean)
        .join(' · ')
        .slice(0, 800);

      const cropSummary = [primaryCrops, secondaryCrops].filter(Boolean).join(', ').slice(0, 600);

      const payload = {
        applicantName: displayName.trim().slice(0, 120),
        farmName: farmName.trim().slice(0, 140),
        municipality,
        barangay: barangay.trim().slice(0, 100),
        province,
        applicationStatus: 'pending_review' as const,
        applicantNotes:
          applicantNotes.trim().slice(0, 1000) ||
          'Submitting farm profile details for manual administrator verification review.',
        farmingSummary,
        cropSummary,
        submittedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      if (verificationDoc) {
        await updateDoc(doc(db, 'farmerVerifications', verId), payload);
      } else {
        await setDoc(doc(db, 'farmerVerifications', verId), {
          userId: firebaseUser.uid,
          ...payload,
        });
      }

      await updateDoc(doc(db, 'publicProfiles', firebaseUser.uid), {
        verificationStatus: 'pending_review',
        verificationNote: payload.applicantNotes.slice(0, 600),
        updatedAt: serverTimestamp(),
      });

      const refreshed = await getDoc(doc(db, 'farmerVerifications', verId));
      if (refreshed.exists()) {
        setVerificationDoc({
          id: refreshed.id,
          ...(refreshed.data() as Omit<FarmerVerification, 'id'>),
        });
      }

      await refreshProfiles();
      setStatusMsg('Verification application submitted for administrator review.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to submit verification application.');
      try {
        handleFirestoreError(err, OperationType.WRITE, `farmerVerifications/${verId}`);
      } catch {
        // Error context logged; already surfaced to user via errorMsg.
      }
    } finally {
      setSubmittingVer(false);
    }
  };

  const normalizedVerStatus = normalizeVerificationStatus(
    verificationDoc?.applicationStatus || publicProfile.verificationStatus
  );
  const canSubmitVer =
    normalizedVerStatus === 'not_applied' ||
    normalizedVerStatus === 'info_required' ||
    normalizedVerStatus === 'rejected';
  const completionDetails = getProfileCompletionDetails({
    displayName,
    farmName,
    bio,
    municipality,
    barangay,
    farmSizeHa: sizeUnit === 'sqm' ? (Number(farmSize) || 0) / 10000 : Number(farmSize) || 0,
    landTenure,
    primaryCrops: splitList(primaryCrops, 16),
    farmingMethods,
    expectedHarvestPeriods,
    farmingYears: farmingYears !== '' ? Number(farmingYears) : undefined,
    avatarMediaId: publicProfile.avatarMediaId,
    role,
  });

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-[#E0E5DC] pb-5 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-[#142119]">
            Farm Profile &amp; Account Settings
          </h1>
          <p className="mt-1 text-sm text-[#4E5D53]">
            {ROLE_META[publicProfile.role]?.label} · Profile completion:{' '}
            <span className="font-mono font-semibold text-[#142119] tabular-nums">
              {completionDetails.percent}%
            </span>{' '}
            · Account status:{' '}
            <span className="capitalize text-[#14532D]">
              {privateProfile.accountStatus || 'active'}
            </span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <VerificationText status={normalizedVerStatus} />
          {onViewPublicProfile && (
            <button
              type="button"
              onClick={() => onViewPublicProfile(firebaseUser.uid)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E0E5DC] bg-white px-3.5 py-2 text-xs font-medium text-[#14532D] hover:bg-[#ECFDF3] whitespace-nowrap"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              View Public Profile
            </button>
          )}
        </div>
      </div>

      {/* Feedback Banner */}
      {statusMsg && (
        <div className="rounded-xl border border-[#14532D]/20 bg-[#ECFDF3] px-4 py-3 text-sm font-medium text-[#14532D]">
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div className="rounded-xl border border-[#9B2C2C]/20 bg-[#FFF5F5] px-4 py-3 text-sm font-medium text-[#9B2C2C]">
          {errorMsg}
        </div>
      )}

      {/* Cover & Avatar Photos */}
      <div ref={photosRef} className="overflow-hidden rounded-2xl border border-[#E0E5DC] bg-white">
        <div className="relative">
          <ResilientImage
            mediaId={publicProfile.coverMediaId}
            alt="Farm cover photo"
            aspectClass="h-44 sm:h-52 w-full"
          />
          <label className="absolute right-4 bottom-4 inline-flex cursor-pointer items-center gap-2 rounded-lg bg-white/95 px-3 py-2 text-xs font-medium text-[#142119] shadow-sm hover:bg-white">
            <Upload className="h-3.5 w-3.5 text-[#14532D]" />
            {uploading === 'cover'
              ? `Uploading ${uploadProgress}%`
              : publicProfile.coverMediaId
              ? 'Replace cover'
              : 'Upload cover'}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => handlePhotoUpload(e.target.files?.[0], 'cover')}
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-5 px-6 py-5">
          <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-[#E0E5DC] bg-[#ECFDF3]">
            <ResilientImage
              mediaId={publicProfile.avatarMediaId}
              alt={publicProfile.displayName}
              aspectClass="h-20 w-20"
            />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-lg font-semibold text-[#142119]">
              {farmName || publicProfile.displayName}
            </h2>
            <p className="text-xs text-[#4E5D53]">
              {[barangay, municipality, province].filter(Boolean).join(', ')}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-4">
              <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-[#14532D] hover:underline">
                <Camera className="h-3.5 w-3.5" />
                {uploading === 'avatar'
                  ? `Uploading ${uploadProgress}%`
                  : publicProfile.avatarMediaId
                  ? 'Replace profile photo'
                  : 'Upload profile photo'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => handlePhotoUpload(e.target.files?.[0], 'avatar')}
                />
              </label>
            </div>
          </div>
        </div>
      </div>

      {/* Main Editable Profile & Digital Farm Form */}
      <form onSubmit={handleSave} className="space-y-6">
        {/* Personal Info */}
        <div ref={personalRef} className="space-y-5 rounded-2xl border border-[#E0E5DC] bg-white p-6">
          <h3 className="text-lg font-semibold text-[#142119]">Personal Information</h3>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <label className="block lg:col-span-2">
              <span className="text-xs font-medium text-[#142119]">Full name / Organization *</span>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#142119]">Account role</span>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className="mt-1.5 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
              >
                {(Object.keys(ROLE_META) as UserRole[]).map((r) => (
                  <option key={r} value={r}>{ROLE_META[r].label}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#142119]">Preferred language</span>
              <select
                value={preferredLanguage}
                onChange={(e) => setPreferredLanguage(e.target.value as PreferredLanguage)}
                className="mt-1.5 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
              >
                <option value="en">English</option>
                <option value="fil">Filipino / Tagalog</option>
              </select>
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <label className="block">
              <span className="text-xs font-medium text-[#142119]">Province</span>
              <select
                value={province}
                onChange={(e) => setProvince(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
              >
                {PROVINCES.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#142119]">Municipality / City</span>
              {province === 'Marinduque' ? (
                <select
                  value={municipality}
                  onChange={(e) => setMunicipality(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
                >
                  {MARINDUQUE_MUNICIPALITIES.map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  value={municipality}
                  onChange={(e) => setMunicipality(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
                />
              )}
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#142119]">Barangay</span>
              <input
                type="text"
                value={barangay}
                onChange={(e) => setBarangay(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
              />
            </label>
          </div>

          <div className="grid gap-4 border-t border-[#E0E5DC] pt-4 sm:grid-cols-2">
            <label className="block">
              <span className="text-xs font-medium text-[#142119]">Private mobile number</span>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="09XX XXX XXXX"
                className="mt-1.5 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#142119]">Private street address</span>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
              />
            </label>
            <label className="flex items-center gap-2 text-xs text-[#4E5D53]">
              <input
                type="checkbox"
                checked={privacyPublicPhone}
                onChange={(e) => setPrivacyPublicPhone(e.target.checked)}
                className="h-4 w-4 accent-[#14532D]"
              />
              Allow confirmed order partners to request contact details
            </label>
            <label className="flex items-center gap-2 text-xs text-[#4E5D53]">
              <input
                type="checkbox"
                checked={privacyPublicLocation}
                onChange={(e) => setPrivacyPublicLocation(e.target.checked)}
                className="h-4 w-4 accent-[#14532D]"
              />
              Display barangay and municipality on public farmer profile
            </label>
          </div>
        </div>

        {/* Digital Farm Profile */}
        {isFarmRole && (
          <div ref={farmRef} className="space-y-5 rounded-2xl border border-[#E0E5DC] bg-white p-6">
            <div>
              <h3 className="text-lg font-semibold text-[#142119]">Digital Farm Profile</h3>
              <p className="mt-0.5 text-xs text-[#4E5D53]">
                Stored in your dedicated farm record so buyers can understand your operations.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="text-xs font-medium text-[#142119]">Farm / Storefront name</span>
                <input
                  type="text"
                  value={farmName}
                  onChange={(e) => setFarmName(e.target.value)}
                  placeholder="e.g. Gasan Integrated Coconut Farm"
                  className="mt-1.5 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-[#142119]">Farm location / Sitio description</span>
                <input
                  type="text"
                  value={farmLocationText}
                  onChange={(e) => setFarmLocationText(e.target.value)}
                  placeholder="e.g. Sitio Riverside, near Barangay Hall"
                  className="mt-1.5 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
                />
              </label>
            </div>

            <label className="block">
              <span className="text-xs font-medium text-[#142119]">About your farm</span>
              <textarea
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Share your farm story, soil/water setup, and buyer coordination details..."
                className="mt-1.5 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
              />
            </label>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <label className="block">
                <span className="text-xs font-medium text-[#142119]">Farm size</span>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  value={farmSize}
                  onChange={(e) => setFarmSize(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm tabular-nums"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-[#142119]">Size unit</span>
                <select
                  value={sizeUnit}
                  onChange={(e) => setSizeUnit(e.target.value as FarmSizeUnit)}
                  className="mt-1.5 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
                >
                  <option value="hectares">Hectares (ha)</option>
                  <option value="sqm">Square meters (sqm)</option>
                </select>
              </label>
              <label className="block">
                <span className="text-xs font-medium text-[#142119]">Land ownership / arrangement</span>
                <select
                  value={landTenure}
                  onChange={(e) => setLandTenure(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
                >
                  {LAND_OWNERSHIP_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>{opt}</option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="text-xs font-medium text-[#142119]">Years of experience</span>
                <input
                  type="number"
                  min="0"
                  max="120"
                  value={farmingYears}
                  onChange={(e) => setFarmingYears(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm tabular-nums"
                />
              </label>
            </div>

            <div>
              <span className="text-xs font-medium text-[#142119]">Primary agricultural activities</span>
              <div className="mt-2 grid gap-2 sm:grid-cols-3">
                {AGRICULTURAL_ACTIVITY_OPTIONS.map((act) => {
                  const checked = primaryActivities.includes(act);
                  return (
                    <label
                      key={act}
                      className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-xs ${
                        checked
                          ? 'border-[#14532D] bg-[#ECFDF3] text-[#14532D]'
                          : 'border-[#E0E5DC] bg-white text-[#4E5D53]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleItem(primaryActivities, act, setPrimaryActivities)}
                        className="h-3.5 w-3.5 accent-[#14532D]"
                      />
                      <span>{act}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <label className="block">
              <span className="text-xs font-medium text-[#142119]">Production capacity / notes (optional)</span>
              <textarea
                rows={2}
                value={productionInfo}
                onChange={(e) => setProductionInfo(e.target.value)}
                placeholder="e.g. Harvests coconut every 45 days; accepts bulk pickup orders..."
                className="mt-1.5 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
              />
            </label>
          </div>
        )}

        {/* Crops & Methods */}
        {isFarmRole && (
          <div ref={cropsRef} className="space-y-5 rounded-2xl border border-[#E0E5DC] bg-white p-6">
            <h3 className="text-lg font-semibold text-[#142119]">Crops, Products &amp; Farming Methods</h3>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="text-xs font-medium text-[#142119]">Primary crops (comma-separated)</span>
                <input
                  type="text"
                  value={primaryCrops}
                  onChange={(e) => setPrimaryCrops(e.target.value)}
                  placeholder="Coconut, Saba Banana, Palay"
                  className="mt-1.5 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-[#142119]">Secondary / intercrops (comma-separated)</span>
                <input
                  type="text"
                  value={secondaryCrops}
                  onChange={(e) => setSecondaryCrops(e.target.value)}
                  placeholder="Ginger, Ube, Kamote, Eggplant"
                  className="mt-1.5 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
                />
              </label>
            </div>

            <label className="block">
              <span className="text-xs font-medium text-[#142119]">Agricultural products (comma-separated)</span>
              <input
                type="text"
                value={agriculturalProducts}
                onChange={(e) => setAgriculturalProducts(e.target.value)}
                placeholder="Fresh coconut, Buko, Virgin coconut oil, Native eggs"
                className="mt-1.5 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
              />
            </label>

            <div>
              <span className="text-xs font-medium text-[#142119]">Farming methods</span>
              <div className="mt-2 grid gap-2 sm:grid-cols-3">
                {FARMING_METHOD_OPTIONS.map((m) => {
                  const checked = farmingMethods.includes(m);
                  return (
                    <label
                      key={m}
                      className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-xs ${
                        checked
                          ? 'border-[#14532D] bg-[#ECFDF3] text-[#14532D]'
                          : 'border-[#E0E5DC] bg-white text-[#4E5D53]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleItem(farmingMethods, m, setFarmingMethods)}
                        className="h-3.5 w-3.5 accent-[#14532D]"
                      />
                      <span>{m}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div>
              <span className="text-xs font-medium text-[#142119]">Expected harvest periods</span>
              <div className="mt-2 grid gap-2 sm:grid-cols-3">
                {HARVEST_PERIOD_OPTIONS.map((p) => {
                  const checked = expectedHarvestPeriods.includes(p);
                  return (
                    <label
                      key={p}
                      className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-xs ${
                        checked
                          ? 'border-[#14532D] bg-[#ECFDF3] text-[#14532D]'
                          : 'border-[#E0E5DC] bg-white text-[#4E5D53]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          toggleItem(expectedHarvestPeriods, p, setExpectedHarvestPeriods)
                        }
                        className="h-3.5 w-3.5 accent-[#14532D]"
                      />
                      <span>{p}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {role === 'rider' && (
          <div className="grid gap-4 rounded-2xl border border-[#E0E5DC] bg-white p-6 sm:grid-cols-2">
            <label className="block">
              <span className="text-xs font-medium text-[#142119]">Vehicle type</span>
              <input
                type="text"
                value={vehicleType}
                onChange={(e) => setVehicleType(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
              />
            </label>
            <label className="flex items-center gap-2 pt-6 text-sm text-[#142119]">
              <input
                type="checkbox"
                checked={riderAvailable}
                onChange={(e) => setRiderAvailable(e.target.checked)}
                className="h-4 w-4 accent-[#14532D]"
              />
              Available to accept delivery requests
            </label>
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-[#14532D] px-6 py-2.5 text-sm font-medium text-white hover:bg-[#0F3F22] disabled:opacity-60"
          >
            {saving ? 'Saving changes...' : 'Save Profile & Farm Details'}
          </button>
        </div>
      </form>

      {/* Farm Photo Gallery (Upload, Preview, Replace, Remove) */}
      <div className="rounded-2xl border border-[#E0E5DC] bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-lg font-semibold text-[#142119]">Farm photo gallery</h3>
            <p className="text-xs text-[#4E5D53]">
              Upload, replace, or remove up to 12 farm and harvest photos (JPEG/PNG/WebP, compressed
              automatically).
            </p>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#E0E5DC] px-4 py-2 text-xs font-medium text-[#142119] hover:bg-[#FAFAF5]">
            <Upload className="h-3.5 w-3.5 text-[#14532D]" />
            {uploading === 'farm' ? `Uploading ${uploadProgress}%` : 'Add farm photo'}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => handlePhotoUpload(e.target.files?.[0], 'farm')}
            />
          </label>
        </div>

        {!publicProfile.farmGalleryIds?.length ? (
          <p className="mt-4 text-sm text-[#4E5D53]">
            No farm gallery photos uploaded yet. Clear field and harvest photos build trust with
            local buyers.
          </p>
        ) : (
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {publicProfile.farmGalleryIds.map((id) => (
              <div
                key={id}
                className="overflow-hidden rounded-xl border border-[#E0E5DC] bg-[#FAFAF5]"
              >
                <ResilientImage mediaId={id} alt="Farm gallery photograph" aspectClass="aspect-[4/3]" />
                <div className="flex items-center justify-between gap-2 px-3 py-2">
                  <label className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-medium text-[#14532D] hover:underline">
                    <RefreshCw className="h-3 w-3" />
                    {uploading === `replace:${id}` ? `${uploadProgress}%` : 'Replace'}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) => handlePhotoUpload(e.target.files?.[0], 'farm', id)}
                    />
                  </label>
                  <button
                    type="button"
                    disabled={uploading === `remove:${id}`}
                    onClick={() => handleRemoveGalleryPhoto(id)}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#9B2C2C] hover:underline disabled:opacity-50"
                  >
                    <Trash2 className="h-3 w-3" />
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Farmer Verification System */}
      <div ref={verificationRef} className="rounded-2xl border border-[#E0E5DC] bg-white p-6">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#14532D]" />
          <div className="flex-1 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-lg font-semibold text-[#142119]">Farmer Verification</h3>
              <span className="font-mono text-xs font-semibold text-[#142119]">
                {VERIFICATION_STATUS_META[normalizedVerStatus].label}
              </span>
            </div>

            <p className="text-sm text-[#4E5D53]">
              {VERIFICATION_STATUS_META[normalizedVerStatus].description} AgriGo never labels
              accounts verified automatically or claims government accreditation.
            </p>

            {verificationDoc?.reviewedAt && (
              <div className="rounded-xl border border-[#E0E5DC] bg-[#FAFAF5] p-4 text-xs text-[#4E5D53]">
                <p>
                  Last reviewed:{' '}
                  <strong className="text-[#142119]">{formatDate(verificationDoc.reviewedAt)}</strong>
                </p>
                {verificationDoc.reviewNotes && (
                  <p className="mt-1 text-[#142119]">
                    Admin notes: {verificationDoc.reviewNotes}
                  </p>
                )}
                {verificationDoc.requestedInfo && (
                  <p className="mt-1 font-medium text-[#9A3412]">
                    Requested info: {verificationDoc.requestedInfo}
                  </p>
                )}
              </div>
            )}

            {canSubmitVer && (
              <div className="space-y-3">
                <label className="block">
                  <span className="text-xs font-medium text-[#142119]">
                    Application notes (describe your farm, location, or cooperative affiliation)
                  </span>
                  <textarea
                    rows={3}
                    value={applicantNotes}
                    onChange={(e) => setApplicantNotes(e.target.value)}
                    placeholder="Share helpful details for our manual review team..."
                    className="mt-1.5 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
                  />
                </label>
                <button
                  type="button"
                  disabled={submittingVer}
                  onClick={handleSubmitVerification}
                  className="rounded-lg bg-[#14532D] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#0F3F22] disabled:opacity-60"
                >
                  {submittingVer
                    ? 'Submitting...'
                    : normalizedVerStatus === 'info_required'
                    ? 'Resubmit Updated Application'
                    : normalizedVerStatus === 'rejected'
                    ? 'Reapply for Verification'
                    : 'Submit Verification Application'}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Private Saved Delivery Addresses */}
      <SavedAddressesPanel />
    </div>
  );
};
