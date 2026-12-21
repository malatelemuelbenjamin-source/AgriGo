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
    const iconClass = 'h-8 w-8 stroke-[1.5] text-[#14532D]';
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
      className={`group overflow-hidden rounded-2xl border bg-white text-left transition-all duration-150 hover:-translate-y-0.5 ${
        active
          ? 'border-[#14532D] ring-1 ring-[#14532D]/30'
          : 'border-[#E0E5DC] hover:border-[#14532D]/40'
      }`}
    >
      {image ? (
        <ResilientImage
          src={image}
          category={id}
          alt={`${title} agricultural category`}
          aspectClass="aspect-[4/3]"
          className="transition-transform duration-300 group-hover:scale-[1.03]"
        />
      ) : (
        <div className="flex aspect-[4/3] items-center justify-center bg-gradient-to-br from-[#ECFDF3] via-[#FAFAF5] to-[#F3F4EE]">
          {renderIconVisual()}
        </div>
      )}
      <div className="p-3.5">
        <h3 className="text-sm font-semibold text-[#142119] group-hover:text-[#14532D]">
          {title}
        </h3>
        <p className="mt-0.5 truncate text-[11px] text-[#4E5D53]">{subtitle}</p>
      </div>
    </button>
  );
};

export const FeatureCard: React.FC<{
  step?: string;
  title: string;
  description: string;
}> = ({ step, title, description }) => (
  <div className="rounded-2xl border border-[#E0E5DC] bg-white p-6 transition-colors duration-150 hover:border-[#14532D]/30">
    {step && (
      <p className="font-mono text-xs font-semibold text-[#795548]">{step}</p>
    )}
    <h3 className={`${step ? 'mt-3' : ''} text-lg font-semibold text-[#142119]`}>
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
    className="group flex flex-col overflow-hidden rounded-2xl border border-[#E0E5DC] bg-white text-left transition-all duration-150 hover:-translate-y-0.5 hover:border-[#14532D]/40"
  >
    <ResilientImage
      mediaId={farmer.coverMediaId || farmer.avatarMediaId}
      alt={farmer.farmName || farmer.displayName}
      aspectClass="aspect-[16/9]"
    />
    <div className="flex flex-1 flex-col p-5">
      <VerificationText status={farmer.verificationStatus} />
      <h3 className="mt-1.5 text-lg font-semibold text-[#142119] group-hover:text-[#14532D]">
        {farmer.farmName || farmer.displayName}
      </h3>
      <p className="mt-1 flex items-center gap-1 text-xs text-[#4E5D53]">
        <MapPin className="h-3.5 w-3.5 shrink-0 text-[#795548]" />
        {[farmer.barangay, farmer.municipality, farmer.province].filter(Boolean).join(', ') ||
          'Marinduque, Philippines'}
      </p>
      {farmer.primaryCrops && farmer.primaryCrops.length > 0 && (
        <p className="mt-3 text-xs text-[#142119]">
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
      className="group flex flex-col overflow-hidden rounded-2xl border border-[#E0E5DC] bg-white text-left transition-all duration-150 hover:-translate-y-0.5 hover:border-[#14532D]/40"
    >
      <ResilientImage
        mediaId={mainMediaId}
        allowCategoryFallback={false}
        alt={product.title}
        aspectClass="aspect-[4/3]"
      />
      <div className="flex flex-1 flex-col p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span
            className={`inline-flex items-center rounded-md border px-2 py-0.5 font-medium ${harvestMeta.badgeTone}`}
          >
            {harvestMeta.shortLabel}
          </span>
          {product.status === 'sold_out' ? (
            <span className="font-medium text-[#9B2C2C]">Sold out</span>
          ) : isVerified ? (
            <span className="inline-flex items-center gap-0.5 font-medium text-[#14532D]">
              <CheckCircle2 className="h-3 w-3" />
              Verified
            </span>
          ) : null}
        </div>

        <h3 className="mt-2 truncate text-base font-semibold text-[#142119] group-hover:text-[#14532D]">
          {product.title}
        </h3>

        <p className="mt-1 flex items-center gap-1 truncate text-xs text-[#4E5D53]">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-[#795548]" />
          {[product.barangay, product.municipality].filter(Boolean).join(', ') || 'Marinduque'} ·{' '}
          {product.farmName || product.sellerName || 'Local Farm'}
        </p>

        <div className="mt-auto border-t border-[#E0E5DC] pt-3 mt-3">
          <div className="flex items-baseline justify-between gap-2">
            <p className="font-mono text-base font-semibold text-[#14532D] tabular-nums">
              {formatPHP(product.price)}
              <span className="font-sans text-xs font-normal text-[#4E5D53]"> / {displayUnit}</span>
            </p>
            <span className="text-[11px] font-medium text-[#4E5D53]">
              {harvestType === 'available_now' ? 'Confirmed' : 'Est.'}
            </span>
          </div>
          <p className="mt-0.5 text-[11px] text-[#4E5D53] tabular-nums">
            {harvestType === 'available_now'
              ? `${product.availableQty} ${displayUnit} available`
              : `Est. ${product.availableQty} ${displayUnit}${
                  product.harvestDate ? ` · ${formatDate(product.harvestDate)}` : ''
                }`}
          </p>
        </div>
      </div>
    </button>
  );
};
