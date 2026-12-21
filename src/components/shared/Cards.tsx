import React from 'react';
import {
  CheckCircle2,
  Egg,
  Fish,
  Flower2,
  Leaf,
  MapPin,
  Package,
  PawPrint,
  ShoppingBasket,
  Sprout,
  Wheat,
} from 'lucide-react';
import { formatDate, formatPHP, HARVEST_META } from '../../lib/constants';
import type { Product, ProductCategory, PublicProfile } from '../../lib/types';
import { ResilientImage, VerificationText } from '../ui/Primitives';

export const CategoryCard: React.FC<{
  id: ProductCategory;
  title: string;
  subtitle: string;
  image?: string;
  active?: boolean;
  onSelect: (id: ProductCategory) => void;
}> = ({ id, title, subtitle, image, active = false, onSelect }) => {
  const renderIconVisual = () => {
    const iconClass = 'h-7 w-7 stroke-[1.5] text-[#15803D]';
    switch (id) {
      case 'rice_grains':
        return <Wheat className={iconClass} />;
      case 'livestock':
        return <PawPrint className={iconClass} />;
      case 'poultry_eggs':
        return <Egg className={iconClass} />;
      case 'fish_seafood':
        return <Fish className={iconClass} />;
      case 'herbs_spices':
        return <Leaf className={iconClass} />;
      case 'processed':
        return <Package className={iconClass} />;
      case 'seeds':
        return <Flower2 className={iconClass} />;
      case 'other':
        return <ShoppingBasket className={iconClass} />;
      default:
        return <Sprout className={iconClass} />;
    }
  };

  return (
    <button
      type="button"
      onClick={() => onSelect(id)}
      className={`agrigo-card-lift group flex w-full flex-col overflow-hidden rounded-2xl border bg-white text-left ${
        active
          ? 'border-[#15803D] ring-2 ring-[#15803D]/20'
          : 'border-[#E2EAE4] hover:border-[#15803D]/45'
      }`}
    >
      {image ? (
        <ResilientImage
          src={image}
          category={id}
          alt={`${title} agricultural category`}
          aspectClass="aspect-[4/3]"
          className="[&_img]:transition-transform [&_img]:duration-500 [&_img]:ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:[&_img]:scale-[1.06]"
        />
      ) : (
        <div className="flex aspect-[4/3] items-center justify-center bg-gradient-to-br from-[#F0F6F1] via-[#F7FAF7] to-[#ECFDF5] transition-colors duration-300 group-hover:from-[#ECFDF5]">
          {renderIconVisual()}
        </div>
      )}
      <div className="p-4">
        <h3 className="text-sm font-bold text-[#111E15] transition-colors group-hover:text-[#15803D]">
          {title}
        </h3>
        <p className="mt-0.5 truncate text-xs text-[#64766A]">{subtitle}</p>
      </div>
    </button>
  );
};

export const FeatureCard: React.FC<{
  step?: string;
  title: string;
  description: string;
}> = ({ step, title, description }) => (
  <div className="flex flex-col border-t border-[#CBD7CE] pt-5">
    {step && (
      <p className="font-mono text-xs font-semibold text-[#15803D] tabular-nums">{step}</p>
    )}
    <h3 className={`${step ? 'mt-2.5' : ''} text-lg font-bold leading-snug text-[#111E15]`}>
      {title}
    </h3>
    <p className="mt-2 text-sm leading-relaxed text-[#4B5D51]">{description}</p>
  </div>
);

