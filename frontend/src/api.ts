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
};

export type Category = {
  id: string;
  name: string;
  image: string;
  count: number;
};

async function request<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE_URL}/api${path}`);
  if (!res.ok) throw new Error(`Request failed: ${res.status}`);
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
};
