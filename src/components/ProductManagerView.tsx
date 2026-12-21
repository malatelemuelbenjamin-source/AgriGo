import React, { useEffect, useMemo, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  Archive,
  ExternalLink,
  Eye,
  EyeOff,
  Pencil,
  Plus,
  RefreshCw,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { db, handleFirestoreError, OperationType, safeId } from '../lib/firebase';
import {
  formatDate,
  formatPHP,
  HARVEST_META,
  MARINDUQUE_MUNICIPALITIES,
  PRODUCT_CATEGORIES,
  PRODUCT_UNIT_LABEL,
  PRODUCT_UNITS,
} from '../lib/constants';
import { deleteMediaAsset, uploadMediaAsset } from '../lib/media';
import type {
  HarvestStatus,
  Product,
  ProductCategory,
  ProductListingStatus,
} from '../lib/types';
import { EmptyState, Modal, ResilientImage } from './ui/Primitives';

const SELLER_ROLES = new Set(['farmer', 'seller', 'cooperative', 'organization']);

export const ProductManagerView: React.FC<{
  onSignIn: () => void;
  onViewProduct: (productId: string) => void;
  onViewStorefront: (uid: string) => void;
}> = ({ onSignIn, onViewProduct, onViewStorefront }) => {
  const { firebaseUser, publicProfile, isAdmin } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'all' | ProductListingStatus>('all');
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Modal state
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Product | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadPct, setUploadPct] = useState(0);

  // Form fields
  const [fTitle, setFTitle] = useState('');
  const [fDesc, setFDesc] = useState('');
  const [fCat, setFCat] = useState<ProductCategory>('coconut');
  const [fPrice, setFPrice] = useState('');
  const [fUnit, setFUnit] = useState('kg');
  const [fCustomUnit, setFCustomUnit] = useState('');
  const [fQty, setFQty] = useState('10');
  const [fMin, setFMin] = useState('1');
  const [fMuni, setFMuni] = useState('Boac');
  const [fBrgy, setFBrgy] = useState('');
  const [fHarvest, setFHarvest] = useState<HarvestStatus>('available_now');
  const [fHarvestDate, setFHarvestDate] = useState('');
  const [fCondition, setFCondition] = useState('Freshly harvested');
  const [fStatus, setFStatus] = useState<ProductListingStatus>('active');
  const [fImages, setFImages] = useState<string[]>([]);
  const [fMainImageId, setFMainImageId] = useState<string>('');
  const [formError, setFormError] = useState<string | null>(null);

  const loadMyProducts = async () => {
    if (!firebaseUser) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const q = isAdmin
        ? query(collection(db, 'products'), limit(120))
        : query(
            collection(db, 'products'),
            where('sellerId', '==', firebaseUser.uid),
            limit(100)
          );
      const snap = await getDocs(q);
      const list = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<Product, 'id'>) }))
        .filter((p) => isAdmin || p.sellerId === firebaseUser.uid)
        .sort((a, b) => (b.updatedAt?.toMillis?.() ?? 0) - (a.updatedAt?.toMillis?.() ?? 0));
      setProducts(list);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load your product listings.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMyProducts();
  }, [firebaseUser, isAdmin]);

  const counts = useMemo(() => {
    const mine = products.filter((p) => p.sellerId === firebaseUser?.uid);
    return {
      all: products.length,
      active: mine.filter((p) => p.status === 'active').length,
      draft: mine.filter((p) => p.status === 'draft').length,
      paused: mine.filter((p) => p.status === 'paused').length,
      archived: mine.filter((p) => p.status === 'archived').length,
      sold_out: mine.filter((p) => p.status === 'sold_out').length,
    };
  }, [products, firebaseUser?.uid]);

  const filtered = useMemo(() => {
    if (tab === 'all') return products;
    return products.filter((p) => p.status === tab);
  }, [products, tab]);

  if (!firebaseUser || !publicProfile) {
    return (
      <EmptyState
        title="Sign in to manage your farm products"
        description="Publish real harvests, manage pricing and stock, upload product photos, and control availability."
        actionLabel="Sign in with Google"
        onAction={onSignIn}
      />
    );
  }

  const canSell = isAdmin || SELLER_ROLES.has(publicProfile.role);
  if (!canSell) {
    return (
      <EmptyState
        title="Seller role required to list products"
        description="Switch your account role to Farmer, Agricultural Seller, Cooperative, or Organization inside Farm Profile settings to publish marketplace listings."
      />
    );
  }

  const openCreate = () => {
    setEditing(null);
    setFTitle('');
    setFDesc('');
    setFCat('coconut');
    setFPrice('');
    setFUnit('kg');
    setFCustomUnit('');
    setFQty('10');
    setFMin('1');
    setFMuni(publicProfile.municipality || 'Boac');
    setFBrgy(publicProfile.barangay || '');
    setFHarvest('available_now');
    setFHarvestDate('');
    setFCondition('Freshly harvested');
    setFStatus('active');
    setFImages([]);
    setFMainImageId('');
    setFormError(null);
    setFormOpen(true);
  };

  const openEdit = (p: Product) => {
    setEditing(p);
    setFTitle(p.title);
    setFDesc(p.description || '');
    setFCat(p.category);
    setFPrice(String(p.price));
    setFUnit(p.unit || 'kg');
    setFCustomUnit(p.customUnit || '');
    setFQty(String(p.availableQty));
    setFMin(String(p.minOrderQty));
    setFMuni(p.municipality || 'Boac');
    setFBrgy(p.barangay || '');
    setFHarvest(p.harvestType || p.harvestStatus || 'available_now');
    setFHarvestDate(p.harvestDate || '');
    setFCondition(p.condition || '');
    setFStatus(p.status);
    setFImages(p.imageIds || []);
    setFMainImageId(p.mainImageId || p.imageIds?.[0] || '');
    setFormError(null);
    setFormOpen(true);
  };

  const handleUploadPhotos = async (files: FileList | null, replaceId?: string) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    setUploadPct(5);
    setFormError(null);
    try {
      if (replaceId) {
        const file = files[0];
        const newId = await uploadMediaAsset(firebaseUser.uid, file, 'product', fTitle, (pct) =>
          setUploadPct(pct)
        );
        const next = fImages.map((id) => (id === replaceId ? newId : id));
        setFImages(next);
        if (fMainImageId === replaceId) setFMainImageId(newId);
        deleteMediaAsset(replaceId).catch(() => {});
      } else {
        const remainingSlots = Math.max(0, 8 - fImages.length);
        if (remainingSlots === 0) {
          throw new Error('Maximum of 8 product photos allowed per listing.');
        }
        const selected = Array.from(files).slice(0, remainingSlots);
        const added: string[] = [];
        for (let i = 0; i < selected.length; i++) {
          const id = await uploadMediaAsset(
            firebaseUser.uid,
            selected[i],
            'product',
            fTitle,
            (pct) => setUploadPct(Math.round(((i + pct / 100) / selected.length) * 100))
          );
          added.push(id);
        }
        const next = [...fImages, ...added];
        setFImages(next);
        if (!fMainImageId && next.length > 0) setFMainImageId(next[0]);
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to upload product image.');
    } finally {
      setUploading(false);
      setUploadPct(0);
    }
  };

  const handleRemoveImage = async (id: string) => {
    const next = fImages.filter((x) => x !== id);
    setFImages(next);
    if (fMainImageId === id) {
      setFMainImageId(next[0] || '');
    }
    if (!editing || !editing.imageIds?.includes(id)) {
      deleteMediaAsset(id).catch(() => {});
    }
  };

  const handleSave = async (e: React.FormEvent, overrideStatus?: ProductListingStatus) => {
    e.preventDefault();
    setFormError(null);
    const title = fTitle.trim();
    const price = Number(fPrice);
    const qty = Number(fQty);
    const minOrder = Number(fMin);

    if (title.length < 2) {
      setFormError('Please enter a valid product name (at least 2 characters).');
      return;
    }
    if (Number.isNaN(price) || price < 0) {
      setFormError('Price must be 0 or greater.');
      return;
    }
    if (Number.isNaN(qty) || qty < 0) {
      setFormError('Quantity cannot be negative.');
      return;
    }
    if (Number.isNaN(minOrder) || minOrder < 1) {
      setFormError('Minimum order quantity must be at least 1.');
      return;
    }
    if (fUnit === 'other' && !fCustomUnit.trim()) {
      setFormError('Please specify a custom unit name (e.g. tray, bundle, crate).');
      return;
    }

    const orderedImages =
      fMainImageId && fImages.includes(fMainImageId)
        ? [fMainImageId, ...fImages.filter((x) => x !== fMainImageId)]
        : fImages;

    const finalStatus =
      overrideStatus ||
      (qty === 0 && (fStatus === 'active' || fStatus === 'sold_out') ? 'sold_out' : fStatus);

    const availabilityStatus =
      qty === 0 && fHarvest === 'available_now'
        ? 'unavailable'
        : fHarvest === 'available_now'
        ? 'confirmed'
        : 'estimated';

    setSaving(true);
    try {
      const payload = {
        sellerId: editing ? editing.sellerId : firebaseUser.uid,
        sellerName: publicProfile.displayName.slice(0, 120),
        farmId: publicProfile.farmId || `farm_${firebaseUser.uid}`,
        farmName: (publicProfile.farmName || '').slice(0, 140),
        sellerVerified: editing ? Boolean(editing.sellerVerified) : false,
        title: title.slice(0, 140),
        description: fDesc.trim().slice(0, 2000),
        category: fCat,
        price,
        unit: fUnit.slice(0, 40),
        customUnit: fUnit === 'other' ? fCustomUnit.trim().slice(0, 40) : '',
        availableQty: qty,
        minOrderQty: minOrder,
        municipality: fMuni.slice(0, 100),
        barangay: fBrgy.trim().slice(0, 100),
        province: publicProfile.province || 'Marinduque',
        harvestStatus: fHarvest,
        harvestType: fHarvest,
        availabilityStatus,
        harvestDate: fHarvestDate.slice(0, 40),
        condition: fCondition.trim().slice(0, 80),
        status: finalStatus,
        featured: editing ? Boolean(editing.featured) : false,
        mainImageId: orderedImages[0] || '',
        imageIds: orderedImages.slice(0, 8),
        updatedAt: serverTimestamp(),
      };

      if (editing) {
        await updateDoc(doc(db, 'products', editing.id), payload);
        setToast(`Updated "${title}".`);
      } else {
        const id = safeId('prod');
        await setDoc(doc(db, 'products', id), {
          ...payload,
          createdAt: serverTimestamp(),
        });
        setToast(
          finalStatus === 'draft'
            ? `Saved "${title}" as draft.`
            : `Published "${title}" to the marketplace.`
        );
      }

      setFormOpen(false);
      await loadMyProducts();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save product listing.');
      handleFirestoreError(err, editing ? OperationType.UPDATE : OperationType.CREATE, 'products');
    } finally {
      setSaving(false);
    }
  };

  const quickStatusChange = async (p: Product, nextStatus: ProductListingStatus) => {
    try {
      await updateDoc(doc(db, 'products', p.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      setToast(`Listing "${p.title}" set to ${nextStatus.replace('_', ' ')}.`);
      await loadMyProducts();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `products/${p.id}`);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete) return;
    try {
      await deleteDoc(doc(db, 'products', confirmDelete.id));
      for (const mediaId of confirmDelete.imageIds || []) {
        deleteMediaAsset(mediaId).catch(() => {});
      }
      setToast(`Deleted "${confirmDelete.title}".`);
      setConfirmDelete(null);
      await loadMyProducts();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `products/${confirmDelete.id}`);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-[#E0E5DC] pb-5 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-[#142119]">
            Product Listing Management
          </h1>
          <p className="mt-1 text-sm text-[#4E5D53]">
            Create, edit, publish, unpublish, archive, and upload multiple photos for your farm
            listings. Draft and archived items stay hidden from buyers.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onViewStorefront(firebaseUser.uid)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E0E5DC] bg-white px-3.5 py-2 text-xs font-medium text-[#142119] hover:bg-[#FAFAF5]"
          >
            <ExternalLink className="h-3.5 w-3.5 text-[#14532D]" />
            View My Storefront
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#14532D] px-4 py-2 text-sm font-medium text-white hover:bg-[#0F3F22]"
          >
            <Plus className="h-4 w-4" />
            Add New Product
          </button>
        </div>
      </div>

      {toast && (
        <div className="flex items-center justify-between rounded-xl border border-[#14532D]/20 bg-[#ECFDF3] px-4 py-2.5 text-sm text-[#14532D]">
          <span>{toast}</span>
          <button type="button" onClick={() => setToast(null)} className="text-xs font-medium underline">
            Dismiss
          </button>
        </div>
      )}
      {errorMsg && (
        <div className="rounded-xl border border-[#9B2C2C]/20 bg-[#FFF5F5] px-4 py-2.5 text-sm text-[#9B2C2C]">
          {errorMsg}
        </div>
      )}

      {/* Status Filter Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {(
          [
            { id: 'all', label: `All (${counts.all})` },
            { id: 'active', label: `Active (${counts.active})` },
            { id: 'draft', label: `Drafts (${counts.draft})` },
            { id: 'paused', label: `Paused (${counts.paused})` },
            { id: 'sold_out', label: `Sold Out (${counts.sold_out})` },
            { id: 'archived', label: `Archived (${counts.archived})` },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-lg px-3.5 py-2 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              tab === t.id
                ? 'bg-[#14532D] text-white'
                : 'border border-[#E0E5DC] bg-white text-[#4E5D53] hover:text-[#142119]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-64 animate-pulse rounded-2xl bg-[#ECFDF3]" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          title={tab === 'all' ? 'No product listings yet' : `No ${tab.replace('_', ' ')} listings`}
          description="Publish your first harvest or save a draft listing to showcase products in your digital storefront."
          actionLabel="Add New Product"
          onAction={openCreate}
        />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((p) => {
            const hType = p.harvestType || p.harvestStatus;
            const hMeta = HARVEST_META[hType];
            const displayUnit = p.unit === 'other' && p.customUnit ? p.customUnit : p.unit;
            const mainImg = p.mainImageId || p.imageIds?.[0];

            return (
              <div
                key={p.id}
                className="flex flex-col overflow-hidden rounded-2xl border border-[#E0E5DC] bg-white"
              >
                <ResilientImage
                  mediaId={mainImg}
                  allowCategoryFallback={false}
                  alt={p.title}
                  aspectClass="aspect-[4/3]"
                />
                <div className="flex flex-1 flex-col p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="font-mono font-semibold uppercase text-[#4E5D53]">
                      {p.status.replace('_', ' ')}
                    </span>
                    <span
                      className={`inline-flex rounded-md border px-2 py-0.5 font-medium ${hMeta.badgeTone}`}
                    >
                      {hMeta.shortLabel}
                    </span>
                  </div>

                  <h3 className="mt-2 truncate text-base font-semibold text-[#142119]">{p.title}</h3>
                  <p className="mt-0.5 font-mono text-sm font-semibold text-[#14532D] tabular-nums">
                    {formatPHP(p.price)}{' '}
                    <span className="font-sans text-xs font-normal text-[#4E5D53]">
                      / {displayUnit}
                    </span>
                  </p>
                  <p className="mt-1 text-xs text-[#4E5D53] tabular-nums">
                    {hType === 'available_now' ? 'Confirmed qty' : 'Estimated qty'}:{' '}
                    <strong className="text-[#142119]">
                      {p.availableQty} {displayUnit}
                    </strong>{' '}
                    · Min {p.minOrderQty}
                  </p>
                  {p.harvestDate && (
                    <p className="mt-0.5 text-[11px] text-[#795548]">
                      Harvest date: {formatDate(p.harvestDate)}
                    </p>
                  )}

                  <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-[#E0E5DC] pt-3 mt-4">
                    <button
                      type="button"
                      onClick={() => openEdit(p)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E0E5DC] px-2.5 py-1.5 text-xs font-medium text-[#142119] hover:bg-[#FAFAF5]"
                    >
                      <Pencil className="h-3 w-3" />
                      Edit
                    </button>

                    {(p.status === 'active' || p.status === 'sold_out') && (
                      <button
                        type="button"
                        onClick={() => onViewProduct(p.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#E0E5DC] px-2.5 py-1.5 text-xs font-medium text-[#14532D] hover:bg-[#ECFDF3]"
                      >
                        <ExternalLink className="h-3 w-3" />
                        View
                      </button>
                    )}

                    {p.status === 'active' ? (
                      <button
                        type="button"
                        onClick={() => quickStatusChange(p, 'draft')}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#E0E5DC] px-2.5 py-1.5 text-xs font-medium text-[#4E5D53] hover:bg-[#FAFAF5]"
                      >
                        <EyeOff className="h-3 w-3" />
                        Unpublish
                      </button>
                    ) : p.status === 'draft' || p.status === 'paused' || p.status === 'archived' ? (
                      <button
                        type="button"
                        onClick={() => quickStatusChange(p, 'active')}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#14532D] px-2.5 py-1.5 text-xs font-medium text-white hover:bg-[#0F3F22]"
                      >
                        <Eye className="h-3 w-3" />
                        Publish
                      </button>
                    ) : null}

                    {p.status !== 'archived' && (
                      <button
                        type="button"
                        onClick={() => quickStatusChange(p, 'archived')}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#E0E5DC] px-2.5 py-1.5 text-xs font-medium text-[#795548] hover:bg-[#F5F0EB]"
                      >
                        <Archive className="h-3 w-3" />
                        Archive
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setConfirmDelete(p)}
                      aria-label={`Delete ${p.title}`}
                      className="ml-auto inline-flex items-center rounded-lg p-1.5 text-[#9B2C2C] hover:bg-[#FFF5F5]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Modal */}
      <Modal
        open={formOpen}
        title={editing ? 'Edit Product Listing' : 'Add New Product Listing'}
        onClose={() => setFormOpen(false)}
        maxWidthClass="max-w-3xl"
      >
        <form onSubmit={(e) => handleSave(e)} className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block sm:col-span-2">
              <span className="text-xs font-medium text-[#142119]">Product name *</span>
              <input
                type="text"
                required
                value={fTitle}
                onChange={(e) => setFTitle(e.target.value)}
                placeholder="e.g. Fresh Husked Coconuts from Gasan"
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[#142119]">Category</span>
              <select
                value={fCat}
                onChange={(e) => setFCat(e.target.value as ProductCategory)}
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
              >
                {PRODUCT_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>{c.label}</option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[#142119]">Harvest availability type</span>
              <select
                value={fHarvest}
                onChange={(e) => setFHarvest(e.target.value as HarvestStatus)}
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
              >
                <option value="available_now">Available Now (Confirmed stock)</option>
                <option value="ready_to_harvest">Ready to Harvest (Estimated)</option>
                <option value="pre_harvest">Pre-Harvest (Expected date &amp; est. qty)</option>
              </select>
            </label>
          </div>

          <div className="rounded-xl border border-[#E0E5DC] bg-[#FAFAF5] p-3 text-xs text-[#4E5D53]">
            <strong className="text-[#142119]">{HARVEST_META[fHarvest].shortLabel}:</strong>{' '}
            {HARVEST_META[fHarvest].description}
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <label className="block">
              <span className="text-xs font-medium text-[#142119]">
                {fHarvest === 'available_now' ? 'Price (₱) *' : 'Estimated price (₱) *'}
              </span>
              <input
                type="number"
                required
                step="0.01"
                min="0"
                value={fPrice}
                onChange={(e) => setFPrice(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm tabular-nums"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[#142119]">Price unit</span>
              <select
                value={fUnit}
                onChange={(e) => setFUnit(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
              >
                {PRODUCT_UNITS.map((u) => (
                  <option key={u} value={u}>{PRODUCT_UNIT_LABEL[u] || u}</option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[#142119]">
                {fHarvest === 'available_now' ? 'Available qty *' : 'Estimated qty *'}
              </span>
              <input
                type="number"
                required
                min="0"
                value={fQty}
                onChange={(e) => setFQty(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm tabular-nums"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[#142119]">Min order qty *</span>
              <input
                type="number"
                required
                min="1"
                value={fMin}
                onChange={(e) => setFMin(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm tabular-nums"
              />
            </label>
          </div>

          {fUnit === 'other' && (
            <label className="block">
              <span className="text-xs font-medium text-[#142119]">Custom unit name *</span>
              <input
                type="text"
                required
                value={fCustomUnit}
                onChange={(e) => setFCustomUnit(e.target.value)}
                placeholder="e.g. kaing, tray of 30, jar"
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
              />
            </label>
          )}

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <label className="block">
              <span className="text-xs font-medium text-[#142119]">Municipality</span>
              <select
                value={fMuni}
                onChange={(e) => setFMuni(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
              >
                {MARINDUQUE_MUNICIPALITIES.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[#142119]">Barangay</span>
              <input
                type="text"
                value={fBrgy}
                onChange={(e) => setFBrgy(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[#142119]">
                {fHarvest === 'available_now' ? 'Harvest date' : 'Expected harvest date'}
              </span>
              <input
                type="date"
                value={fHarvestDate}
                onChange={(e) => setFHarvestDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[#142119]">Listing status</span>
              <select
                value={fStatus}
                onChange={(e) => setFStatus(e.target.value as ProductListingStatus)}
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
              >
                <option value="active">Active (Public)</option>
                <option value="draft">Draft (Private)</option>
                <option value="paused">Paused (Hidden)</option>
                <option value="sold_out">Sold Out (Public)</option>
                <option value="archived">Archived (Hidden)</option>
              </select>
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block sm:col-span-2">
              <span className="text-xs font-medium text-[#142119]">Product condition</span>
              <input
                type="text"
                value={fCondition}
                onChange={(e) => setFCondition(e.target.value)}
                placeholder="e.g. Freshly harvested, Sun-dried, Organic-grown"
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
              />
            </label>
            <label className="block sm:col-span-2">
              <span className="text-xs font-medium text-[#142119]">Description</span>
              <textarea
                rows={3}
                value={fDesc}
                onChange={(e) => setFDesc(e.target.value)}
                placeholder="Share variety, sizing, packaging, pickup notes, or harvest schedule..."
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
              />
            </label>
          </div>

          {/* Product Photography Manager */}
          <div className="space-y-3 rounded-2xl border border-[#E0E5DC] bg-[#FAFAF5] p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#142119]">
                  Product photographs ({fImages.length}/8)
                </p>
                <p className="text-[11px] text-[#4E5D53]">
                  Upload genuine photos of your harvest. Choose a main thumbnail with the star icon.
                </p>
              </div>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#E0E5DC] bg-white px-3 py-1.5 text-xs font-medium text-[#14532D] hover:bg-[#ECFDF3]">
                <Upload className="h-3.5 w-3.5" />
                {uploading ? `Uploading ${uploadPct}%...` : 'Upload photos'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  className="hidden"
                  onChange={(e) => handleUploadPhotos(e.target.files)}
                />
              </label>
            </div>

            {fImages.length > 0 && (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {fImages.map((id) => {
                  const isMain = (fMainImageId || fImages[0]) === id;
                  return (
                    <div
                      key={id}
                      className={`overflow-hidden rounded-xl border bg-white ${
                        isMain ? 'border-[#14532D] ring-1 ring-[#14532D]/30' : 'border-[#E0E5DC]'
                      }`}
                    >
                      <ResilientImage
                        mediaId={id}
                        allowCategoryFallback={false}
                        alt="Product preview"
                        aspectClass="aspect-[4/3]"
                      />
                      <div className="flex items-center justify-between gap-1 px-2 py-1.5 text-[10px]">
                        <button
                          type="button"
                          onClick={() => setFMainImageId(id)}
                          className={`inline-flex items-center gap-0.5 font-medium ${
                            isMain ? 'text-[#14532D]' : 'text-[#4E5D53] hover:text-[#14532D]'
                          }`}
                        >
                          <Star className={`h-3 w-3 ${isMain ? 'fill-[#EAB308] text-[#EAB308]' : ''}`} />
                          {isMain ? 'Main' : 'Set main'}
                        </button>
                        <div className="flex items-center gap-1.5">
                          <label className="cursor-pointer text-[#14532D] hover:underline" title="Replace photo">
                            <RefreshCw className="h-3 w-3" />
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp"
                              className="hidden"
                              onChange={(e) => handleUploadPhotos(e.target.files, id)}
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() => handleRemoveImage(id)}
                            className="text-[#9B2C2C] hover:underline"
                            title="Delete photo"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {formError && (
            <p className="rounded-lg bg-[#FFF5F5] px-3 py-2 text-xs font-medium text-[#9B2C2C]">
              {formError}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#E0E5DC] pt-4">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded-lg border border-[#E0E5DC] px-4 py-2 text-sm text-[#4E5D53]"
            >
              Cancel
            </button>
            {!editing && (
              <button
                type="button"
                disabled={saving || uploading}
                onClick={(e) => handleSave(e, 'draft')}
                className="rounded-lg border border-[#14532D] px-4 py-2 text-sm font-medium text-[#14532D] hover:bg-[#ECFDF3] disabled:opacity-60"
              >
                Save as Draft
              </button>
            )}
            <button
              type="submit"
              disabled={saving || uploading}
              className="rounded-lg bg-[#14532D] px-5 py-2 text-sm font-medium text-white hover:bg-[#0F3F22] disabled:opacity-60"
            >
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Publish Listing'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        open={Boolean(confirmDelete)}
        title="Delete product listing?"
        onClose={() => setConfirmDelete(null)}
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4">
          <p className="text-sm text-[#4E5D53]">
            This permanently removes <strong className="text-[#142119]">{confirmDelete?.title}</strong>{' '}
            and its uploaded photos. If you only want to hide it from buyers, use <strong>Archive</strong>{' '}
            instead.
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setConfirmDelete(null)}
              className="rounded-lg border border-[#E0E5DC] px-4 py-2 text-sm text-[#4E5D53]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmDelete}
              className="rounded-lg bg-[#9B2C2C] px-4 py-2 text-sm font-medium text-white hover:bg-[#7F1D1D]"
            >
              Delete Permanently
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
