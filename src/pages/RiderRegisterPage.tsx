import React, { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, ShieldAlert, Upload } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { MARINDUQUE_MUNICIPALITIES } from '../lib/constants';
import { compressImageFile } from '../lib/media';
import { fetchMyRiderState, submitRiderApplication } from '../lib/logisticsApi';
import type { RiderApplication, RiderProfile, VehicleCategory } from '../lib/types';
import { EmptyState } from '../components/ui/Primitives';

const VEHICLE_OPTIONS: { id: VehicleCategory; label: string }[] = [
  { id: 'motorcycle', label: 'Motorcycle' },
  { id: 'tricycle', label: 'Tricycle' },
  { id: 'bicycle', label: 'Bicycle' },
  { id: 'multicab', label: 'Multicab' },
  { id: 'pickup', label: 'Pickup' },
  { id: 'van', label: 'Van' },
  { id: 'other', label: 'Other Approved Vehicle' },
];

export const RiderRegisterPage: React.FC<{ onNavigate: (path: string) => void }> = ({ onNavigate }) => {
  const { firebaseUser, publicProfile, privateProfile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [application, setApplication] = useState<RiderApplication | null>(null);
  const [profile, setProfile] = useState<RiderProfile | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const [fullName, setFullName] = useState('');
  const [contactNumber, setContactNumber] = useState('');
  const [email, setEmail] = useState('');
  const [municipality, setMunicipality] = useState('Boac');
  const [completeAddress, setCompleteAddress] = useState('');
  const [vehicleType, setVehicleType] = useState<VehicleCategory>('motorcycle');
  const [vehicleDescription, setVehicleDescription] = useState('');
  const [vehicleRegistration, setVehicleRegistration] = useState('');
  const [profilePhotoDataUrl, setProfilePhotoDataUrl] = useState('');
  const [validIdDataUrl, setValidIdDataUrl] = useState('');
  const [additionalDocDataUrl, setAdditionalDocDataUrl] = useState('');

  const loadState = async () => {
    if (!firebaseUser) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const state = await fetchMyRiderState();
      setApplication(state.application);
      setProfile(state.profile);
      if (state.application) {
        setFullName(state.application.fullName || '');
        setContactNumber(state.application.contactNumber || '');
        setEmail(state.application.email || firebaseUser.email || '');
        setMunicipality(state.application.municipality || 'Boac');
        setCompleteAddress(state.application.completeAddress || '');
        setVehicleType(state.application.vehicleType || 'motorcycle');
        setVehicleDescription(state.application.vehicleDescription || '');
        setVehicleRegistration(state.application.vehicleRegistration || '');
        setProfilePhotoDataUrl(state.application.profilePhotoDataUrl || '');
        setValidIdDataUrl(state.application.validIdDataUrl || '');
        setAdditionalDocDataUrl(state.application.additionalDocDataUrl || '');
      } else {
        setFullName(publicProfile?.displayName || firebaseUser.displayName || '');
        setContactNumber(privateProfile?.phone || '');
        setEmail(firebaseUser.email || '');
        setMunicipality(publicProfile?.municipality || 'Boac');
        setCompleteAddress(privateProfile?.address || '');
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Unable to load rider application status.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadState();
  }, [firebaseUser?.uid]);

  const handleImagePick = async (
    file: File | undefined,
    setter: (url: string) => void
  ) => {
    if (!file) return;
    setErr(null);
    try {
      const res = await compressImageFile(file, 960, 0.72);
      setter(res.dataUrl);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Unable to process image.');
    }
  };

  const handleSubmit = async (action: 'draft' | 'submit') => {
    setErr(null);
    setMsg(null);
    setSaving(true);
    try {
      const result = await submitRiderApplication({
        action,
        fullName,
        contactNumber,
        email,
        municipality,
        completeAddress,
        vehicleType,
        vehicleDescription,
        vehicleRegistration,
        profilePhotoDataUrl,
        validIdDataUrl,
        additionalDocDataUrl,
      });
      setMsg(
        result.status === 'draft'
          ? 'Rider application draft saved privately.'
          : 'Application submitted for administrator review. You will be notified once reviewed.'
      );
      await loadState();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Unable to save application.');
    } finally {
      setSaving(false);
    }
  };

  if (!firebaseUser) {
    return (
      <div className="mx-auto max-w-[850px] px-5 py-16">
        <EmptyState
          title="Sign in to apply as an AgriGo Rider"
          description="Delivery rider applications require a verified account so private ID documents and earnings remain protected."
          actionLabel="Sign in"
          onAction={() => onNavigate('/login')}
        />
      </div>
    );
  }

  const locked = application?.status === 'approved' || application?.status === 'suspended';

  return (
    <div className="mx-auto max-w-[920px] space-y-6 px-5 py-10 sm:px-6">
      <div className="border-b border-[#E0E5DC] pb-5">
        <button
          type="button"
          onClick={() => onNavigate('/rider/dashboard')}
          className="mb-3 inline-flex items-center gap-1.5 text-xs font-medium text-[#14532D] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Go to Rider Dashboard
        </button>
        <p className="text-xs text-[#4E5D53]">Marinduque Logistics Network · Admin-Verified Onboarding</p>
        <h1 className="mt-0.5 text-3xl font-semibold tracking-tight text-[#142119]">
          Delivery Rider Registration
        </h1>
      </div>

      {loading ? (
        <div className="h-48 animate-pulse rounded-2xl bg-[#ECFDF3]" />
      ) : (
        <>
          {application && (
            <div className="rounded-2xl border border-[#E0E5DC] bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs text-[#4E5D53]">Current Application Status</p>
                  <p className="mt-0.5 text-lg font-semibold capitalize text-[#14532D]">
                    {application.status.replace(/_/g, ' ')}
                    {profile?.availabilityStatus ? ` · Availability: ${profile.availabilityStatus}` : ''}
                  </p>
                </div>
                {application.status === 'approved' && (
                  <button
                    type="button"
                    onClick={() => onNavigate('/rider/dashboard')}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#14532D] px-4 py-2 text-xs font-medium text-white"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Open Rider Dashboard
                  </button>
                )}
              </div>
              {application.reviewNotes && (
                <p className="mt-3 rounded-lg bg-[#FAFAF5] px-3 py-2 text-xs text-[#4E5D53]">
                  Admin note: {application.reviewNotes}
                </p>
              )}
            </div>
          )}

          {err && (
            <div className="rounded-xl border border-[#9B2C2C]/30 bg-[#FFF5F5] px-4 py-3 text-sm text-[#9B2C2C]">
              {err}
            </div>
          )}
          {msg && (
            <div className="rounded-xl border border-[#22C55E]/40 bg-[#ECFDF3] px-4 py-3 text-sm text-[#14532D]">
              {msg}
            </div>
          )}

          <div className="flex gap-2.5 rounded-xl border border-[#EAB308]/40 bg-[#FEFCE8] p-4 text-xs leading-relaxed text-[#713F12]">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]" />
            <span>
              Riders are never verified automatically. Identification and registration documents are
              stored privately and visible strictly to you and AgriGo administrators during review.
            </span>
          </div>

          <div className="space-y-6 rounded-2xl border border-[#E0E5DC] bg-white p-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="text-xs font-medium text-[#142119]">Full name *</span>
                <input
                  type="text"
                  disabled={locked}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm disabled:bg-[#FAFAF5]"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-[#142119]">Contact number *</span>
                <input
                  type="tel"
                  disabled={locked}
                  value={contactNumber}
                  onChange={(e) => setContactNumber(e.target.value)}
                  placeholder="09XX XXX XXXX"
                  className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm disabled:bg-[#FAFAF5]"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-[#142119]">Email address *</span>
                <input
                  type="email"
                  disabled
                  value={email}
                  className="mt-1 w-full rounded-lg border border-[#E0E5DC] bg-[#FAFAF5] px-3 py-2 text-sm text-[#4E5D53]"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-[#142119]">Current municipality *</span>
                <select
                  disabled={locked}
                  value={municipality}
                  onChange={(e) => setMunicipality(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm disabled:bg-[#FAFAF5]"
                >
                  {MARINDUQUE_MUNICIPALITIES.map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </label>
              <label className="block sm:col-span-2">
                <span className="text-xs font-medium text-[#142119]">Complete address *</span>
                <input
                  type="text"
                  disabled={locked}
                  value={completeAddress}
                  onChange={(e) => setCompleteAddress(e.target.value)}
                  placeholder="Barangay, street, purok, landmark"
                  className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm disabled:bg-[#FAFAF5]"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-[#142119]">Vehicle category *</span>
                <select
                  disabled={locked}
                  value={vehicleType}
                  onChange={(e) => setVehicleType(e.target.value as VehicleCategory)}
                  className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm disabled:bg-[#FAFAF5]"
                >
                  {VEHICLE_OPTIONS.map((v) => (
                    <option key={v.id} value={v.id}>{v.label}</option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="text-xs font-medium text-[#142119]">Vehicle registration / plate (if applicable)</span>
                <input
                  type="text"
                  disabled={locked}
                  value={vehicleRegistration}
                  onChange={(e) => setVehicleRegistration(e.target.value)}
                  placeholder="e.g. Plate no. or OR/CR ref"
                  className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm disabled:bg-[#FAFAF5]"
                />
              </label>
              <label className="block sm:col-span-2">
                <span className="text-xs font-medium text-[#142119]">Vehicle description *</span>
                <input
                  type="text"
                  disabled={locked}
                  value={vehicleDescription}
                  onChange={(e) => setVehicleDescription(e.target.value)}
                  placeholder="e.g. 2022 Honda TMX 125 with insulated cargo crate"
                  className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm disabled:bg-[#FAFAF5]"
                />
              </label>
            </div>

            {/* Private document uploads */}
            <div className="grid gap-4 border-t border-[#E0E5DC] pt-5 sm:grid-cols-3">
              <label className="block rounded-xl border border-dashed border-[#E0E5DC] p-4 text-xs cursor-pointer hover:bg-[#FAFAF5]">
                <span className="font-semibold text-[#142119]">Profile photograph</span>
                <span className="mt-1 flex items-center gap-1.5 text-[#4E5D53]">
                  <Upload className="h-3.5 w-3.5 text-[#14532D]" />
                  {profilePhotoDataUrl ? 'Uploaded (click to replace)' : 'Upload JPEG/PNG/WebP'}
                </span>
                <input
                  type="file"
                  disabled={locked}
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => handleImagePick(e.target.files?.[0], setProfilePhotoDataUrl)}
                />
                {profilePhotoDataUrl && (
                  <img src={profilePhotoDataUrl} alt="Profile preview" className="mt-3 h-20 w-20 rounded-lg object-cover border border-[#E0E5DC]" />
                )}
              </label>

              <label className="block rounded-xl border border-dashed border-[#E0E5DC] p-4 text-xs cursor-pointer hover:bg-[#FAFAF5]">
                <span className="font-semibold text-[#142119]">Valid ID document *</span>
                <span className="mt-1 flex items-center gap-1.5 text-[#4E5D53]">
                  <Upload className="h-3.5 w-3.5 text-[#14532D]" />
                  {validIdDataUrl ? 'Uploaded (private)' : 'Driver license / Gov ID'}
                </span>
                <input
                  type="file"
                  disabled={locked}
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => handleImagePick(e.target.files?.[0], setValidIdDataUrl)}
                />
                {validIdDataUrl && (
                  <img src={validIdDataUrl} alt="ID uploaded privately" className="mt-3 h-20 w-full rounded-lg object-cover border border-[#E0E5DC]" />
                )}
              </label>

              <label className="block rounded-xl border border-dashed border-[#E0E5DC] p-4 text-xs cursor-pointer hover:bg-[#FAFAF5]">
                <span className="font-semibold text-[#142119]">Additional document (optional)</span>
                <span className="mt-1 flex items-center gap-1.5 text-[#4E5D53]">
                  <Upload className="h-3.5 w-3.5 text-[#14532D]" />
                  {additionalDocDataUrl ? 'Uploaded (private)' : 'OR/CR / Barangay clearance'}
                </span>
                <input
                  type="file"
                  disabled={locked}
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => handleImagePick(e.target.files?.[0], setAdditionalDocDataUrl)}
                />
                {additionalDocDataUrl && (
                  <img src={additionalDocDataUrl} alt="Additional verification doc" className="mt-3 h-20 w-full rounded-lg object-cover border border-[#E0E5DC]" />
                )}
              </label>
            </div>

            {!locked && (
              <div className="flex flex-wrap justify-end gap-3 border-t border-[#E0E5DC] pt-4">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSubmit('draft')}
                  className="rounded-lg border border-[#E0E5DC] px-4 py-2.5 text-sm font-medium text-[#142119] hover:bg-[#FAFAF5] disabled:opacity-50"
                >
                  Save Draft
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSubmit('submit')}
                  className="rounded-lg bg-[#14532D] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#0F3F22] disabled:opacity-50"
                >
                  {saving ? 'Submitting...' : 'Submit for Review'}
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};
