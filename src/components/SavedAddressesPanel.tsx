import React, { useState } from 'react';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { MapPin, Plus, Star, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { db, safeId } from '../lib/firebase';
import { MARINDUQUE_MUNICIPALITIES } from '../lib/constants';
import type { SavedAddress } from '../lib/types';

export const SavedAddressesPanel: React.FC = () => {
  const { firebaseUser, publicProfile, privateProfile, refreshProfiles } = useAuth();
  const [label, setLabel] = useState('Home');
  const [recipientName, setRecipientName] = useState(publicProfile?.displayName || '');
  const [contactPhone, setContactPhone] = useState(privateProfile?.phone || '');
  const [municipality, setMunicipality] = useState(publicProfile?.municipality || 'Boac');
  const [barangay, setBarangay] = useState(publicProfile?.barangay || '');
  const [addressLine, setAddressLine] = useState('');
  const [instructions, setInstructions] = useState('');
  const [adding, setAdding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  if (!firebaseUser || !privateProfile) return null;

  const addresses: SavedAddress[] = privateProfile.savedAddresses || [];

  const persist = async (next: SavedAddress[], okText: string) => {
    setSaving(true);
    setErr(null);
    setMsg(null);
    try {
      await updateDoc(doc(db, 'users', firebaseUser.uid), {
        savedAddresses: next.slice(0, 10),
        updatedAt: serverTimestamp(),
      });
      await refreshProfiles();
      setMsg(okText);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Unable to save delivery addresses.');
    } finally {
      setSaving(false);
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recipientName.trim() || contactPhone.trim().length < 7 || !barangay.trim() || !addressLine.trim()) {
      setErr('Please fill in recipient name, valid mobile number, barangay, and complete address.');
      return;
    }
    if (addresses.length >= 10) {
      setErr('You can save up to 10 delivery addresses.');
      return;
    }
    const newAddr: SavedAddress = {
      id: safeId('addr'),
      label: label.trim().slice(0, 40) || 'Address',
      recipientName: recipientName.trim().slice(0, 120),
      contactPhone: contactPhone.trim().slice(0, 40),
      municipality,
      barangay: barangay.trim().slice(0, 100),
      addressLine: addressLine.trim().slice(0, 300),
      instructions: instructions.trim().slice(0, 300),
      isDefault: addresses.length === 0,
    };
    await persist([...addresses, newAddr], 'Saved delivery address added.');
    setAddressLine('');
    setInstructions('');
    setAdding(false);
  };

  return (
    <div className="rounded-2xl border border-[#E0E5DC] bg-white p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold text-[#142119]">
            <MapPin className="h-4 w-4 text-[#14532D]" />
            Saved Delivery Addresses
          </h2>
          <p className="mt-0.5 text-xs text-[#4E5D53]">
            Stored privately in your protected account record. Never shown publicly on the marketplace.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setAdding((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#14532D] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#0F3F22]"
        >
          <Plus className="h-3.5 w-3.5" />
          {adding ? 'Cancel' : 'Add Address'}
        </button>
      </div>

      {msg && (
        <div className="rounded-lg border border-[#14532D]/20 bg-[#ECFDF3] px-3 py-2 text-xs text-[#14532D]">
          {msg}
        </div>
      )}
      {err && (
        <div className="rounded-lg border border-[#9B2C2C]/30 bg-[#FFF5F5] px-3 py-2 text-xs text-[#9B2C2C]">
          {err}
        </div>
      )}

      {adding && (
        <form onSubmit={handleAdd} className="grid gap-3 rounded-xl border border-[#E0E5DC] bg-[#FAFAF5] p-4 sm:grid-cols-2">
          <label className="block">
            <span className="text-xs font-medium text-[#142119]">Label</span>
            <input
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Home, Market Stall, Office"
              className="mt-1 w-full rounded-lg border border-[#E0E5DC] bg-white px-3 py-2 text-sm"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-[#142119]">Recipient Name *</span>
            <input
              type="text"
              required
              value={recipientName}
              onChange={(e) => setRecipientName(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#E0E5DC] bg-white px-3 py-2 text-sm"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-[#142119]">Contact Number *</span>
            <input
              type="tel"
              required
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
              placeholder="09XX XXX XXXX"
              className="mt-1 w-full rounded-lg border border-[#E0E5DC] bg-white px-3 py-2 text-sm"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-[#142119]">Municipality *</span>
            <select
              value={municipality}
              onChange={(e) => setMunicipality(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#E0E5DC] bg-white px-3 py-2 text-sm"
            >
              {MARINDUQUE_MUNICIPALITIES.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-xs font-medium text-[#142119]">Barangay *</span>
            <input
              type="text"
              required
              value={barangay}
              onChange={(e) => setBarangay(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#E0E5DC] bg-white px-3 py-2 text-sm"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-[#142119]">Street / Landmark *</span>
            <input
              type="text"
              required
              value={addressLine}
              onChange={(e) => setAddressLine(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#E0E5DC] bg-white px-3 py-2 text-sm"
            />
          </label>
          <label className="block sm:col-span-2">
            <span className="text-xs font-medium text-[#142119]">Delivery Instructions (optional)</span>
            <input
              type="text"
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#E0E5DC] bg-white px-3 py-2 text-sm"
            />
          </label>
          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-[#14532D] px-4 py-2 text-xs font-medium text-white disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Address'}
            </button>
          </div>
        </form>
      )}

      {addresses.length === 0 ? (
        <p className="text-sm text-[#4E5D53]">No saved addresses yet. Add one for faster checkout.</p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {addresses.map((a) => (
            <div
              key={a.id}
              className={`rounded-xl border p-4 text-xs ${
                a.isDefault ? 'border-[#14532D] bg-[#ECFDF3]/40' : 'border-[#E0E5DC] bg-white'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-semibold text-[#142119]">
                    {a.label}{' '}
                    {a.isDefault && <span className="ml-1 text-[10px] font-medium text-[#14532D]">· Default</span>}
                  </p>
                  <p className="mt-0.5 text-[#4E5D53]">
                    {a.recipientName} · {a.contactPhone}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  {!a.isDefault && (
                    <button
                      type="button"
                      disabled={saving}
                      title="Set default"
                      onClick={() =>
                        persist(
                          addresses.map((x) => ({ ...x, isDefault: x.id === a.id })),
                          'Default delivery address updated.'
                        )
                      }
                      className="rounded p-1 text-[#4E5D53] hover:text-[#14532D]"
                    >
                      <Star className="h-3.5 w-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={saving}
                    title="Delete address"
                    onClick={() =>
                      persist(
                        addresses.filter((x) => x.id !== a.id),
                        'Delivery address removed.'
                      )
                    }
                    className="rounded p-1 text-[#4E5D53] hover:text-[#9B2C2C]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <p className="mt-2 text-[#142119]">
                {a.addressLine}, {a.barangay}, {a.municipality}
              </p>
              {a.instructions && (
                <p className="mt-1 text-[#4E5D53]">Note: {a.instructions}</p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
