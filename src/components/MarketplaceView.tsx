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
import { MapPin, Pencil, Plus, Search, ShoppingBag, Trash2, Upload } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { db, handleFirestoreError, OperationType, safeId } from '../lib/firebase';
import {
  formatDate,
  formatPHP,
  HARVEST_STATUS_LABEL,
  MARINDUQUE_MUNICIPALITIES,
  PRODUCT_CATEGORIES,
  PRODUCT_UNITS,
} from '../lib/constants';
import { uploadMediaAsset } from '../lib/media';
import type { HarvestStatus, Product, ProductCategory, ProductListingStatus } from '../lib/types';
import { EmptyState, Modal, ResilientImage } from './ui/Primitives';

interface MarketplaceViewProps {
  initialCategory?: ProductCategory | 'all';
  initialSellerId?: string | null;
  onSignIn: () => void;
  onOpenCart: () => void;
}

export const MarketplaceView: React.FC<MarketplaceViewProps> = ({
  initialCategory = 'all',
  initialSellerId = null,
  onSignIn,
  onOpenCart,
}) => {
  const { firebaseUser, publicProfile, isAdmin, addToCart } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [category, setCategory] = useState<ProductCategory | 'all'>(initialCategory);
  const [municipalityFilter, setMunicipalityFilter] = useState('all');
  const [harvestFilter, setHarvestFilter] = useState<HarvestStatus | 'all'>('all');
  const [sellerFilter, setSellerFilter] = useState<string | null>(initialSellerId);
  const [sortBy, setSortBy] = useState<'newest' | 'price_asc' | 'price_desc' | 'location'>('newest');

  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [orderQty, setOrderQty] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Listing form fields
  const [fTitle, setFTitle] = useState('');
  const [fDesc, setFDesc] = useState('');
  const [fCat, setFCat] = useState<ProductCategory>('coconut');
  const [fPrice, setFPrice] = useState('');
  const [fUnit, setFUnit] = useState('kg');
  const [fQty, setFQty] = useState('50');
  const [fMin, setFMin] = useState('1');
  const [fMuni, setFMuni] = useState('Boac');
  const [fBrgy, setFBrgy] = useState('');
  const [fHarvest, setFHarvest] = useState<HarvestStatus>('available_now');
  const [fHarvestDate, setFHarvestDate] = useState('');
  const [fCondition, setFCondition] = useState('Freshly harvested');
  const [fStatus, setFStatus] = useState<ProductListingStatus>('active');
  const [fIsGroup, setFIsGroup] = useState(false);
  const [fImages, setFImages] = useState<string[]>([]);

  useEffect(() => {
    setCategory(initialCategory);
  }, [initialCategory]);

  useEffect(() => {
    setSellerFilter(initialSellerId);
  }, [initialSellerId]);

  const loadProducts = async () => {
    setLoading(true);
    try {
      const snap = await getDocs(
        query(collection(db, 'products'), where('status', 'in', ['active', 'sold_out']), limit(120))
      );
      setProducts(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Product, 'id'>) })));
    } catch (err) {
      console.error('Products load error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProducts();
  }, []);

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return products
      .filter((p) => {
        if (p.status === 'paused' && p.sellerId !== firebaseUser?.uid && !isAdmin) return false;
        if (category !== 'all' && p.category !== category) return false;
        if (municipalityFilter !== 'all' && p.municipality !== municipalityFilter) return false;
        if (harvestFilter !== 'all' && p.harvestStatus !== harvestFilter) return false;
        if (sellerFilter && p.sellerId !== sellerFilter) return false;
        if (q) {
          const hay = `${p.title} ${p.description || ''} ${p.municipality || ''} ${p.farmName || ''} ${p.sellerName || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.featured && !b.featured) return -1;
        if (!a.featured && b.featured) return 1;
        if (sortBy === 'price_asc') return a.price - b.price;
        if (sortBy === 'price_desc') return b.price - a.price;
        if (sortBy === 'location') return (a.municipality || '').localeCompare(b.municipality || '');
        return (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0);
      });
  }, [products, category, municipalityFilter, harvestFilter, sellerFilter, searchTerm, sortBy, firebaseUser, isAdmin]);

  const openCreateForm = () => {
    if (!firebaseUser) {
      onSignIn();
      return;
    }
    setEditing(null);
    setFTitle('');
    setFDesc('');
    setFCat('coconut');
    setFPrice('');
    setFUnit('kg');
    setFQty('50');
    setFMin('1');
    setFMuni(publicProfile?.municipality || 'Boac');
    setFBrgy(publicProfile?.barangay || '');
    setFHarvest('available_now');
    setFHarvestDate('');
    setFCondition('Freshly harvested');
    setFStatus('active');
    setFIsGroup(false);
    setFImages([]);
    setFormError(null);
    setFormOpen(true);
  };

  const openEditForm = (p: Product) => {
    setEditing(p);
    setFTitle(p.title);
    setFDesc(p.description || '');
    setFCat(p.category);
    setFPrice(String(p.price));
    setFUnit(p.unit);
    setFQty(String(p.availableQty));
    setFMin(String(p.minOrderQty));
    setFMuni(p.municipality || 'Boac');
    setFBrgy(p.barangay || '');
    setFHarvest(p.harvestStatus);
    setFHarvestDate(p.harvestDate || '');
    setFCondition(p.condition || '');
    setFStatus(p.status);
    setFIsGroup(Boolean(p.isGroupListing));
    setFImages(p.imageIds || []);
    setFormError(null);
    setFormOpen(true);
  };

  const handleUploadProductPhoto = async (files: FileList | null) => {
    if (!files || !firebaseUser) return;
    setUploading(true);
    setFormError(null);
    try {
      const next = [...fImages];
      for (const file of Array.from(files).slice(0, Math.max(0, 6 - next.length))) {
        const mediaId = await uploadMediaAsset(firebaseUser.uid, file, 'product', fTitle);
        next.push(mediaId);
      }
      setFImages(next);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to upload photo.');
    } finally {
      setUploading(false);
    }
  };

  const handleSaveListing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !publicProfile) return;
    const price = Number(fPrice);
    const availableQty = Number(fQty);
    const minOrderQty = Number(fMin);
    if (!fTitle.trim() || Number.isNaN(price) || price <= 0 || availableQty < 0 || minOrderQty < 1) {
      setFormError('Enter a valid title, price, available quantity, and minimum order.');
      return;
    }

    setSaving(true);
    setFormError(null);
    try {
      const payload = {
        sellerId: editing ? editing.sellerId : firebaseUser.uid,
        sellerName: publicProfile.displayName.slice(0, 120),
        farmName: (publicProfile.farmName || '').slice(0, 140),
        sellerVerified: editing ? Boolean(editing.sellerVerified) : false,
        title: fTitle.trim().slice(0, 140),
        description: fDesc.trim().slice(0, 2000),
        category: fCat,
        price,
        unit: fUnit.slice(0, 40),
        availableQty,
        minOrderQty,
        municipality: fMuni.slice(0, 100),
        barangay: fBrgy.trim().slice(0, 100),
        province: publicProfile.province || 'Marinduque',
        harvestStatus: fHarvest,
        harvestDate: fHarvestDate.slice(0, 40),
        condition: fCondition.trim().slice(0, 80),
        status: availableQty === 0 ? 'sold_out' : fStatus,
        featured: editing ? Boolean(editing.featured) : false,
        isGroupListing: fIsGroup,
        imageIds: fImages.slice(0, 6),
        updatedAt: serverTimestamp(),
      };

      if (editing) {
        await updateDoc(doc(db, 'products', editing.id), payload);
        setToast('Listing updated.');
      } else {
        const id = safeId('prod');
        await setDoc(doc(db, 'products', id), {
          ...payload,
          createdAt: serverTimestamp(),
        });
        setToast('Product listed in the marketplace.');
      }
      setFormOpen(false);
      await loadProducts();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save listing.');
      handleFirestoreError(err, editing ? OperationType.UPDATE : OperationType.CREATE, 'products');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (p: Product) => {
    try {
      await deleteDoc(doc(db, 'products', p.id));
      setSelectedProduct(null);
      setToast('Listing removed.');
      await loadProducts();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `products/${p.id}`);
    }
  };

  const handleAddToCart = (p: Product, qty: number) => {
    if (!firebaseUser) {
      onSignIn();
      return;
    }
    if (p.availableQty < p.minOrderQty) return;
    addToCart({
      productId: p.id,
      title: p.title,
      unit: p.unit,
      price: p.price,
      quantity: Math.max(p.minOrderQty, Math.min(p.availableQty, qty)),
      minOrderQty: p.minOrderQty,
      availableQty: p.availableQty,
      sellerId: p.sellerId,
      sellerName: p.farmName || p.sellerName || 'Local Farmer',
      municipality: p.municipality || 'Marinduque',
      category: p.category,
      imageId: p.imageIds?.[0],
    });
    setToast(`Added ${p.title} to your cart.`);
    setSelectedProduct(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-[#E0E5DC] pb-5 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-[#142119]">
            Agricultural Marketplace
          </h1>
          <p className="mt-1 text-sm text-[#4E5D53]">
            Direct harvests from farmers, sellers, and cooperatives. Basic listings are free.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onOpenCart}
            className="inline-flex items-center gap-2 rounded-lg border border-[#E0E5DC] bg-white px-4 py-2 text-sm font-medium text-[#142119] hover:bg-[#F3F4EE] whitespace-nowrap"
          >
            <ShoppingBag className="h-4 w-4 text-[#14532D]" />
            View Cart
          </button>
          <button
            type="button"
            onClick={openCreateForm}
            className="inline-flex items-center gap-2 rounded-lg bg-[#14532D] px-4 py-2 text-sm font-medium text-white hover:bg-[#0F3F22] whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            Add Listing
          </button>
        </div>
      </div>

      {toast && (
        <div className="flex items-center justify-between rounded-lg border border-[#14532D]/20 bg-[#EAF1EE] px-4 py-2.5 text-sm text-[#14532D]">
          <span>{toast}</span>
          <button type="button" onClick={() => setToast(null)} className="text-xs font-medium underline">
            Dismiss
          </button>
        </div>
      )}

      {sellerFilter && (
        <div className="flex items-center justify-between rounded-lg border border-[#E0E5DC] bg-white px-4 py-2.5 text-sm">
          <span>Filtering listings from one farmer storefront.</span>
          <button
            type="button"
            onClick={() => setSellerFilter(null)}
            className="font-medium text-[#14532D] hover:underline"
          >
            Show all farmers
          </button>
        </div>
      )}

      {/* Search & Filters */}
      <div className="grid gap-3 rounded-xl border border-[#E0E5DC] bg-white p-4 md:grid-cols-12">
        <div className="relative md:col-span-4">
          <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[#4E5D53]" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search products, crops, or farms..."
            className="w-full rounded-lg border border-[#E0E5DC] py-2 pr-3 pl-9 text-sm"
          />
        </div>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value as ProductCategory | 'all')}
          className="rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm md:col-span-3"
        >
          <option value="all">All 11 categories</option>
          {PRODUCT_CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>{c.label}</option>
          ))}
        </select>
        <select
          value={municipalityFilter}
          onChange={(e) => setMunicipalityFilter(e.target.value)}
          className="rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm md:col-span-2"
        >
          <option value="all">All locations</option>
          {MARINDUQUE_MUNICIPALITIES.map((m) => (
            <option key={m} value={m}>{m}</option>
          ))}
        </select>
        <select
          value={harvestFilter}
          onChange={(e) => setHarvestFilter(e.target.value as HarvestStatus | 'all')}
          className="rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm md:col-span-2"
        >
          <option value="all">All availability</option>
          <option value="available_now">Available now</option>
          <option value="ready_to_harvest">Ready to harvest</option>
          <option value="pre_harvest">Pre-harvest</option>
        </select>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
          className="rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm md:col-span-1"
        >
          <option value="newest">Newest</option>
          <option value="price_asc">Low ₱</option>
          <option value="price_desc">High ₱</option>
          <option value="location">Town</option>
        </select>
      </div>

      {/* Category Filter Strip */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setCategory('all')}
          className={`rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
            category === 'all' ? 'bg-[#14532D] text-white' : 'bg-[#F3F4EE] text-[#4E5D53] hover:text-[#142119]'
          }`}
        >
          All
        </button>
        {PRODUCT_CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setCategory(c.id)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              category === c.id ? 'bg-[#14532D] text-white' : 'bg-[#F3F4EE] text-[#4E5D53] hover:text-[#142119]'
            }`}
          >
            {c.shortLabel}
          </button>
        ))}
      </div>

      {/* Grid */}
      {loading ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-72 animate-pulse rounded-xl bg-[#EAF1EE]" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No matching listings yet"
          description="Try clearing a filter, or publish the first real listing in this category. AgriGo never shows fabricated demo inventory."
          actionLabel="Add Product Listing"
          onAction={openCreateForm}
        />
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => {
            const catMeta = PRODUCT_CATEGORIES.find((c) => c.id === item.category);
            return (
              <div
                key={item.id}
                className="flex flex-col overflow-hidden rounded-xl border border-[#E0E5DC] bg-white transition-colors hover:border-[#14532D]/40"
              >
                <button
                  type="button"
                  onClick={() => {
                    setSelectedProduct(item);
                    setActiveImageIdx(0);
                    setOrderQty(item.minOrderQty || 1);
                  }}
                  className="text-left"
                >
                  <ResilientImage
                    mediaId={item.imageIds?.[0]}
                    category={item.category}
                    alt={item.title}
                    aspectClass="aspect-[4/3]"
                  />
                  <div className="p-4">
                    <p className="text-xs text-[#4E5D53]">
                      {catMeta?.shortLabel}
                      {item.featured ? ' · Featured' : ''}
                      {item.isGroupListing ? ' · Group harvest' : ''}
                    </p>
                    <h3 className="mt-1 truncate text-base font-semibold text-[#142119]">
                      {item.title}
                    </h3>
                    <p className="mt-1 flex items-center gap-1 text-xs text-[#4E5D53]">
                      <MapPin className="h-3.5 w-3.5" />
                      {item.municipality || 'Marinduque'} · {item.farmName || item.sellerName || 'Local Farm'}
                    </p>
                    <p className="mt-2 text-xs text-[#14532D]">
                      {HARVEST_STATUS_LABEL[item.harvestStatus]}
                    </p>
                  </div>
                </button>
                <div className="mt-auto flex items-center justify-between border-t border-[#E0E5DC] px-4 py-3">
                  <div>
                    <p className="font-mono text-base font-semibold text-[#142119] tabular-nums">
                      {formatPHP(item.price)}
                      <span className="text-xs font-normal text-[#4E5D53]"> / {item.unit}</span>
                    </p>
                    <p className="text-[11px] text-[#4E5D53] tabular-nums">
                      {item.availableQty} {item.unit} left · Min {item.minOrderQty}
                    </p>
                  </div>
                  {item.sellerId === firebaseUser?.uid || isAdmin ? (
                    <button
                      type="button"
                      onClick={() => openEditForm(item)}
                      className="rounded-lg border border-[#E0E5DC] px-3 py-1.5 text-xs font-medium text-[#142119] hover:bg-[#F3F4EE]"
                    >
                      Edit
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={item.availableQty < item.minOrderQty}
                      onClick={() => handleAddToCart(item, item.minOrderQty)}
                      className="rounded-lg bg-[#14532D] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#0F3F22] disabled:opacity-50"
                    >
                      {item.availableQty < item.minOrderQty ? 'Sold out' : 'Add'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Product Detail Modal */}
      <Modal
        open={Boolean(selectedProduct)}
        title={selectedProduct?.title || 'Product details'}
        onClose={() => setSelectedProduct(null)}
        maxWidthClass="max-w-3xl"
      >
        {selectedProduct && (
          <div className="grid gap-6 md:grid-cols-12">
            <div className="space-y-3 md:col-span-6">
              <ResilientImage
                mediaId={selectedProduct.imageIds?.[activeImageIdx]}
                category={selectedProduct.category}
                alt={selectedProduct.title}
                aspectClass="aspect-[4/3]"
                className="rounded-xl border border-[#E0E5DC]"
              />
              {selectedProduct.imageIds && selectedProduct.imageIds.length > 1 && (
                <div className="flex gap-2 overflow-x-auto">
                  {selectedProduct.imageIds.map((id, i) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setActiveImageIdx(i)}
                      className={`h-14 w-16 shrink-0 overflow-hidden rounded-lg border ${
                        i === activeImageIdx ? 'border-[#14532D]' : 'border-[#E0E5DC]'
                      }`}
                    >
                      <ResilientImage mediaId={id} alt={`Thumbnail ${i + 1}`} aspectClass="h-full w-full" />
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="flex flex-col justify-between space-y-4 md:col-span-6">
              <div>
                <p className="text-xs font-medium text-[#14532D]">
                  {HARVEST_STATUS_LABEL[selectedProduct.harvestStatus]}
                </p>
                <p className="mt-2 font-mono text-2xl font-semibold text-[#142119] tabular-nums">
                  {formatPHP(selectedProduct.price)}{' '}
                  <span className="text-sm font-normal text-[#4E5D53]">/ {selectedProduct.unit}</span>
                </p>
                <p className="mt-3 text-sm leading-relaxed text-[#4E5D53]">
                  {selectedProduct.description || 'Fresh agricultural produce directly from the grower.'}
                </p>
                <dl className="mt-4 space-y-1.5 border-t border-[#E0E5DC] pt-3 text-xs">
                  <div className="flex justify-between">
                    <dt className="text-[#4E5D53]">Grower / Storefront</dt>
                    <dd className="font-medium text-[#142119]">
                      {selectedProduct.farmName || selectedProduct.sellerName}
                      {selectedProduct.sellerVerified ? ' (Verified)' : ''}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#4E5D53]">Location</dt>
                    <dd className="text-[#142119]">
                      {[selectedProduct.barangay, selectedProduct.municipality, selectedProduct.province]
                        .filter(Boolean)
                        .join(', ')}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#4E5D53]">Stock & Min order</dt>
                    <dd className="font-mono text-[#142119] tabular-nums">
                      {selectedProduct.availableQty} {selectedProduct.unit} · Min {selectedProduct.minOrderQty}
                    </dd>
                  </div>
                  {selectedProduct.harvestDate && (
                    <div className="flex justify-between">
                      <dt className="text-[#4E5D53]">Expected / Harvest date</dt>
                      <dd className="text-[#142119]">{formatDate(selectedProduct.harvestDate)}</dd>
                    </div>
                  )}
                  {selectedProduct.condition && (
                    <div className="flex justify-between">
                      <dt className="text-[#4E5D53]">Condition</dt>
                      <dd className="text-[#142119]">{selectedProduct.condition}</dd>
                    </div>
                  )}
                </dl>
              </div>

              {selectedProduct.sellerId === firebaseUser?.uid || isAdmin ? (
                <div className="flex items-center gap-3 border-t border-[#E0E5DC] pt-4">
                  <button
                    type="button"
                    onClick={() => {
                      const p = selectedProduct;
                      setSelectedProduct(null);
                      openEditForm(p);
                    }}
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg border border-[#E0E5DC] px-4 py-2.5 text-sm font-medium text-[#142119] hover:bg-[#F3F4EE]"
                  >
                    <Pencil className="h-4 w-4" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(selectedProduct)}
                    className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#9B2C2C]/30 px-4 py-2.5 text-sm font-medium text-[#9B2C2C] hover:bg-[#FFF5F5]"
                  >
                    <Trash2 className="h-4 w-4" />
                    Delete
                  </button>
                </div>
              ) : (
                <div className="space-y-3 border-t border-[#E0E5DC] pt-4">
                  <div className="flex items-center justify-between gap-4">
                    <label className="text-xs font-medium text-[#142119]">
                      Quantity ({selectedProduct.unit})
                    </label>
                    <input
                      type="number"
                      min={selectedProduct.minOrderQty}
                      max={selectedProduct.availableQty}
                      value={orderQty}
                      onChange={(e) => setOrderQty(Number(e.target.value))}
                      className="w-28 rounded-lg border border-[#E0E5DC] px-3 py-1.5 text-sm font-mono tabular-nums"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={selectedProduct.availableQty < selectedProduct.minOrderQty}
                    onClick={() => handleAddToCart(selectedProduct, orderQty)}
                    className="w-full rounded-lg bg-[#14532D] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#0F3F22] disabled:opacity-50"
                  >
                    Add to Cart · {formatPHP(selectedProduct.price * Math.max(selectedProduct.minOrderQty, orderQty || 1))}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Create / Edit Listing Modal */}
      <Modal
        open={formOpen}
        title={editing ? 'Edit Product Listing' : 'Create Product Listing'}
        onClose={() => setFormOpen(false)}
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleSaveListing} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block sm:col-span-2">
              <span className="text-xs font-medium text-[#142119]">Product name *</span>
              <input
                type="text"
                required
                value={fTitle}
                onChange={(e) => setFTitle(e.target.value)}
                placeholder="e.g. Fresh Mature Coconuts (Husked)"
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
              <span className="text-xs font-medium text-[#142119]">Availability stage</span>
              <select
                value={fHarvest}
                onChange={(e) => setFHarvest(e.target.value as HarvestStatus)}
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
              >
                <option value="available_now">Available now (Confirmed stock)</option>
                <option value="ready_to_harvest">Ready to harvest (Estimated)</option>
                <option value="pre_harvest">Pre-harvest (Expected date)</option>
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#142119]">Price (₱) *</span>
              <input
                type="number"
                required
                step="0.01"
                min="1"
                value={fPrice}
                onChange={(e) => setFPrice(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm tabular-nums"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#142119]">Unit</span>
              <select
                value={fUnit}
                onChange={(e) => setFUnit(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
              >
                {PRODUCT_UNITS.map((u) => (
                  <option key={u} value={u}>{u}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#142119]">Available quantity *</span>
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
              <span className="text-xs font-medium text-[#142119]">Minimum order *</span>
              <input
                type="number"
                required
                min="1"
                value={fMin}
                onChange={(e) => setFMin(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm tabular-nums"
              />
            </label>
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
              <span className="text-xs font-medium text-[#142119]">Harvest / expected date</span>
              <input
                type="date"
                value={fHarvestDate}
                onChange={(e) => setFHarvestDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#142119]">Product condition</span>
              <input
                type="text"
                value={fCondition}
                onChange={(e) => setFCondition(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
              />
            </label>
          </div>

          <label className="block">
            <span className="text-xs font-medium text-[#142119]">Description</span>
            <textarea
              rows={3}
              value={fDesc}
              onChange={(e) => setFDesc(e.target.value)}
              placeholder="Include variety, grading, packaging, or pickup schedule..."
              className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
            />
          </label>

          <div className="flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-2 text-xs text-[#4E5D53]">
              <input
                type="checkbox"
                checked={fIsGroup}
                onChange={(e) => setFIsGroup(e.target.checked)}
                className="h-4 w-4 accent-[#14532D]"
              />
              Group cooperative listing
            </label>
            <label className="text-xs text-[#4E5D53]">
              Status:{' '}
              <select
                value={fStatus}
                onChange={(e) => setFStatus(e.target.value as typeof fStatus)}
                className="ml-1 rounded border border-[#E0E5DC] px-2 py-1 text-xs"
              >
                <option value="active">Active</option>
                <option value="paused">Paused</option>
                <option value="sold_out">Sold out</option>
              </select>
            </label>
          </div>

          {/* Multi-photo upload */}
          <div className="rounded-xl border border-[#E0E5DC] bg-[#FAFAF5] p-4">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-medium text-[#142119]">Product photos ({fImages.length}/6)</span>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#E0E5DC] bg-white px-3 py-1.5 text-xs font-medium text-[#142119] hover:bg-[#F3F4EE]">
                <Upload className="h-3.5 w-3.5 text-[#14532D]" />
                {uploading ? 'Uploading...' : 'Upload photos'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  className="hidden"
                  onChange={(e) => handleUploadProductPhoto(e.target.files)}
                />
              </label>
            </div>
            {fImages.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {fImages.map((id) => (
                  <div key={id} className="relative h-16 w-20 overflow-hidden rounded-lg border border-[#E0E5DC]">
                    <ResilientImage mediaId={id} alt="Uploaded preview" aspectClass="h-full w-full" />
                    <button
                      type="button"
                      onClick={() => setFImages((prev) => prev.filter((x) => x !== id))}
                      className="absolute top-0.5 right-0.5 rounded bg-black/70 px-1 text-[10px] text-white"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {formError && <p className="text-xs font-medium text-[#9B2C2C]">{formError}</p>}

          <div className="flex justify-end gap-3 border-t border-[#E0E5DC] pt-4">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded-lg border border-[#E0E5DC] px-4 py-2 text-sm font-medium text-[#4E5D53]"
            >
              Cancel
            </button>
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
    </div>
  );
};
