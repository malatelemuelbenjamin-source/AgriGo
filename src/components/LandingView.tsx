import React, { useEffect, useState } from 'react';
import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import { ArrowRight, MapPin, Sprout, Truck, Users } from 'lucide-react';
import { db } from '../lib/firebase';
import {
  COCONUT_AND_FARM_GUIDES,
  formatPHP,
  HARVEST_STATUS_LABEL,
  HERO_IMAGE,
  INTERCROPPING_IMAGE,
  PRODUCT_CATEGORIES,
} from '../lib/constants';
import type { AppView, Product, ProductCategory, PublicProfile } from '../lib/types';
import { AgriGoLogo, Modal, PWAInstallButton, ResilientImage, VerificationText } from './ui/Primitives';

interface LandingViewProps {
  isSignedIn: boolean;
  onEnterApp: (view: AppView, category?: ProductCategory) => void;
  onSignIn: () => void;
}

export const LandingView: React.FC<LandingViewProps> = ({ isSignedIn, onEnterApp, onSignIn }) => {
  const [featuredProducts, setFeaturedProducts] = useState<Product[]>([]);
  const [localFarmers, setLocalFarmers] = useState<PublicProfile[]>([]);
  const [legalModal, setLegalModal] = useState<'privacy' | 'terms' | null>(null);

  useEffect(() => {
    getDocs(query(collection(db, 'products'), where('status', '==', 'active'), limit(6)))
      .then((snap) => {
        setFeaturedProducts(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Product, 'id'>) }))
        );
      })
      .catch(() => {});

    getDocs(query(collection(db, 'publicProfiles'), where('role', '==', 'farmer'), limit(6)))
      .then((snap) => {
        setLocalFarmers(snap.docs.map((d) => d.data() as PublicProfile));
      })
      .catch(() => {});
  }, []);

  const showcaseCategories = PRODUCT_CATEGORIES.slice(0, 4);

  return (
    <div className="min-h-screen bg-[#FAFBF9] text-[#142119]">
      {/* Strict 3-Zone Top Bar */}
      <header className="sticky top-0 z-40 border-b border-[#E0E6E1] bg-[#FAFBF9]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-8 px-6 py-4">
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="flex items-center gap-2 text-lg font-semibold tracking-tight text-[#142119] whitespace-nowrap shrink-0 font-display"
          >
            <AgriGoLogo className="h-6 w-6" />
            AgriGo
          </button>

          <nav className="hidden items-center gap-7 text-sm font-medium text-[#526056] md:flex">
            <a href="#products" className="transition-colors hover:text-[#142119] whitespace-nowrap shrink-0">
              Products
            </a>
            <a href="#farmers" className="transition-colors hover:text-[#142119] whitespace-nowrap shrink-0">
              Farmers
            </a>
            <a href="#how-it-works" className="transition-colors hover:text-[#142119] whitespace-nowrap shrink-0">
              How It Works
            </a>
            <a href="#diversification" className="transition-colors hover:text-[#142119] whitespace-nowrap shrink-0">
              Intercropping
            </a>
            <a href="#join" className="transition-colors hover:text-[#142119] whitespace-nowrap shrink-0">
              Join
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => (isSignedIn ? onEnterApp('dashboard') : onSignIn())}
              className="rounded-lg bg-[#1B4D3E] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#13382D] whitespace-nowrap shrink-0"
            >
              {isSignedIn ? 'Open Dashboard' : 'Sign In'}
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="mx-auto max-w-[1200px] px-6 py-12 md:py-20">
        <div className="grid items-stretch gap-10 lg:grid-cols-12">
          <div className="flex flex-col justify-center lg:col-span-6">
            <p className="text-xs font-medium tracking-wide text-[#1B4D3E]">
              Marinduque, Philippines · Direct Agricultural Ecosystem
            </p>
            <h1 className="mt-4 max-w-xl text-balance text-4xl font-semibold leading-[1.08] tracking-tight text-[#142119] sm:text-5xl lg:text-[3.5rem]">
              Grow More. Earn More. Connect More.
            </h1>
            <p className="mt-5 max-w-lg text-base leading-relaxed text-[#526056]">
              AgriGo connects local farmers, buyers, cooperatives, and delivery riders in one
              direct marketplace—paired with crop diversification guides, farm planning tools,
              and a bilingual agricultural learning assistant.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onEnterApp('marketplace')}
                className="inline-flex items-center gap-2 rounded-lg bg-[#1B4D3E] px-6 py-3 text-sm font-medium text-white transition-colors hover:bg-[#13382D] whitespace-nowrap"
              >
                Explore Marketplace
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => (isSignedIn ? onEnterApp('profile') : onSignIn())}
                className="rounded-lg border border-[#E0E6E1] bg-white px-6 py-3 text-sm font-medium text-[#142119] transition-colors hover:bg-[#F2F5F2] whitespace-nowrap"
              >
                Register Your Farm
              </button>
              <PWAInstallButton />
            </div>
            <p className="mt-6 text-xs text-[#526056]">
              Free farmer registration · Free basic product listings · 3% fee only on completed orders
            </p>
          </div>

          <div className="lg:col-span-6">
            <div className="h-full overflow-hidden rounded-2xl bg-[#EAF1EE]">
              <img
                src={HERO_IMAGE}
                alt="Coconut and intercropped vegetable farm in Marinduque, Philippines"
                referrerPolicy="no-referrer"
                className="h-full min-h-[300px] w-full object-cover lg:min-h-[440px]"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Find Fresh Agricultural Products */}
      <section id="products" className="border-t border-[#E0E6E1] bg-white py-16 md:py-20">
        <div className="mx-auto max-w-[1200px] px-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h2 className="text-3xl font-semibold tracking-tight text-[#142119]">
                Find fresh agricultural products
              </h2>
              <p className="mt-2 max-w-xl text-sm text-[#526056]">
                Browse 11 agricultural categories harvested across Boac, Buenavista, Gasan,
                Mogpog, Santa Cruz, and Torrijos.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onEnterApp('marketplace')}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#1B4D3E] hover:underline whitespace-nowrap"
            >
              View all categories
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {showcaseCategories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => onEnterApp('marketplace', cat.id)}
                className="group text-left"
              >
                <div className="overflow-hidden rounded-xl border border-[#E0E6E1] bg-[#F2F5F2]">
                  <ResilientImage
                    src={cat.image}
                    category={cat.id}
                    alt={cat.label}
                    aspectClass="aspect-[4/3]"
                    className="transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                </div>
                <h3 className="mt-3 text-base font-semibold text-[#142119] group-hover:text-[#1B4D3E]">
                  {cat.shortLabel}
                </h3>
                <p className="mt-0.5 text-xs text-[#526056]">{cat.label}</p>
              </button>
            ))}
          </div>

          {/* Live Featured Listings from Firestore */}
          <div className="mt-14 border-t border-[#E0E6E1] pt-10">
            <div className="flex items-center justify-between gap-4">
              <h3 className="text-xl font-semibold text-[#142119]">Current marketplace listings</h3>
              <button
                type="button"
                onClick={() => onEnterApp('marketplace')}
                className="text-sm font-medium text-[#1B4D3E] hover:underline whitespace-nowrap"
              >
                Open marketplace
              </button>
            </div>
            {featuredProducts.length === 0 ? (
              <p className="mt-4 rounded-xl border border-[#E0E6E1] bg-[#FAFBF9] px-6 py-8 text-sm text-[#526056]">
                No live farmer listings have been published yet. Registered farmers can list fresh
                harvests for free directly inside the marketplace.
              </p>
            ) : (
              <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {featuredProducts.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onEnterApp('marketplace', item.category)}
                    className="overflow-hidden rounded-xl border border-[#E0E6E1] bg-[#FAFBF9] text-left transition-colors hover:border-[#1B4D3E]/40"
                  >
                    <ResilientImage
                      mediaId={item.imageIds?.[0]}
                      category={item.category}
                      alt={item.title}
                      aspectClass="aspect-[4/3]"
                    />
                    <div className="p-4">
                      <p className="text-xs text-[#526056]">
                        {item.municipality || 'Marinduque'} · {HARVEST_STATUS_LABEL[item.harvestStatus].split('·')[0].trim()}
                      </p>
                      <h4 className="mt-1 truncate text-base font-semibold text-[#142119]">
                        {item.title}
                      </h4>
                      <p className="mt-2 font-mono text-sm font-medium text-[#1B4D3E] tabular-nums">
                        {formatPHP(item.price)} / {item.unit}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* How AgriGo Works */}
      <section id="how-it-works" className="mx-auto max-w-[1200px] px-6 py-16 md:py-20">
        <div className="max-w-2xl">
          <h2 className="text-3xl font-semibold tracking-tight text-[#142119]">
            How AgriGo works
          </h2>
          <p className="mt-2 text-sm text-[#526056]">
            Practical tools designed for real farm workflows, low-bandwidth phones, and direct trade.
          </p>
        </div>

        <div className="mt-10 grid gap-8 border-t border-[#E0E6E1] pt-10 md:grid-cols-3">
          <div>
            <Sprout className="h-6 w-6 text-[#1B4D3E]" />
            <h3 className="mt-4 text-lg font-semibold text-[#142119]">
              01. Create your farm profile
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#526056]">
              Register your farm location, primary and secondary crops, and apply for admin-reviewed
              verification. Registration and basic listings are free.
            </p>
          </div>
          <div>
            <Truck className="h-6 w-6 text-[#1B4D3E]" />
            <h3 className="mt-4 text-lg font-semibold text-[#142119]">
              02. Trade and coordinate delivery
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#526056]">
              Buyers reserve pre-harvest or ready-to-harvest stock with cash-on-delivery or pickup.
              Local riders accept delivery jobs with proof of handoff.
            </p>
          </div>
          <div>
            <Users className="h-6 w-6 text-[#1B4D3E]" />
            <h3 className="mt-4 text-lg font-semibold text-[#142119]">
              03. Plan crops and grow together
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#526056]">
              Track planting calendars, log farm expenses, consult bilingual intercropping guidance,
              and coordinate collective harvests through cooperatives.
            </p>
          </div>
        </div>
      </section>

      {/* Discover Local Farmers */}
      <section id="farmers" className="border-t border-[#E0E6E1] bg-white py-16 md:py-20">
        <div className="mx-auto max-w-[1200px] px-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h2 className="text-3xl font-semibold tracking-tight text-[#142119]">
                Discover local farmers
              </h2>
              <p className="mt-2 max-w-xl text-sm text-[#526056]">
                Every farmer profile shown here belongs to a real registered account. Verification
                badges appear only after administrator review.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onEnterApp('farmers')}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#1B4D3E] hover:underline whitespace-nowrap"
            >
              Browse directory
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          {localFarmers.length === 0 ? (
            <div className="mt-8 rounded-xl border border-[#E0E6E1] bg-[#FAFBF9] p-8">
              <p className="text-sm text-[#526056]">
                Be among the first farmers in Marinduque to create a digital farm profile on AgriGo.
                No placeholder or fabricated farm profiles are displayed.
              </p>
              <button
                type="button"
                onClick={() => (isSignedIn ? onEnterApp('profile') : onSignIn())}
                className="mt-4 rounded-lg bg-[#1B4D3E] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#13382D]"
              >
                Create Farmer Profile
              </button>
            </div>
          ) : (
            <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {localFarmers.map((farmer) => (
                <button
                  key={farmer.uid}
                  type="button"
                  onClick={() => onEnterApp('farmers')}
                  className="overflow-hidden rounded-xl border border-[#E0E6E1] bg-[#FAFBF9] text-left transition-colors hover:border-[#1B4D3E]/40"
                >
                  <ResilientImage
                    mediaId={farmer.coverMediaId || farmer.avatarMediaId}
                    alt={farmer.farmName || farmer.displayName}
                    aspectClass="aspect-[16/9]"
                  />
                  <div className="p-5">
                    <VerificationText status={farmer.verificationStatus} />
                    <h3 className="mt-1.5 text-lg font-semibold text-[#142119]">
                      {farmer.farmName || farmer.displayName}
                    </h3>
                    <p className="mt-1 flex items-center gap-1 text-xs text-[#526056]">
                      <MapPin className="h-3.5 w-3.5" />
                      {[farmer.barangay, farmer.municipality, farmer.province].filter(Boolean).join(', ') || 'Location not set'}
                    </p>
                    {farmer.primaryCrops && farmer.primaryCrops.length > 0 && (
                      <p className="mt-3 text-xs text-[#526056]">
                        Crops: {farmer.primaryCrops.slice(0, 4).join(' · ')}
                      </p>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Crop Diversification Education */}
      <section id="diversification" className="mx-auto max-w-[1200px] px-6 py-16 md:py-20">
        <div className="grid items-stretch gap-10 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="h-full overflow-hidden rounded-2xl bg-[#EAF1EE]">
              <img
                src={INTERCROPPING_IMAGE}
                alt="Coconut-based intercropping rows with banana, taro, ginger, and vegetables"
                referrerPolicy="no-referrer"
                className="h-full min-h-[280px] w-full object-cover"
              />
            </div>
          </div>
          <div className="flex flex-col justify-center lg:col-span-5">
            <p className="text-xs font-medium text-[#1B4D3E]">Coconut Farmer Program</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-[#142119]">
              Crop diversification and multi-cropping guides
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#526056]">
              Explore practical educational notes on growing kamote, ube, cassava, banana, ginger,
              and vegetables between mature coconut rows—plus cost-planning calculators designed
              around real local conditions.
            </p>
            <ul className="mt-5 space-y-2.5 border-t border-[#E0E6E1] pt-5 text-sm text-[#142119]">
              {COCONUT_AND_FARM_GUIDES.slice(0, 3).map((guide) => (
                <li key={guide.id} className="flex items-start justify-between gap-4">
                  <span>{guide.title}</span>
                  <span className="text-xs text-[#526056] whitespace-nowrap">{guide.readTime}</span>
                </li>
              ))}
            </ul>
            <div className="mt-7 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => onEnterApp('farm_manager')}
                className="rounded-lg bg-[#1B4D3E] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#13382D]"
              >
                Open Learning Library
              </button>
              <button
                type="button"
                onClick={() => onEnterApp('assistant')}
                className="rounded-lg border border-[#E0E6E1] bg-white px-5 py-2.5 text-sm font-medium text-[#142119] hover:bg-[#F2F5F2]"
              >
                Ask AI Assistant
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Join AgriGo CTA */}
      <section id="join" className="border-t border-[#E0E6E1] bg-[#1B4D3E] py-16 text-white">
        <div className="mx-auto flex max-w-[1200px] flex-col items-start justify-between gap-8 px-6 md:flex-row md:items-center">
          <div className="max-w-xl">
            <h2 className="text-3xl font-semibold tracking-tight text-white">
              Ready to connect your farm or kitchen directly?
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#D8E5DF]">
              Join as a farmer, buyer, agricultural seller, rider, cooperative, or organization.
              Basic access for farmers stays free.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => (isSignedIn ? onEnterApp('dashboard') : onSignIn())}
              className="rounded-lg bg-white px-6 py-3 text-sm font-semibold text-[#1B4D3E] transition-colors hover:bg-[#EAF1EE] whitespace-nowrap"
            >
              {isSignedIn ? 'Go to Dashboard' : 'Join AgriGo Free'}
            </button>
            <button
              type="button"
              onClick={() => onEnterApp('community')}
              className="rounded-lg border border-white/30 px-6 py-3 text-sm font-medium text-white transition-colors hover:bg-white/10 whitespace-nowrap"
            >
              Explore Community
            </button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#E0E6E1] bg-[#FAFBF9] py-12">
        <div className="mx-auto grid max-w-[1200px] gap-8 px-6 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <div className="flex items-center gap-2 text-lg font-semibold font-display text-[#142119]">
              <AgriGoLogo className="h-6 w-6" />
              AgriGo
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[#526056]">
              Grow More. Earn More. Connect More. Built for Marinduque and agricultural communities
              across the Philippines.
            </p>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-[#142119]">Platform</h3>
            <ul className="mt-3 space-y-2 text-xs text-[#526056]">
              <li><button type="button" onClick={() => onEnterApp('marketplace')} className="hover:text-[#142119]">Marketplace</button></li>
              <li><button type="button" onClick={() => onEnterApp('farmers')} className="hover:text-[#142119]">Local Farmers</button></li>
              <li><button type="button" onClick={() => onEnterApp('farm_manager')} className="hover:text-[#142119]">Farm Planner</button></li>
              <li><button type="button" onClick={() => onEnterApp('delivery')} className="hover:text-[#142119]">Delivery Logistics</button></li>
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-[#142119]">Ecosystem</h3>
            <ul className="mt-3 space-y-2 text-xs text-[#526056]">
              <li><button type="button" onClick={() => onEnterApp('assistant')} className="hover:text-[#142119]">AI Farming Assistant</button></li>
              <li><button type="button" onClick={() => onEnterApp('community')} className="hover:text-[#142119]">Community & Coops</button></li>
              <li><button type="button" onClick={() => onEnterApp('revenue')} className="hover:text-[#142119]">Pricing & Commissions</button></li>
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-[#142119]">Support & Policies</h3>
            <ul className="mt-3 space-y-2 text-xs text-[#526056]">
              <li><button type="button" onClick={() => setLegalModal('privacy')} className="hover:text-[#142119]">Privacy Policy</button></li>
              <li><button type="button" onClick={() => setLegalModal('terms')} className="hover:text-[#142119]">Terms of Use</button></li>
              <li><span>Independent platform · No unverified government affiliation</span></li>
            </ul>
          </div>
        </div>
        <div className="mx-auto mt-10 max-w-[1200px] border-t border-[#E0E6E1] px-6 pt-6 text-xs text-[#526056]">
          © {new Date().getFullYear()} AgriGo. Initial service area: Marinduque, Philippines.
        </div>
      </footer>

      <Modal
        open={legalModal === 'privacy'}
        title="AgriGo Privacy Policy"
        onClose={() => setLegalModal(null)}
      >
        <div className="space-y-3 text-sm leading-relaxed text-[#526056]">
          <p>AgriGo separates private account information (email, phone number, home address) from public farm storefronts. Only authorized account owners and administrators can read private contact fields.</p>
          <p>Live delivery GPS coordinates are only collected when a rider explicitly consents during an active delivery. Uploaded crop photographs for the AI assistant are used solely to generate an educational observation and are not stored on AI provider servers.</p>
          <p>Users may request updates to their profile or delete uploaded media assets at any time inside their Profile settings.</p>
        </div>
      </Modal>

      <Modal
        open={legalModal === 'terms'}
        title="AgriGo Terms of Use"
        onClose={() => setLegalModal(null)}
      >
        <div className="space-y-3 text-sm leading-relaxed text-[#526056]">
          <p>Farmer registration and basic marketplace listings are free. Optional premium tools and the default 3% commission apply only when confirmed on completed transactions or authorized subscription requests.</p>
          <p>AgriGo does not guarantee harvest yields, market prices, or buyer profits. Crop observations from the AI assistant are educational references and do not replace advice from qualified agricultural technicians.</p>
          <p>Do not upload deceptive listings, falsified verification claims, or harmful chemical recommendations. Administrators may moderate flagged posts and handle transaction disputes.</p>
        </div>
      </Modal>
    </div>
  );
};
