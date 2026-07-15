const BASE_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

export type Destination = {
  id: string;
  name: string;
  tagline: string;
  category: string;
  region: string;
  description: string;
  best_time: string;
  duration: string;
  hero_image: string;
  gallery: string[];
  highlights: string[];
  things_to_do: string[];
  how_to_reach: string;
  rating: number;
  latitude: number;
  longitude: number;
  booking_links: {
    booking?: string;
    airbnb?: string;
    makemytrip?: string;
    houseboat?: string;
  };
};

export type Category = {
  id: string;
  name: string;
  image: string;
  count: number;
};

export type User = {
  user_id: string;
  email: string;
  name: string;
  picture?: string | null;
};

export type ItineraryRequest = {
  days: number;
  interests: string[];
  travel_style: 'relaxed' | 'balanced' | 'adventurous';
  budget: 'budget' | 'mid-range' | 'luxury';
  starting_city: string;
  travelers: number;
};

async function request<T>(path: string, init?: RequestInit & { token?: string | null }): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(init?.headers as Record<string, string> | undefined),
  };
  if (init?.token) headers['Authorization'] = `Bearer ${init.token}`;
  const res = await fetch(`${BASE_URL}/api${path}`, { ...init, headers });
  if (!res.ok) {
    const err = await res.text().catch(() => '');
    throw new Error(`HTTP ${res.status}: ${err.slice(0, 200)}`);
  }
  return res.json();
}

export const api = {
  destinations: (params?: { category?: string; q?: string }) => {
    const search = new URLSearchParams();
    if (params?.category) search.set('category', params.category);
    if (params?.q) search.set('q', params.q);
    const qs = search.toString();
    return request<Destination[]>(`/destinations${qs ? `?${qs}` : ''}`);
  },
  destination: (id: string) => request<Destination>(`/destinations/${id}`),
  categories: () => request<Category[]>('/categories'),
  featured: () => request<Destination[]>('/featured'),

  // Auth
  authSession: (session_id: string) =>
    request<{ session_token: string; user: User }>('/auth/session', {
      method: 'POST',
      body: JSON.stringify({ session_id }),
    }),
  me: (token: string) => request<User>('/auth/me', { token }),
  logout: (token: string) => request<{ ok: true }>('/auth/logout', { method: 'POST', token }),

  // Favorites (server-synced)
  favorites: (token: string) => request<{ favorites: string[] }>('/favorites', { token }),
  addFavorite: (token: string, destination_id: string) =>
    request<{ ok: true }>('/favorites', {
      method: 'POST',
      body: JSON.stringify({ destination_id }),
      token,
    }),
  removeFavorite: (token: string, destination_id: string) =>
    request<{ ok: true }>(`/favorites/${destination_id}`, { method: 'DELETE', token }),
  syncFavorites: (token: string, favorites: string[]) =>
    request<{ favorites: string[] }>('/favorites/sync', {
      method: 'POST',
      body: JSON.stringify({ favorites }),
      token,
    }),

  // AI Itinerary
  itinerary: (req: ItineraryRequest, token: string) =>
    request<{ itinerary: string; days: number; session_id: string }>('/itinerary', {
      method: 'POST',
      body: JSON.stringify(req),
      token,
    }),
};

export const BACKEND_URL = BASE_URL;