export const FarmerCard: React.FC<{
  farmer: PublicProfile;
  listingCount?: number;
  onClick: () => void;
}> = ({ farmer, listingCount, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className="agrigo-card-lift group relative flex h-full w-full flex-col overflow-hidden rounded-2xl border border-[#E2EAE4] bg-white text-left hover:border-[#15803D]/45"
  >
    <div className="relative">
      <ResilientImage
        mediaId={farmer.coverMediaId || farmer.avatarMediaId}
        alt={farmer.farmName || farmer.displayName}
        aspectClass="aspect-[16/10]"
        className="[&_img]:transition-transform [&_img]:duration-500 [&_img]:ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:[&_img]:scale-[1.06]"
      />
      {farmer.featured && (
        <span className="absolute top-3 left-3 rounded-full bg-[#F59E0B] px-2.5 py-0.5 text-[10px] font-bold text-[#111E15] shadow-sm">
          Featured Seller
        </span>
      )}
    </div>
    <div className="flex flex-1 flex-col p-5">
      <VerificationText status={farmer.verificationStatus} />
      <h3 className="mt-1.5 text-lg font-bold text-[#111E15] group-hover:text-[#15803D]">
        {farmer.farmName || farmer.displayName}
      </h3>
      <p className="mt-1 flex items-center gap-1.5 text-xs text-[#4B5D51]">
        <MapPin className="h-3.5 w-3.5 shrink-0 text-[#15803D]" />
        {[farmer.barangay, farmer.municipality, farmer.province].filter(Boolean).join(', ') ||
          'Marinduque, Philippines'}
      </p>
      <div className="mt-auto flex items-center justify-between gap-2 pt-4 text-xs text-[#64766A]">
        <span className="truncate">
          {farmer.primaryCrops && farmer.primaryCrops.length > 0
            ? farmer.primaryCrops.slice(0, 3).join(' · ')
            : 'Direct local grower'}
        </span>
        {typeof listingCount === 'number' && listingCount > 0 && (
          <span className="shrink-0 font-mono text-[11px] font-semibold text-[#15803D]">
            {listingCount} {listingCount === 1 ? 'item' : 'items'}
          </span>
        )}
      </div>
    </div>
  </button>
);

export const ProductCard: React.FC<{
  product: Product;
  verifiedSeller?: boolean;
  onClick: () => void;
}> = ({ product, verifiedSeller, onClick }) => {
  const harvestType = product.harvestType || product.harvestStatus || 'available_now';
  const harvestMeta = HARVEST_META[harvestType];
  const displayUnit =
    product.unit === 'other' && product.customUnit ? product.customUnit : product.unit;
  const mainMediaId = product.mainImageId || product.imageIds?.[0];
  const isVerified = Boolean(verifiedSeller ?? product.sellerVerified);

  return (
    <button
      type="button"
      onClick={onClick}
      className="agrigo-card-lift group flex h-full w-full flex-col overflow-hidden rounded-2xl border border-[#E2EAE4] bg-white text-left hover:border-[#15803D]/45"
    >
      <ResilientImage
        mediaId={mainMediaId}
        allowCategoryFallback={false}
        alt={product.title}
        aspectClass="aspect-[4/3]"
        className="[&_img]:transition-transform [&_img]:duration-500 [&_img]:ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:[&_img]:scale-[1.06]"
      />
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center gap-1.5 text-xs text-[#64766A]">
          <span
            className={
              harvestType === 'available_now'
                ? 'font-semibold text-[#15803D]'
                : 'font-semibold text-[#B45309]'
            }
          >
            {harvestMeta.shortLabel}
          </span>
          {product.status === 'sold_out' && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-[#B91C1C]">Sold out</span>
            </>
          )}
          {product.status !== 'sold_out' && isVerified && (
            <>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-0.5 font-semibold text-[#15803D]">
                <CheckCircle2 className="h-3 w-3 shrink-0" />
                Verified
              </span>
            </>
          )}
        </div>

        <h3 className="mt-2 truncate text-base font-bold text-[#111E15] group-hover:text-[#15803D]">
          {product.title}
        </h3>

        <p className="mt-1 truncate text-xs text-[#4B5D51]">
          {[product.barangay, product.municipality].filter(Boolean).join(', ') || 'Marinduque'} ·{' '}
          {product.farmName || product.sellerName || 'Local Farm'}
        </p>

        <div className="mt-auto mt-4 flex items-end justify-between gap-2 border-t border-[#E2EAE4] pt-3">
          <div>
            <p className="font-mono text-base font-bold text-[#15803D] tabular-nums">
              {formatPHP(product.price)}
              <span className="font-sans text-xs font-normal text-[#64766A]"> / {displayUnit}</span>
            </p>
            <p className="mt-0.5 text-[11px] text-[#64766A] tabular-nums">
              {harvestType === 'available_now'
                ? `${product.availableQty} ${displayUnit} available`
                : `Est. ${product.availableQty} ${displayUnit}${
                    product.harvestDate ? ` · ${formatDate(product.harvestDate)}` : ''
                  }`}
            </p>
          </div>
          <span className="text-[11px] font-medium text-[#4B5D51]">
            {harvestType === 'available_now' ? 'In stock' : 'Pre-order'}
          </span>
        </div>
      </div>
    </button>
  );
};
