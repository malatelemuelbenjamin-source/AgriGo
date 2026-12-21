import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  ADMIN_EMAIL,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import { calculateProfileCompletion, DEFAULT_SETTINGS } from '../lib/constants';
import type {
  AppNotification,
  CartItem,
  FarmSizeUnit,
  PlatformSettings,
  PreferredLanguage,
  PublicProfile,
  UserPrivate,
  UserRole,
} from '../lib/types';

const CART_STORAGE_KEY = 'agrigo_cart_v1';

interface AuthContextValue {
  firebaseUser: User | null;
  authReady: boolean;
  isAdmin: boolean;
  privateProfile: UserPrivate | null;
  publicProfile: PublicProfile | null;
  needsOnboarding: boolean;
  settings: PlatformSettings;
  notifications: AppNotification[];
  unreadCount: number;
  cart: CartItem[];
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  logOut: () => Promise<void>;
  completeOnboarding: (payload: {
    role: UserRole;
    displayName: string;
    phone?: string;
    municipality: string;
    barangay: string;
    province: string;
    preferredLanguage?: PreferredLanguage;
    avatarMediaId?: string;
    farmName?: string;
    bio?: string;
    farmLocation?: string;
    farmSize?: number;
    sizeUnit?: FarmSizeUnit;
    landTenure?: string;
    farmingYears?: number;
    primaryActivities?: string[];
    primaryCrops?: string[];
    secondaryCrops?: string[];
    agriculturalProducts?: string[];
    farmingMethods?: string[];
    expectedHarvestPeriods?: string[];
    vehicleType?: string;
  }) => Promise<void>;
  refreshProfiles: () => Promise<void>;
  addToCart: (item: CartItem) => void;
  updateCartQty: (productId: string, qty: number) => void;
  removeFromCart: (productId: string) => void;
  replaceCart: (items: CartItem[]) => void;
  clearCart: () => void;
  markNotificationRead: (id: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [privateProfile, setPrivateProfile] = useState<UserPrivate | null>(null);
  const [publicProfile, setPublicProfile] = useState<PublicProfile | null>(null);
  const [profilesLoaded, setProfilesLoaded] = useState(false);
  const [settings, setSettings] = useState<PlatformSettings>(DEFAULT_SETTINGS);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [authError, setAuthError] = useState<string | null>(null);
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as CartItem[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota issues
    }
  }, [cart]);

  // Public platform settings fetch
  useEffect(() => {
    getDoc(doc(db, 'settings', 'platform'))
      .then((snap) => {
        if (snap.exists()) {
          setSettings({ ...DEFAULT_SETTINGS, ...(snap.data() as PlatformSettings) });
        }
      })
      .catch(() => {
        // Default pricing remains active until admin saves settings
      });
  }, []);

  const loadUserProfiles = useCallback(async (user: User) => {
    try {
      const [privSnap, pubSnap] = await Promise.all([
        getDoc(doc(db, 'users', user.uid)),
        getDoc(doc(db, 'publicProfiles', user.uid)),
      ]);
      setPrivateProfile(privSnap.exists() ? (privSnap.data() as UserPrivate) : null);
      setPublicProfile(pubSnap.exists() ? (pubSnap.data() as PublicProfile) : null);

      const emailAdmin =
        user.emailVerified && user.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase();
      if (emailAdmin) {
        setIsAdmin(true);
      } else {
        const admSnap = await getDoc(doc(db, 'admins', user.uid)).catch(() => null);
        setIsAdmin(Boolean(admSnap?.exists()));
      }
    } catch (error) {
      console.error('Profile load error:', error);
    } finally {
      setProfilesLoaded(true);
    }
  }, []);

  // Real-time load of private persistent cart when authenticated
  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    const uidNow = firebaseUser.uid;
    getDoc(doc(db, 'carts', uidNow))
      .then((snap) => {
        if (!snap.exists()) return;
        const remoteItems = Array.isArray(snap.data()?.items)
          ? (snap.data().items as CartItem[])
          : [];
        if (remoteItems.length === 0) return;
        setCart((local) => {
          const map = new Map<string, CartItem>();
          for (const it of remoteItems) map.set(it.productId, it);
          for (const it of local) {
            if (!map.has(it.productId)) map.set(it.productId, it);
          }
          return Array.from(map.values()).slice(0, 40);
        });
      })
      .catch(() => {
        // Ignore if rules/network block initial sync
      });
  }, [authReady, firebaseUser?.uid]);

  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    const cleanItems = cart.slice(0, 40).map((it) => ({
      productId: it.productId,
      title: it.title,
      unit: it.unit,
      price: it.price,
      quantity: it.quantity,
      minOrderQty: it.minOrderQty,
      availableQty: it.availableQty,
      sellerId: it.sellerId,
      sellerName: it.sellerName,
      farmName: it.farmName || '',
      municipality: it.municipality,
      category: it.category,
      harvestStatus: it.harvestStatus || 'available_now',
      availabilityStatus: it.availabilityStatus || 'confirmed',
      imageId: it.imageId || '',
    }));
    const timer = window.setTimeout(() => {
      setDoc(doc(db, 'carts', firebaseUser.uid), {
        items: cleanItems,
        updatedAt: serverTimestamp(),
      }).catch(() => {
        // Non-blocking sync error
      });
    }, 450);
    return () => window.clearTimeout(timer);
  }, [cart, authReady, firebaseUser?.uid]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setProfilesLoaded(false);
      if (user) {
        await loadUserProfiles(user);
      } else {
        setPrivateProfile(null);
        setPublicProfile(null);
        setIsAdmin(false);
        setNotifications([]);
        setProfilesLoaded(true);
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, [loadUserProfiles]);

  // Real-time notifications for signed-in users
  const uid = firebaseUser?.uid;
  useEffect(() => {
    if (!authReady || !uid) return;
    const q = query(
      collection(db, 'notifications'),
      where('recipientId', '==', uid),
      limit(30)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AppNotification, 'id'>) }));
        items.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
        setNotifications(items);
      },
      (err) => {
        console.warn('Notifications listener:', err.message);
      }
    );
    return () => unsub();
  }, [authReady, uid]);

  const signInWithGoogle = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unable to sign in with Google.';
      setAuthError(msg);
      throw error;
    }
  };

  const logOut = async () => {
    await signOut(auth);
  };

  const completeOnboarding = async (payload: {
    role: UserRole;
    displayName: string;
    phone?: string;
    municipality: string;
    barangay: string;
    province: string;
    preferredLanguage?: PreferredLanguage;
    avatarMediaId?: string;
    farmName?: string;
    bio?: string;
    farmLocation?: string;
    farmSize?: number;
    sizeUnit?: FarmSizeUnit;
    landTenure?: string;
    farmingYears?: number;
    primaryActivities?: string[];
    primaryCrops?: string[];
    secondaryCrops?: string[];
    agriculturalProducts?: string[];
    farmingMethods?: string[];
    expectedHarvestPeriods?: string[];
    vehicleType?: string;
  }) => {
    if (!firebaseUser) {
      throw new Error('Please sign in first.');
    }
    const resolvedEmail =
      firebaseUser.email ||
      firebaseUser.providerData.find((p) => p.email)?.email ||
      '';
    if (!resolvedEmail) {
      throw new Error(
        'Your Google account did not share an email address. Please sign out and sign in again with Google.'
      );
    }
    const cleanName = payload.displayName.trim().slice(0, 120) || firebaseUser.displayName || 'AgriGo Member';
    const cleanPhone = (payload.phone ?? '').trim().slice(0, 40);
    const cleanMuni = payload.municipality.trim().slice(0, 100);
    const cleanBrgy = payload.barangay.trim().slice(0, 100);
    const cleanProv = payload.province.trim().slice(0, 100);
    const cleanFarmName = (payload.farmName ?? '').trim().slice(0, 140);
    const cleanBio = (payload.bio ?? '').trim().slice(0, 1200);
    const lang: PreferredLanguage = payload.preferredLanguage === 'fil' ? 'fil' : 'en';
    const sizeUnit: FarmSizeUnit = payload.sizeUnit === 'sqm' ? 'sqm' : 'hectares';
    const rawSize = typeof payload.farmSize === 'number' && Number.isFinite(payload.farmSize) && payload.farmSize >= 0 ? payload.farmSize : 0;
    const sizeHa = sizeUnit === 'sqm' ? Math.round((rawSize / 10000) * 1000) / 1000 : rawSize;
    const years = typeof payload.farmingYears === 'number' && Number.isFinite(payload.farmingYears) && payload.farmingYears >= 0 ? Math.min(120, payload.farmingYears) : 0;
    const pCrops = (payload.primaryCrops ?? []).slice(0, 16);
    const sCrops = (payload.secondaryCrops ?? []).slice(0, 16);
    const activities = (payload.primaryActivities ?? []).slice(0, 16);
    const agProducts = (payload.agriculturalProducts ?? []).slice(0, 20);
    const methods = (payload.farmingMethods ?? []).slice(0, 12);
    const harvestPeriods = (payload.expectedHarvestPeriods ?? []).slice(0, 12);
    const isFarmRole = payload.role === 'farmer' || payload.role === 'seller' || payload.role === 'cooperative';
    const farmId = `farm_${firebaseUser.uid}`;

    const privData = {
      uid: firebaseUser.uid,
      email: resolvedEmail,
      displayName: cleanName,
      role: payload.role,
      phone: cleanPhone,
      address: [cleanBrgy, cleanMuni, cleanProv].filter(Boolean).join(', ').slice(0, 300),
      preferredLanguage: lang,
      accountStatus: 'active' as const,
      privacyPublicPhone: false,
      privacyPublicLocation: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    const pubBase: Record<string, unknown> = {
      uid: firebaseUser.uid,
      displayName: cleanName,
      role: payload.role,
      farmId: isFarmRole ? farmId : '',
      farmName: cleanFarmName,
      bio: cleanBio,
      municipality: cleanMuni,
      barangay: cleanBrgy,
      province: cleanProv,
      preferredLanguage: lang,
      farmSizeHa: sizeHa,
      sizeUnit,
      landTenure: (payload.landTenure ?? '').trim().slice(0, 80),
      primaryActivities: activities,
      primaryCrops: pCrops,
      secondaryCrops: sCrops,
      agriculturalProducts: agProducts,
      farmingMethods: methods,
      expectedHarvestPeriods: harvestPeriods,
      farmingYears: years,
      vehicleType: (payload.vehicleType ?? '').trim().slice(0, 80),
      serviceMunicipalities: payload.role === 'rider' ? [cleanMuni] : [],
      riderAvailable: payload.role === 'rider',
      verificationStatus: 'not_applied',
      featured: false,
      subscriptionTier: 'free',
      profileCompletion: calculateProfileCompletion({
        displayName: cleanName,
        farmName: cleanFarmName,
        bio: cleanBio,
        municipality: cleanMuni,
        barangay: cleanBrgy,
        farmSizeHa: sizeHa,
        landTenure: payload.landTenure,
        primaryCrops: pCrops,
        farmingMethods: methods,
        expectedHarvestPeriods: harvestPeriods,
        farmingYears: years,
        avatarMediaId: payload.avatarMediaId,
        role: payload.role,
      }),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (payload.avatarMediaId) {
      pubBase.avatarMediaId = payload.avatarMediaId;
    }

    let failedPath = `users/${firebaseUser.uid}`;
    try {
      await setDoc(doc(db, 'users', firebaseUser.uid), privData);
      failedPath = `publicProfiles/${firebaseUser.uid}`;
      await setDoc(doc(db, 'publicProfiles', firebaseUser.uid), pubBase);
      if (isFarmRole) {
        failedPath = `farms/${farmId}`;
        await setDoc(doc(db, 'farms', farmId), {
          ownerId: firebaseUser.uid,
          farmName: cleanFarmName || `${cleanName}'s Farm`,
          description: cleanBio.slice(0, 2000),
          locationText: (payload.farmLocation ?? [cleanBrgy, cleanMuni, cleanProv].filter(Boolean).join(', ')).trim().slice(0, 240),
          municipality: cleanMuni,
          barangay: cleanBrgy,
          province: cleanProv,
          farmSize: rawSize,
          sizeUnit,
          landOwnership: (payload.landTenure ?? '').trim().slice(0, 80),
          yearsExperience: years,
          primaryActivities: activities,
          primaryCrops: pCrops,
          secondaryCrops: sCrops,
          agriculturalProducts: agProducts,
          farmingMethods: methods,
          expectedHarvestPeriods: harvestPeriods,
          productionInfo: '',
          galleryIds: [],
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await loadUserProfiles(firebaseUser);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, failedPath);
    }
  };

  const refreshProfiles = async () => {
    if (firebaseUser) {
      await loadUserProfiles(firebaseUser);
    }
    try {
      const snap = await getDoc(doc(db, 'settings', 'platform'));
      if (snap.exists()) {
        setSettings({ ...DEFAULT_SETTINGS, ...(snap.data() as PlatformSettings) });
      }
    } catch {
      // keep existing settings
    }
  };

  const addToCart = (item: CartItem) => {
    setCart((prev) => {
      const existing = prev.find((x) => x.productId === item.productId);
      if (existing) {
        return prev.map((x) =>
          x.productId === item.productId
            ? { ...x, quantity: Math.min(item.availableQty, x.quantity + item.quantity) }
            : x
        );
      }
      return [...prev, item];
    });
  };

  const updateCartQty = (productId: string, qty: number) => {
    setCart((prev) =>
      prev
        .map((x) =>
          x.productId === productId
            ? { ...x, quantity: Math.max(x.minOrderQty, Math.min(x.availableQty, qty)) }
            : x
        )
        .filter((x) => x.quantity > 0)
    );
  };

  const removeFromCart = (productId: string) => {
    setCart((prev) => prev.filter((x) => x.productId !== productId));
  };

  const replaceCart = (items: CartItem[]) => setCart(items.slice(0, 40));

  const clearCart = () => setCart([]);

  const markNotificationRead = async (id: string) => {
    try {
      await updateDoc(doc(db, 'notifications', id), { read: true });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `notifications/${id}`);
    }
  };

  const needsOnboarding = Boolean(firebaseUser && profilesLoaded && !publicProfile);
  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        authReady,
        isAdmin,
        privateProfile,
        publicProfile,
        needsOnboarding,
        settings,
        notifications,
        unreadCount,
        cart,
        authError,
        signInWithGoogle,
        logOut,
        completeOnboarding,
        refreshProfiles,
        addToCart,
        updateCartQty,
        removeFromCart,
        replaceCart,
        clearCart,
        markNotificationRead,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
