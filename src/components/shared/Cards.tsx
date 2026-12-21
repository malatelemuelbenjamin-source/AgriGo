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
    const iconClass = 'h-7 w-7 stroke-[1.4] text-[#14532D]';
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
      className={`group flex flex-col overflow-hidden rounded-xl border bg-white text-left transition-all duration-150 hover:-translate-y-0.5 ${
        active
          ? 'border-[#14532D] ring-1 ring-[#14532D]/25'
          : 'border-[#E0E5DC] hover:border-[#14532D]/35 hover:shadow-sm'
      }`}
    >
      {image ? (
        <ResilientImage
          src={image}
          category={id}
          alt={`${title} agricultural category`}
          aspectClass="aspect-[4/3]"
          className="[&_img]:transition-transform [&_img]:duration-300 group-hover:[&_img]:scale-[1.04]"
        />
      ) : (
        <div className="flex aspect-[4/3] items-center justify-center bg-gradient-to-br from-[#F3F4EE] via-[#FAFAF5] to-[#ECFDF3]/70 transition-colors group-hover:from-[#ECFDF3]">
          {renderIconVisual()}
        </div>
      )}
      <div className="p-4">
        <h3 className="text-sm font-semibold text-[#142119] transition-colors group-hover:text-[#14532D]">
          {title}
        </h3>
        <p className="mt-0.5 truncate text-xs text-[#68756C]">{subtitle}</p>
      </div>
    </button>
  );
};

export const FeatureCard: React.FC<{
  step?: string;
  title: string;
  description: string;
}> = ({ step, title, description }) => (
  <div className="flex flex-col border-t border-[#C9D2C4] pt-5">
    {step && (
      <p className="font-mono text-xs font-medium text-[#795548] tabular-nums">{step}</p>
    )}
    <h3 className={`${step ? 'mt-2.5' : ''} text-lg font-semibold leading-snug text-[#142119]`}>
      {title}
    </h3>
    <p className="mt-2 text-sm leading-relaxed text-[#4E5D53]">{description}</p>
  </div>
);

export const FarmerCard: React.FC<{
  farmer: PublicProfile;
  onClick: () => void;
}> = ({ farmer, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className="group flex flex-col overflow-hidden rounded-xl border border-[#E0E5DC] bg-white text-left transition-all duration-150 hover:-translate-y-0.5 hover:border-[#14532D]/40 hover:shadow-sm"
  >
    <ResilientImage
      mediaId={farmer.coverMediaId || farmer.avatarMediaId}
      alt={farmer.farmName || farmer.displayName}
      aspectClass="aspect-[16/10]"
      className="[&_img]:transition-transform [&_img]:duration-300 group-hover:[&_img]:scale-[1.03]"
    />
    <div className="flex flex-1 flex-col p-5">
      <VerificationText status={farmer.verificationStatus} />
      <h3 className="mt-1.5 text-lg font-semibold text-[#142119] group-hover:text-[#14532D]">
        {farmer.farmName || farmer.displayName}
      </h3>
      <p className="mt-1 flex items-center gap-1.5 text-xs text-[#4E5D53]">
        <MapPin className="h-3.5 w-3.5 shrink-0 text-[#795548]" />
        {[farmer.barangay, farmer.municipality, farmer.province].filter(Boolean).join(', ') ||
          'Marinduque, Philippines'}
      </p>
      {farmer.primaryCrops && farmer.primaryCrops.length > 0 && (
        <p className="mt-auto pt-4 text-xs text-[#68756C]">
          {farmer.primaryCrops.slice(0, 4).join(' · ')}
        </p>
      )}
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
      className="group flex flex-col overflow-hidden rounded-xl border border-[#E0E5DC] bg-white text-left transition-all duration-150 hover:-translate-y-0.5 hover:border-[#14532D]/40 hover:shadow-sm"
    >
      <ResilientImage
        mediaId={mainMediaId}
        allowCategoryFallback={false}
        alt={product.title}
        aspectClass="aspect-[4/3]"
        className="[&_img]:transition-transform [&_img]:duration-300 group-hover:[&_img]:scale-[1.03]"
      />
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center gap-1.5 text-xs text-[#68756C]">
          <span
            className={
              harvestType === 'available_now'
                ? 'font-medium text-[#15803D]'
                : 'font-medium text-[#A16207]'
            }
          >
            {harvestMeta.shortLabel}
          </span>
          {product.status === 'sold_out' && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-[#9B2C2C]">Sold out</span>
            </>
          )}
          {product.status !== 'sold_out' && isVerified && (
            <>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-0.5 font-medium text-[#14532D]">
                <CheckCircle2 className="h-3 w-3 shrink-0" />
                Verified
              </span>
            </>
          )}
        </div>

        <h3 className="mt-2 truncate text-base font-semibold text-[#142119] group-hover:text-[#14532D]">
          {product.title}
        </h3>

        <p className="mt-1 truncate text-xs text-[#4E5D53]">
          {[product.barangay, product.municipality].filter(Boolean).join(', ') || 'Marinduque'} ·{' '}
          {product.farmName || product.sellerName || 'Local Farm'}
        </p>

        <div className="mt-auto border-t border-[#E0E5DC] pt-3 mt-4 flex items-end justify-between gap-2">
          <div>
            <p className="font-mono text-base font-semibold text-[#14532D] tabular-nums">
              {formatPHP(product.price)}
              <span className="font-sans text-xs font-normal text-[#68756C]"> / {displayUnit}</span>
            </p>
            <p className="mt-0.5 text-[11px] text-[#68756C] tabular-nums">
              {harvestType === 'available_now'
                ? `${product.availableQty} ${displayUnit} available`
                : `Est. ${product.availableQty} ${displayUnit}${
                    product.harvestDate ? ` · ${formatDate(product.harvestDate)}` : ''
                  }`}
            </p>
          </div>
          <span className="text-[11px] font-medium text-[#4E5D53]">
            {harvestType === 'available_now' ? 'In stock' : 'Pre-order'}
          </span>
        </div>
      </div>
    </button>
  );
};
