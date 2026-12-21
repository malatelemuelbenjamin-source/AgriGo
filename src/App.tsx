import React, { useEffect, useState } from 'react';
import {
  Bell,
  Bot,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Shield,
  ShoppingBag,
  Sprout,
  Store,
  Truck,
  UserCircle2,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import type { AppView, ProductCategory, ProfileSection } from './lib/types';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { AboutPage } from './pages/AboutPage';
import { ContactPage } from './pages/ContactPage';
import { FarmerPublicProfilePage } from './pages/FarmerPublicProfilePage';
import { MarketplacePage } from './pages/MarketplacePage';
import { FarmerStorefrontPage } from './pages/FarmerStorefrontPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { CartPage } from './pages/CartPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { OrderDetailPage } from './pages/OrderDetailPage';
import { HelpCenterPage, PrivacyPolicyPage, TermsPage } from './pages/LegalPages';
import { CoconutGuidePage } from './pages/CoconutGuidePage';
import { RiderRegisterPage } from './pages/RiderRegisterPage';
import { RiderDashboardPage } from './pages/RiderDashboardPage';
import { DeliveryTrackingPage } from './pages/DeliveryTrackingPage';
import { AdminLogisticsPage } from './pages/AdminLogisticsPage';
import { AdminAiPage } from './pages/AdminAiPage';
import { AdminRevenuePage } from './pages/AdminRevenuePage';
import { CommunityPortalPage } from './pages/CommunityPortalPage';
import { OrganizationsPortalPage } from './pages/OrganizationsPortalPage';
import { GovernmentPortalPage } from './pages/GovernmentPortalPage';
import { MarketPricesPage } from './pages/MarketPricesPage';
import { ProductTracePage } from './pages/ProductTracePage';
import { DeveloperApiPage } from './pages/DeveloperApiPage';
import { Header } from './components/shared/Header';
import { Footer } from './components/shared/Footer';
import { ProtectedRoute } from './components/shared/ProtectedRoute';
import { OnboardingModal } from './components/OnboardingModal';
import { DashboardView } from './components/DashboardView';
import { ProductManagerView } from './components/ProductManagerView';
import { MarketplaceView } from './components/MarketplaceView';
import { FarmersDirectoryView } from './components/FarmersDirectoryView';
import { ProfileView } from './components/ProfileView';
import { OrdersView } from './components/OrdersView';
import { FarmManagerView } from './components/FarmManagerView';
import { DeliveryView } from './components/DeliveryView';
import { AssistantView } from './components/AssistantView';
import { CommunityView } from './components/CommunityView';
import { RevenueView } from './components/RevenueView';
import { AdminView } from './components/AdminView';
import { CartDrawer } from './components/CartDrawer';
import {
  AgriGoLogo,
  ErrorBoundary,
  Modal,
  OfflineIndicator,
  PWAInstallButton,
} from './components/ui/Primitives';

const KNOWN_PATHS = new Set([
  '/',
  '/login',
  '/register',
  '/marketplace',
  '/farmers',
  '/about',
  '/contact',
  '/help',
  '/privacy',
  '/terms',
  '/dashboard',
  '/dashboard/products',
  '/dashboard/farm-management',
  '/dashboard/farm-management/coconut-guide',
  '/dashboard/ai-assistant',
  '/cart',
  '/checkout',
  '/orders',
  '/rider/register',
  '/rider/dashboard',
  '/admin/logistics',
  '/admin/ai',
  '/admin/revenue',
  '/community',
  '/organizations',
  '/cooperatives',
  '/government',
  '/government/dashboard',
  '/prices',
  '/developers',
]);

const FARMER_PROFILE_PATH_RE = /^\/farmers\/([a-zA-Z0-9_-]+)$/;
const STOREFRONT_PATH_RE = /^\/store\/([a-zA-Z0-9_-]+)$/;
const PRODUCT_DETAIL_PATH_RE = /^\/product\/([a-zA-Z0-9_-]+)$/;
const TRACE_PATH_RE = /^\/trace\/([a-zA-Z0-9_-]+)$/;
const ORDER_DETAIL_PATH_RE = /^\/orders\/([a-zA-Z0-9_-]+)$/;
const DELIVERY_PATH_RE = /^\/delivery\/([a-zA-Z0-9_-]+)$/;
const COOP_DETAIL_PATH_RE = /^\/cooperatives\/([a-zA-Z0-9_-]+)$/;

function normalizePath(raw: string): string {
  const clean = raw.replace(/\/+$/, '') || '/';
  if (KNOWN_PATHS.has(clean)) return clean;
  if (FARMER_PROFILE_PATH_RE.test(clean)) return clean;
  if (STOREFRONT_PATH_RE.test(clean)) return clean;
  if (PRODUCT_DETAIL_PATH_RE.test(clean)) return clean;
  if (TRACE_PATH_RE.test(clean)) return clean;
  if (ORDER_DETAIL_PATH_RE.test(clean)) return clean;
  if (DELIVERY_PATH_RE.test(clean)) return clean;
  if (COOP_DETAIL_PATH_RE.test(clean)) return clean;
  return '/';
}

const AppShell: React.FC = () => {
  const {
    firebaseUser,
    isAdmin,
    publicProfile,
    needsOnboarding,
    cart,
    notifications,
    unreadCount,
    logOut,
    markNotificationRead,
    authError,
  } = useAuth();

  const [path, setPath] = useState<string>(() => normalizePath(window.location.pathname));
  const [dashTab, setDashTab] = useState<AppView>(() => {
    const initial = normalizePath(window.location.pathname);
    if (initial === '/dashboard/products') return 'my_products';
    if (initial === '/dashboard/farm-management' || initial === '/dashboard/farm-management/coconut-guide') {
      return 'farm_manager';
    }
    if (initial === '/dashboard/ai-assistant') return 'assistant';
    return 'dashboard';
  });
  const [profileSection, setProfileSection] = useState<ProfileSection | null>(null);
  const [marketCategory, setMarketCategory] = useState<ProductCategory | 'all'>('all');
  const [marketSellerId, setMarketSellerId] = useState<string | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [dashMenuOpen, setDashMenuOpen] = useState(false);

  useEffect(() => {
    const onPop = () => {
      const next = normalizePath(window.location.pathname);
      setPath(next);
      if (next === '/dashboard/products') setDashTab('my_products');
      else if (next === '/dashboard/farm-management' || next === '/dashboard/farm-management/coconut-guide') {
        setDashTab('farm_manager');
      } else if (next === '/dashboard/ai-assistant') {
        setDashTab('assistant');
      } else if (next === '/dashboard') {
        setDashTab('dashboard');
      }
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = (nextPath: string, cat?: ProductCategory) => {
    const normalized = normalizePath(nextPath);
    if (cat) setMarketCategory(cat);
    if (normalized === '/marketplace' && !cat) setMarketSellerId(null);
    if (window.location.pathname !== normalized) {
      window.history.pushState({}, '', normalized);
    }
    if (normalized === '/dashboard/ai-assistant') setDashTab('assistant');
    setPath(normalized);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openDashboardView = (tab: AppView, section?: ProfileSection) => {
    setDashTab(tab);
    setProfileSection(section ?? null);
    if (tab === 'my_products') navigate('/dashboard/products');
    else if (tab === 'farm_manager') navigate('/dashboard/farm-management');
    else if (tab === 'assistant') navigate('/dashboard/ai-assistant');
    else if (tab === 'orders') navigate('/orders');
    else navigate('/dashboard');
  };

  const farmerProfileMatch = FARMER_PROFILE_PATH_RE.exec(path);
  const activeFarmerUid = farmerProfileMatch?.[1] ?? null;
  const storefrontMatch = STOREFRONT_PATH_RE.exec(path);
  const activeStorefrontUid = storefrontMatch?.[1] ?? null;
  const productDetailMatch = PRODUCT_DETAIL_PATH_RE.exec(path);
  const activeProductId = productDetailMatch?.[1] ?? null;
  const traceMatch = TRACE_PATH_RE.exec(path);
  const activeTraceProductId = traceMatch?.[1] ?? null;
  const orderDetailMatch = ORDER_DETAIL_PATH_RE.exec(path);
  const activeOrderId = orderDetailMatch?.[1] ?? null;
  const deliveryMatch = DELIVERY_PATH_RE.exec(path);
  const activeDeliveryId = deliveryMatch?.[1] ?? null;
  const coopDetailMatch = COOP_DETAIL_PATH_RE.exec(path);
  const activeCoopId = coopDetailMatch?.[1] ?? null;

  const dashNavGroups: {
    label: string;
    items: { id: AppView; label: string; icon: React.ComponentType<{ className?: string }> }[];
  }[] = [
    {
      label: 'Workspace',
      items: [
        { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
        { id: 'my_products', label: 'My Products', icon: Package },
        { id: 'farm_manager', label: 'Farm & Guides', icon: Sprout },
        { id: 'assistant', label: 'AI Assistant', icon: Bot },
      ],
    },
    {
      label: 'Operations',
      items: [
        { id: 'marketplace', label: 'Marketplace', icon: Store },
        { id: 'orders', label: 'Orders', icon: ShoppingBag },
        { id: 'delivery', label: 'Delivery', icon: Truck },
        { id: 'revenue', label: 'Pricing & Fees', icon: Wallet },
      ],
    },
    {
      label: 'Ecosystem',
      items: [
        { id: 'farmers', label: 'Local Farmers', icon: Sprout },
        { id: 'community', label: 'Community', icon: Users },
        { id: 'profile', label: 'Farm Profile', icon: UserCircle2 },
      ],
    },
    ...(isAdmin
      ? [
          {
            label: 'Administration',
            items: [{ id: 'admin' as AppView, label: 'Admin', icon: Shield }],
          },
        ]
      : []),
  ];

  // Protected /dashboard workspace preserving all existing modules
  if (
    path === '/dashboard' ||
    path === '/dashboard/products' ||
    path === '/dashboard/farm-management' ||
    path === '/dashboard/farm-management/coconut-guide' ||
    path === '/dashboard/ai-assistant'
  ) {
    return (
      <ProtectedRoute onRedirectLogin={() => navigate('/login')}>
        <div className="flex min-h-screen bg-[#F7FAF7] text-[#111E15]">
          <aside className="hidden w-60 shrink-0 flex-col border-r border-[#E2EAE4] bg-white lg:flex">
            <div className="flex items-center justify-between border-b border-[#E2EAE4] px-5 py-4">
              <button
                type="button"
                onClick={() => navigate('/')}
                className="flex items-center gap-2 font-display text-lg font-bold text-[#14532D]"
              >
                <AgriGoLogo className="h-6 w-6" />
                AgriGo
              </button>
            </div>
            <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
              {dashNavGroups.map((group) => (
                <div key={group.label}>
                  <p className="mb-1.5 px-3 text-[10px] font-semibold tracking-wider text-[#64766A] uppercase">
                    {group.label}
                  </p>
                  <div className="space-y-0.5">
                    {group.items.map((item) => {
                      const active = dashTab === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => openDashboardView(item.id)}
                          className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm transition-colors whitespace-nowrap ${
                            active
                              ? 'bg-[#ECFDF5] font-semibold text-[#15803D]'
                              : 'font-medium text-[#4B5D51] hover:bg-[#F7FAF7] hover:text-[#111E15]'
                          }`}
                        >
                          <item.icon className={`h-4 w-4 shrink-0 ${active ? 'text-[#15803D]' : 'text-[#64766A]'}`} />
                          {item.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </nav>
            <div className="space-y-3 border-t border-[#E0E5DC] p-4">
              <PWAInstallButton compact />
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-[#142119]">
                    {publicProfile?.displayName || firebaseUser?.displayName || 'Member'}
                  </p>
                  <p className="truncate text-[11px] capitalize text-[#4E5D53]">
                    {publicProfile?.role || 'Account'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await logOut();
                    navigate('/');
                  }}
                  aria-label="Sign out"
                  className="rounded-lg p-1.5 text-[#4E5D53] hover:bg-[#F3F4EE]"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            </div>
          </aside>

          <div className="flex min-w-0 flex-1 flex-col">
            <header className="sticky top-0 z-30 flex items-center justify-between border-b border-[#E0E5DC] bg-white/95 px-4 py-3 backdrop-blur-sm sm:px-6">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setDashMenuOpen(true)}
                  aria-label="Open dashboard menu"
                  className="rounded-lg p-1.5 text-[#4E5D53] hover:bg-[#F3F4EE] lg:hidden"
                >
                  <Menu className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/')}
                  className="flex items-center gap-2 font-display text-base font-semibold text-[#14532D] lg:hidden"
                >
                  <AgriGoLogo className="h-5 w-5" />
                  AgriGo
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setNotifOpen(true)}
                  aria-label="Notifications"
                  className="rounded-lg border border-[#E0E5DC] px-3 py-1.5 text-xs font-medium text-[#142119] hover:bg-[#F3F4EE]"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Bell className="h-4 w-4 text-[#14532D]" />
                    {unreadCount > 0 && <span className="font-mono tabular-nums">{unreadCount}</span>}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setCartOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E0E5DC] px-3 py-1.5 text-xs font-medium text-[#142119] hover:bg-[#F3F4EE] whitespace-nowrap"
                >
                  <ShoppingBag className="h-4 w-4 text-[#14532D]" />
                  Cart <span className="font-mono tabular-nums">({cart.length})</span>
                </button>
              </div>
            </header>

            <main key={dashTab} className="agrigo-enter mx-auto w-full max-w-[1200px] flex-1 px-4 py-6 pb-24 sm:px-6 md:py-8 lg:pb-10">
              {dashTab === 'dashboard' && (
                <DashboardView
                  onNavigate={openDashboardView}
                  onViewPublicProfile={(uid) => navigate(`/farmers/${uid}`)}
                  onViewStorefront={(uid) => navigate(`/store/${uid}`)}
                  onSignIn={() => navigate('/login')}
                />
              )}
              {dashTab === 'my_products' && (
                <ProductManagerView
                  onSignIn={() => navigate('/login')}
                  onViewProduct={(productId) => navigate(`/product/${productId}`)}
                  onViewStorefront={(uid) => navigate(`/store/${uid}`)}
                />
              )}
              {dashTab === 'marketplace' && (
                <MarketplaceView
                  initialCategory={marketCategory}
                  initialSellerId={marketSellerId}
                  onSignIn={() => navigate('/login')}
                  onOpenCart={() => setCartOpen(true)}
                />
              )}
              {dashTab === 'farmers' && (
                <FarmersDirectoryView
                  onViewProfile={(uid) => navigate(`/farmers/${uid}`)}
                  onViewStorefront={(sellerId) => navigate(`/store/${sellerId}`)}
                />
              )}
              {dashTab === 'orders' && (
                <OrdersView
                  onSignIn={() => navigate('/login')}
                  onViewOrder={(orderId) => navigate(`/orders/${orderId}`)}
                />
              )}
              {dashTab === 'farm_manager' &&
                (path === '/dashboard/farm-management/coconut-guide' ? (
                  <CoconutGuidePage onBack={() => navigate('/dashboard/farm-management')} />
                ) : (
                  <FarmManagerView
                    onSignIn={() => navigate('/login')}
                    onNavigate={navigate}
                  />
                ))}
              {dashTab === 'delivery' && (
                <DeliveryView
                  onSignIn={() => navigate('/login')}
                  onNavigate={navigate}
                />
              )}
              {dashTab === 'assistant' && (
                <AssistantView
                  onSignIn={() => navigate('/login')}
                  onNavigate={navigate}
                />
              )}
              {dashTab === 'community' && <CommunityView onSignIn={() => navigate('/login')} />}
              {dashTab === 'revenue' && <RevenueView onSignIn={() => navigate('/login')} />}
              {dashTab === 'profile' && (
                <ProfileView
                  onSignIn={() => navigate('/login')}
                  focusSection={profileSection}
                  onViewPublicProfile={(uid) => navigate(`/farmers/${uid}`)}
                />
              )}
              {dashTab === 'admin' && (
                <AdminView
                  onViewOrder={(orderId) => navigate(`/orders/${orderId}`)}
                  onOpenLogistics={() => navigate('/admin/logistics')}
                  onOpenAi={() => navigate('/admin/ai')}
                  onOpenRevenue={() => navigate('/admin/revenue')}
                  onOpenCommunity={() => navigate('/community')}
                  onOpenOrganizations={() => navigate('/organizations')}
                  onOpenGovernment={() => navigate('/government/dashboard')}
                />
              )}
            </main>

            <nav className="fixed right-0 bottom-0 left-0 z-30 flex items-center justify-around border-t border-[#E0E5DC] bg-white px-2 py-1.5 lg:hidden">
              {[
                { id: 'dashboard' as AppView, label: 'Home', icon: LayoutDashboard },
                { id: 'marketplace' as AppView, label: 'Market', icon: Store },
                { id: 'farm_manager' as AppView, label: 'Farm', icon: Sprout },
                { id: 'assistant' as AppView, label: 'AI', icon: Bot },
                { id: 'orders' as AppView, label: 'Orders', icon: Package },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => openDashboardView(item.id)}
                  className={`flex flex-col items-center gap-0.5 px-2 py-1 text-[10px] font-medium ${
                    dashTab === item.id ? 'text-[#14532D]' : 'text-[#4E5D53]'
                  }`}
                >
                  <item.icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </button>
              ))}
            </nav>
          </div>

          {dashMenuOpen && (
            <div className="fixed inset-0 z-50 flex bg-[#142119]/45 lg:hidden" onClick={() => setDashMenuOpen(false)}>
              <div className="flex h-full w-64 flex-col bg-white p-4 shadow-xl" onClick={(e) => e.stopPropagation()}>
                <div className="mb-4 flex items-center justify-between border-b border-[#E0E5DC] pb-3">
                  <span className="flex items-center gap-2 font-display text-lg font-semibold text-[#14532D]">
                    <AgriGoLogo className="h-6 w-6" />
                    AgriGo
                  </span>
                  <button type="button" onClick={() => setDashMenuOpen(false)} aria-label="Close menu">
                    <X className="h-5 w-5 text-[#4E5D53]" />
                  </button>
                </div>
                <div className="flex-1 space-y-5 overflow-y-auto">
                  {dashNavGroups.map((group) => (
                    <div key={group.label}>
                      <p className="mb-1.5 px-3 text-[10px] font-semibold tracking-wider text-[#6B7A70] uppercase">
                        {group.label}
                      </p>
                      <div className="space-y-0.5">
                        {group.items.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              openDashboardView(item.id);
                              setDashMenuOpen(false);
                            }}
                            className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm ${
                              dashTab === item.id
                                ? 'bg-[#ECFDF3] font-semibold text-[#14532D]'
                                : 'font-medium text-[#4E5D53]'
                            }`}
                          >
                            <item.icon className="h-4 w-4" />
                            {item.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          <Modal open={notifOpen} title="Notifications" onClose={() => setNotifOpen(false)}>
            {notifications.length === 0 ? (
              <p className="py-6 text-center text-sm text-[#4E5D53]">No notifications yet.</p>
            ) : (
              <ul className="divide-y divide-[#E0E5DC]">
                {notifications.map((n) => (
                  <li key={n.id} className="flex items-start justify-between gap-3 py-3">
                    <div>
                      <p className="text-sm font-semibold text-[#142119]">{n.title}</p>
                      <p className="mt-0.5 text-xs text-[#4E5D53]">{n.message}</p>
                    </div>
                    {!n.read && (
                      <button
                        type="button"
                        onClick={() => markNotificationRead(n.id)}
                        className="text-xs font-medium text-[#14532D] whitespace-nowrap"
                      >
                        Mark read
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Modal>

          <CartDrawer
            open={cartOpen}
            onClose={() => setCartOpen(false)}
            onOpenCartPage={() => navigate('/cart')}
            onOpenCheckoutPage={() => navigate('/checkout')}
            onSignIn={() => navigate('/login')}
          />

          <OnboardingModal open={needsOnboarding} />
          <OfflineIndicator />
        </div>
      </ProtectedRoute>
    );
  }

  // Public Layout (Header + Route Page + Footer)
  return (
    <div className="flex min-h-screen flex-col bg-[#F7FAF7] text-[#111E15]">
      <Header currentPath={path} onNavigate={navigate} />

      {authError && (
        <div className="border-b border-[#9B2C2C]/20 bg-[#FFF5F5] px-6 py-2 text-xs text-[#9B2C2C]">
          Authentication notice: {authError}
        </div>
      )}

      <main key={path} className="agrigo-enter flex-1">
        {path === '/' && <HomePage onNavigate={navigate} />}
        {path === '/login' && <LoginPage onNavigate={navigate} />}
        {path === '/register' && <RegisterPage onNavigate={navigate} />}
        {path === '/about' && <AboutPage onNavigate={navigate} />}
        {path === '/contact' && <ContactPage onNavigate={navigate} />}
        {path === '/help' && <HelpCenterPage onNavigate={navigate} />}
        {path === '/privacy' && <PrivacyPolicyPage />}
        {path === '/terms' && <TermsPage />}
        {path === '/marketplace' && (
          <MarketplacePage
            initialCategory={marketCategory}
            onNavigate={navigate}
          />
        )}
        {path === '/farmers' && (
          <div className="mx-auto max-w-[1200px] px-5 py-10 sm:px-6">
            <FarmersDirectoryView
              onViewProfile={(uid) => navigate(`/farmers/${uid}`)}
              onViewStorefront={(sellerId) => navigate(`/store/${sellerId}`)}
            />
          </div>
        )}
        {activeFarmerUid && (
          <FarmerPublicProfilePage
            farmerUid={activeFarmerUid}
            onNavigate={navigate}
            onViewMarketplace={(sellerId) => navigate(`/store/${sellerId}`)}
          />
        )}
        {activeStorefrontUid && (
          <FarmerStorefrontPage
            farmerUid={activeStorefrontUid}
            onNavigate={navigate}
          />
        )}
        {activeProductId && (
          <ProductDetailPage
            productId={activeProductId}
            onNavigate={navigate}
          />
        )}
        {activeTraceProductId && (
          <ProductTracePage
            productId={activeTraceProductId}
            onNavigate={navigate}
          />
        )}
        {path === '/prices' && <MarketPricesPage onNavigate={navigate} />}
        {path === '/developers' && <DeveloperApiPage onNavigate={navigate} />}
        {path === '/cart' && <CartPage onNavigate={navigate} />}
        {path === '/checkout' && <CheckoutPage onNavigate={navigate} />}
        {path === '/orders' && (
          <ProtectedRoute onRedirectLogin={() => navigate('/login')}>
            <div className="mx-auto max-w-[1100px] px-5 py-10 sm:px-6">
              <OrdersView
                onSignIn={() => navigate('/login')}
                onViewOrder={(orderId) => navigate(`/orders/${orderId}`)}
              />
            </div>
          </ProtectedRoute>
        )}
        {activeOrderId && (
          <ProtectedRoute onRedirectLogin={() => navigate('/login')}>
            <OrderDetailPage orderId={activeOrderId} onNavigate={navigate} />
          </ProtectedRoute>
        )}
        {path === '/rider/register' && <RiderRegisterPage onNavigate={navigate} />}
        {path === '/rider/dashboard' && (
          <ProtectedRoute onRedirectLogin={() => navigate('/login')}>
            <RiderDashboardPage onNavigate={navigate} />
          </ProtectedRoute>
        )}
        {activeDeliveryId && (
          <ProtectedRoute onRedirectLogin={() => navigate('/login')}>
            <DeliveryTrackingPage deliveryId={activeDeliveryId} onNavigate={navigate} />
          </ProtectedRoute>
        )}
        {path === '/admin/logistics' && (
          <ProtectedRoute onRedirectLogin={() => navigate('/login')}>
            <AdminLogisticsPage onNavigate={navigate} />
          </ProtectedRoute>
        )}
        {path === '/admin/ai' && (
          <ProtectedRoute onRedirectLogin={() => navigate('/login')}>
            <AdminAiPage onNavigate={navigate} />
          </ProtectedRoute>
        )}
        {path === '/admin/revenue' && (
          <ProtectedRoute onRedirectLogin={() => navigate('/login')}>
            <AdminRevenuePage onNavigate={navigate} />
          </ProtectedRoute>
        )}
        {path === '/community' && <CommunityPortalPage onNavigate={navigate} />}
        {(path === '/organizations' || path === '/cooperatives') && (
          <OrganizationsPortalPage onNavigate={navigate} />
        )}
        {activeCoopId && (
          <OrganizationsPortalPage selectedOrgId={activeCoopId} onNavigate={navigate} />
        )}
        {path === '/government' && <GovernmentPortalPage dashboardMode={false} onNavigate={navigate} />}
        {path === '/government/dashboard' && (
          <ProtectedRoute onRedirectLogin={() => navigate('/login')}>
            <GovernmentPortalPage dashboardMode={true} onNavigate={navigate} />
          </ProtectedRoute>
        )}
      </main>

      <Footer onNavigate={navigate} />

      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        onOpenCartPage={() => navigate('/cart')}
        onOpenCheckoutPage={() => navigate('/checkout')}
        onSignIn={() => navigate('/login')}
      />

      <OnboardingModal open={needsOnboarding} />
      <OfflineIndicator />
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <AppShell />
      </AuthProvider>
    </ErrorBoundary>
  );
}
