import { useEffect, useState } from 'react';
import { VIETNAMESE_FOODS } from '../data/vietnameseFoods';
import { VietnameseFood } from '../types/nutrition';

const FOOD_CACHE_KEY = 'bepmacro_food_catalog_cache_v2';
const GUEST_AI_TOKEN_KEY = 'bepmacro_guest_session_token_v1';

let activeCatalog: VietnameseFood[] = VIETNAMESE_FOODS;
const listeners = new Set<() => void>();

function loadCachedFoodsIfAvailable(): void {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return;
  try {
    const raw = localStorage.getItem(FOOD_CACHE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as VietnameseFood[];
    if (Array.isArray(parsed) && parsed.length > 0 && parsed[0]?.id && parsed[0]?.name) {
      activeCatalog = parsed;
    }
  } catch {
    // ignore storage errors
  }
}

loadCachedFoodsIfAvailable();

export function getCatalogFoods(): VietnameseFood[] {
  return activeCatalog.length > 0 ? activeCatalog : VIETNAMESE_FOODS;
}

export function setCatalogFoods(foods: VietnameseFood[]): void {
  if (!Array.isArray(foods) || foods.length === 0) return;
  activeCatalog = foods;
  if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(FOOD_CACHE_KEY, JSON.stringify(foods));
    } catch {
      // ignore storage errors
    }
  }
  listeners.forEach((fn) => fn());
}

export async function syncPublicFoodCatalog(): Promise<VietnameseFood[]> {
  try {
    const { fetchPublicFoodsFromFirestore } = await import('./firestoreOps');
    const fsFoods = await fetchPublicFoodsFromFirestore();
    if (Array.isArray(fsFoods) && fsFoods.length > 0) {
      setCatalogFoods(fsFoods);
      return getCatalogFoods();
    }
  } catch {
    // fallback to server endpoint or offline cache
  }

  if (typeof fetch === 'undefined') return getCatalogFoods();
  try {
    const res = await fetch('/api/foods');
    if (!res.ok) return getCatalogFoods();
    const data = (await res.json()) as { foods?: VietnameseFood[] };
    if (Array.isArray(data.foods) && data.foods.length > 0) {
      setCatalogFoods(data.foods);
    }
  } catch {
    // offline or transient failure keeps existing catalog
  }
  return getCatalogFoods();
}

export function useFoodCatalog(): VietnameseFood[] {
  const [foods, setFoods] = useState<VietnameseFood[]>(() => getCatalogFoods());

  useEffect(() => {
    const onChange = () => setFoods(getCatalogFoods());
    listeners.add(onChange);
    return () => {
      listeners.delete(onChange);
    };
  }, []);

  return foods;
}

export async function submitFoodReport(params: {
  food: VietnameseFood;
  reason: string;
  suggestedCorrection?: string;
}): Promise<{ id: string; message: string }> {
  const { auth } = await import('../lib/firebase');
  if (auth.currentUser && auth.currentUser.emailVerified) {
    const { submitFoodReportToFirestore } = await import('./firestoreOps');
    return submitFoodReportToFirestore(auth.currentUser, params);
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  let isGuest = false;
  if (auth.currentUser) {
    const idToken = await auth.currentUser.getIdToken();
    headers.Authorization = `Bearer ${idToken}`;
  } else {
    isGuest = true;
    let guestToken = '';
    try {
      guestToken = localStorage.getItem(GUEST_AI_TOKEN_KEY) || '';
    } catch {
      guestToken = '';
    }
    if (!guestToken) {
      const sRes = await fetch('/api/session/guest', { method: 'POST' });
      if (sRes.ok) {
        const sData = (await sRes.json()) as { token?: string };
        if (sData.token) {
          guestToken = sData.token;
          try {
            localStorage.setItem(GUEST_AI_TOKEN_KEY, guestToken);
          } catch {
            // ignore
          }
        }
      }
    }
    if (guestToken) {
      headers['X-Guest-Session'] = guestToken;
    }
  }

  const body = JSON.stringify({
    foodId: params.food.id,
    foodName: params.food.name,
    reason: params.reason,
    suggestedCorrection: params.suggestedCorrection,
    currentSnapshot: {
      servingLabel: params.food.servingLabel,
      servingGrams: params.food.servingGrams,
      calories: params.food.calories,
      protein: params.food.protein,
      carbs: params.food.carbs,
      fat: params.food.fat,
    },
  });

  let res = await fetch('/api/food-reports', { method: 'POST', headers, body });

  if (res.status === 401 && isGuest) {
    const sRes = await fetch('/api/session/guest', { method: 'POST' });
    if (sRes.ok) {
      const sData = (await sRes.json()) as { token?: string };
      if (sData.token) {
        try {
          localStorage.setItem(GUEST_AI_TOKEN_KEY, sData.token);
        } catch {
          // ignore
        }
        headers['X-Guest-Session'] = sData.token;
        res = await fetch('/api/food-reports', { method: 'POST', headers, body });
      }
    }
  }

  const data = (await res.json()) as {
    id?: string;
    message?: string;
    error?: string;
  };
  if (!res.ok || !data.id) {
    throw new Error(data.error || 'Không thể gửi báo cáo số liệu lúc này.');
  }
  return {
    id: data.id,
    message: data.message || 'Đã gửi báo cáo số liệu sai thành công.',
  };
}
