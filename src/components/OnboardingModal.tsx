import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Camera, Check, Sprout } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  AGRICULTURAL_ACTIVITY_OPTIONS,
  FARMING_METHOD_OPTIONS,
  HARVEST_PERIOD_OPTIONS,
  LAND_OWNERSHIP_OPTIONS,
  MARINDUQUE_MUNICIPALITIES,
  PROVINCES,
  ROLE_META,
} from '../lib/constants';
import { uploadMediaAsset } from '../lib/media';
import type { FarmSizeUnit, PreferredLanguage, UserRole } from '../lib/types';
import { Modal, ResilientImage } from './ui/Primitives';

const STEPS = [
  { id: 1, label: 'Personal Info' },
  { id: 2, label: 'Farm Info' },
  { id: 3, label: 'Crops & Methods' },
];

export const OnboardingModal: React.FC<{ open: boolean }> = ({ open }) => {
  const { firebaseUser, completeOnboarding, logOut } = useAuth();
  const [step, setStep] = useState(1);

  // Personal
  const [role, setRole] = useState<UserRole>('farmer');
  const [displayName, setDisplayName] = useState(firebaseUser?.displayName || '');
  const [phone, setPhone] = useState('');
  const [province, setProvince] = useState('Marinduque');
  const [municipality, setMunicipality] = useState('Boac');
  const [barangay, setBarangay] = useState('');
  const [preferredLanguage, setPreferredLanguage] = useState<PreferredLanguage>('en');
  const [avatarMediaId, setAvatarMediaId] = useState<string>('');
  const [uploadPct, setUploadPct] = useState<number | null>(null);

  // Farm
  const [farmName, setFarmName] = useState('');
  const [bio, setBio] = useState('');
  const [farmLocation, setFarmLocation] = useState('');
  const [farmSize, setFarmSize] = useState('');
  const [sizeUnit, setSizeUnit] = useState<FarmSizeUnit>('hectares');
  const [landTenure, setLandTenure] = useState<string>('Owned');
  const [farmingYears, setFarmingYears] = useState('');
  const [primaryActivities, setPrimaryActivities] = useState<string[]>(['Crop Farming']);

  // Agricultural
  const [primaryCropsText, setPrimaryCropsText] = useState('');
  const [secondaryCropsText, setSecondaryCropsText] = useState('');
  const [productsText, setProductsText] = useState('');
  const [farmingMethods, setFarmingMethods] = useState<string[]>([]);
  const [expectedHarvestPeriods, setExpectedHarvestPeriods] = useState<string[]>([]);

  // Rider
  const [vehicleType, setVehicleType] = useState('Tricycle / Kolong-kolong');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isFarmerFlow = role === 'farmer' || role === 'cooperative';

  const toggleItem = (list: string[], value: string, setter: (next: string[]) => void) => {
    if (list.includes(value)) {
      setter(list.filter((item) => item !== value));
    } else {
      setter([...list, value]);
    }
  };

  const handleAvatarUpload = async (file?: File) => {
    if (!file || !firebaseUser) return;
    setError(null);
    setUploadPct(5);
    try {
      const id = await uploadMediaAsset(firebaseUser.uid, file, 'avatar', displayName, (pct) => {
        setUploadPct(pct);
      });
      setAvatarMediaId(id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to upload profile photo.');
    } finally {
      setTimeout(() => setUploadPct(null), 400);
    }
  };

  const splitList = (text: string, max: number) =>
    text
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, max);

  const persistProfile = async (allowIncomplete: boolean) => {
    if (!displayName.trim()) {
      setError('Please enter your full name or organization name.');
      setStep(1);
      return;
    }
    if (!allowIncomplete && !barangay.trim()) {
      setError('Please enter your barangay so buyers and neighbors know your service area.');
      setStep(1);
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await completeOnboarding({
        role,
        displayName: displayName.trim(),
        phone: phone.trim(),
        province,
        municipality,
        barangay: barangay.trim(),
        preferredLanguage,
        avatarMediaId: avatarMediaId || undefined,
        farmName: farmName.trim(),
        bio: bio.trim(),
        farmLocation: farmLocation.trim(),
        farmSize: farmSize ? Number(farmSize) : 0,
        sizeUnit,
        landTenure,
        farmingYears: farmingYears ? Number(farmingYears) : 0,
        primaryActivities: isFarmerFlow ? primaryActivities : [],
        primaryCrops: isFarmerFlow ? splitList(primaryCropsText, 16) : [],
        secondaryCrops: isFarmerFlow ? splitList(secondaryCropsText, 16) : [],
        agriculturalProducts: isFarmerFlow ? splitList(productsText, 20) : [],
        farmingMethods: isFarmerFlow ? farmingMethods : [],
        expectedHarvestPeriods: isFarmerFlow ? expectedHarvestPeriods : [],
        vehicleType: role === 'rider' ? vehicleType.trim() : '',
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleNext = () => {
    if (!displayName.trim()) {
      setError('Please enter your full name before continuing.');
      return;
    }
    setError(null);
    setStep((s) => Math.min(3, s + 1));
  };

  return (
    <Modal
      open={open}
      title="Set up your AgriGo account"
      onClose={() => {}}
      maxWidthClass="max-w-3xl"
    >
      <div className="space-y-6">
        <p className="text-sm text-[#4E5D53]">
          Complete what you can now—you can save an incomplete profile and finish the rest inside
          your dashboard anytime. Sensitive verification documents are never required at signup.
        </p>

        {isFarmerFlow && (
          <div className="grid grid-cols-3 gap-2 border-b border-[#E0E5DC] pb-4">
            {STEPS.map((s) => {
              const active = step === s.id;
              const done = step > s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setStep(s.id)}
                  className={`flex items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors ${
                    active
                      ? 'bg-[#ECFDF3] text-[#14532D]'
                      : done
                      ? 'bg-[#FAFAF5] text-[#14532D]'
                      : 'text-[#4E5D53] hover:bg-[#FAFAF5]'
                  }`}
                >
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-[11px] ${
                      active || done
                        ? 'bg-[#14532D] text-white'
                        : 'border border-[#D1D9CE] text-[#4E5D53]'
                    }`}
                  >
                    {done ? <Check className="h-3 w-3" /> : s.id}
                  </span>
                  <span className="truncate">{s.label}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Step 1: Personal Information */}
        {step === 1 && (
          <div className="space-y-5">
            <div>
              <p className="mb-2 text-xs font-medium text-[#142119]">Select your role</p>
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {(Object.keys(ROLE_META) as UserRole[]).map((r) => {
                  const active = role === r;
                  return (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setRole(r)}
                      className={`rounded-xl border p-3.5 text-left transition-colors ${
                        active
                          ? 'border-[#14532D] bg-[#ECFDF3]'
                          : 'border-[#E0E5DC] bg-white hover:bg-[#FAFAF5]'
                      }`}
                    >
                      <p className="text-sm font-semibold text-[#142119]">{ROLE_META[r].label}</p>
                      <p className="mt-1 text-[11px] leading-relaxed text-[#4E5D53]">
                        {ROLE_META[r].description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 rounded-xl border border-[#E0E5DC] bg-[#FAFAF5] p-4">
              <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-[#E0E5DC] bg-white">
                {avatarMediaId ? (
                  <ResilientImage mediaId={avatarMediaId} alt="Profile preview" aspectClass="h-16 w-16" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-[#14532D]">
                    <Sprout className="h-6 w-6 opacity-60" />
                  </div>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-[#142119]">Profile photograph (optional)</p>
                <p className="text-[11px] text-[#4E5D53]">JPEG, PNG, or WebP. Automatically compressed.</p>
                <label className="mt-2 inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-[#14532D] hover:underline">
                  <Camera className="h-3.5 w-3.5" />
                  {uploadPct !== null ? `Uploading ${uploadPct}%...` : avatarMediaId ? 'Replace photo' : 'Upload photo'}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => handleAvatarUpload(e.target.files?.[0])}
                  />
                </label>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="text-xs font-medium text-[#142119]">Full name / Organization *</span>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="e.g. Juan Dela Cruz"
                  className="mt-1.5 w-full rounded-lg border border-[#E0E5DC] bg-white px-3 py-2 text-sm text-[#142119]"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-[#142119]">Email address</span>
                <input
                  type="email"
                  disabled
                  value={firebaseUser?.email || ''}
                  className="mt-1.5 w-full rounded-lg border border-[#E0E5DC] bg-[#F3F4EE] px-3 py-2 text-sm text-[#4E5D53]"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-[#142119]">Mobile number (kept private)</span>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="09XX XXX XXXX"
                  className="mt-1.5 w-full rounded-lg border border-[#E0E5DC] bg-white px-3 py-2 text-sm text-[#142119]"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-[#142119]">Preferred language</span>
                <select
                  value={preferredLanguage}
                  onChange={(e) => setPreferredLanguage(e.target.value as PreferredLanguage)}
                  className="mt-1.5 w-full rounded-lg border border-[#E0E5DC] bg-white px-3 py-2 text-sm text-[#142119]"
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
                  className="mt-1.5 w-full rounded-lg border border-[#E0E5DC] bg-white px-3 py-2 text-sm text-[#142119]"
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
                    className="mt-1.5 w-full rounded-lg border border-[#E0E5DC] bg-white px-3 py-2 text-sm text-[#142119]"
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
                    className="mt-1.5 w-full rounded-lg border border-[#E0E5DC] bg-white px-3 py-2 text-sm text-[#142119]"
                  />
                )}
              </label>
              <label className="block">
                <span className="text-xs font-medium text-[#142119]">Barangay</span>
                <input
                  type="text"
                  value={barangay}
                  onChange={(e) => setBarangay(e.target.value)}
                  placeholder="e.g. Balimbing"
                  className="mt-1.5 w-full rounded-lg border border-[#E0E5DC] bg-white px-3 py-2 text-sm text-[#142119]"
                />
              </label>
            </div>

            {role === 'seller' && (
              <label className="block">
                <span className="text-xs font-medium text-[#142119]">Shop / Business name</span>
                <input
                  type="text"
                  value={farmName}
                  onChange={(e) => setFarmName(e.target.value)}
                  placeholder="e.g. Boac Agri-Supply Hub"
                  className="mt-1.5 w-full rounded-lg border border-[#E0E5DC] bg-white px-3 py-2 text-sm text-[#142119]"
                />
              </label>
            )}

            {role === 'rider' && (
              <label className="block">
                <span className="text-xs font-medium text-[#142119]">Vehicle type</span>
                <input
                  type="text"
                  value={vehicleType}
                  onChange={(e) => setVehicleType(e.target.value)}
                  placeholder="e.g. Motorcycle, Tricycle, Multicab"
                  className="mt-1.5 w-full rounded-lg border border-[#E0E5DC] bg-white px-3 py-2 text-sm text-[#142119]"
                />
              </label>
            )}
          </div>
        )}

        {/* Step 2: Farm Information */}
        {isFarmerFlow && step === 2 && (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="text-xs font-medium text-[#142119]">Farm / Cooperative name</span>
                <input
                  type="text"
                  value={farmName}
                  onChange={(e) => setFarmName(e.target.value)}
                  placeholder="e.g. Banuyo Integrated Coconut Farm"
                  className="mt-1.5 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-[#142119]">Farm location / Sitio</span>
                <input
                  type="text"
                  value={farmLocation}
                  onChange={(e) => setFarmLocation(e.target.value)}
                  placeholder="e.g. Sitio Riverside, Barangay Balimbing"
                  className="mt-1.5 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
                />
              </label>
            </div>

            <label className="block">
              <span className="text-xs font-medium text-[#142119]">Farm description / Introduction</span>
              <textarea
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Tell buyers about your farm history, soil, practices, and produce..."
                className="mt-1.5 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
              />
            </label>

            <div className="grid gap-4 sm:grid-cols-4">
              <label className="block sm:col-span-1">
                <span className="text-xs font-medium text-[#142119]">Farm size</span>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  value={farmSize}
                  onChange={(e) => setFarmSize(e.target.value)}
                  placeholder="1.5"
                  className="mt-1.5 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm tabular-nums"
                />
              </label>
              <label className="block sm:col-span-1">
                <span className="text-xs font-medium text-[#142119]">Unit</span>
                <select
                  value={sizeUnit}
                  onChange={(e) => setSizeUnit(e.target.value as FarmSizeUnit)}
                  className="mt-1.5 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
                >
                  <option value="hectares">Hectares (ha)</option>
                  <option value="sqm">Square meters (sqm)</option>
                </select>
              </label>
              <label className="block sm:col-span-1">
                <span className="text-xs font-medium text-[#142119]">Land arrangement</span>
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
              <label className="block sm:col-span-1">
                <span className="text-xs font-medium text-[#142119]">Years farming</span>
                <input
                  type="number"
                  min="0"
                  max="120"
                  value={farmingYears}
                  onChange={(e) => setFarmingYears(e.target.value)}
                  placeholder="5"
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
                      className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-xs transition-colors ${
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
          </div>
        )}

        {/* Step 3: Agricultural Information */}
        {isFarmerFlow && step === 3 && (
          <div className="space-y-4">
            <label className="block">
              <span className="text-xs font-medium text-[#142119]">Primary crops (comma-separated)</span>
              <input
                type="text"
                value={primaryCropsText}
                onChange={(e) => setPrimaryCropsText(e.target.value)}
                placeholder="e.g. Coconut, Saba Banana, Palay"
                className="mt-1.5 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#142119]">Secondary / intercrops (comma-separated)</span>
              <input
                type="text"
                value={secondaryCropsText}
                onChange={(e) => setSecondaryCropsText(e.target.value)}
                placeholder="e.g. Kamote, Cassava, Ginger, Eggplant, Ube"
                className="mt-1.5 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#142119]">Agricultural products offered (comma-separated)</span>
              <input
                type="text"
                value={productsText}
                onChange={(e) => setProductsText(e.target.value)}
                placeholder="e.g. Fresh husked coconut, Native eggs, Buko, Coco vinegar"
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
                      className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-xs transition-colors ${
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
                      className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-xs transition-colors ${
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

        {error && (
          <p className="rounded-lg bg-[#FFF5F5] px-3 py-2 text-xs font-medium text-[#9B2C2C]">
            {error}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E0E5DC] pt-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={logOut}
              className="text-xs font-medium text-[#4E5D53] hover:text-[#142119]"
            >
              Sign out
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => persistProfile(true)}
              className="rounded-lg border border-[#E0E5DC] px-3.5 py-2 text-xs font-medium text-[#142119] hover:bg-[#FAFAF5] disabled:opacity-60"
            >
              Save &amp; Finish Later
            </button>
          </div>

          <div className="flex items-center gap-2">
            {isFarmerFlow && step > 1 && (
              <button
                type="button"
                onClick={() => setStep((s) => s - 1)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E0E5DC] px-4 py-2 text-sm font-medium text-[#142119] hover:bg-[#FAFAF5]"
              >
                <ArrowLeft className="h-4 w-4" />
                Back
              </button>
            )}

            {isFarmerFlow && step < 3 ? (
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#14532D] px-5 py-2 text-sm font-medium text-white hover:bg-[#0F3F22]"
              >
                Next
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                disabled={submitting}
                onClick={() => persistProfile(false)}
                className="rounded-lg bg-[#14532D] px-6 py-2 text-sm font-medium text-white hover:bg-[#0F3F22] disabled:opacity-60"
              >
                {submitting ? 'Saving...' : 'Create My Account'}
              </button>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
};
