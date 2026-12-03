'use client';

import { createContext, useCallback, useContext, useEffect, useState } from 'react';

export interface SavedPlace {
  id: string;
  name: string;
  region: string;
  rating: string;
  price: string;
  image: string;
}

interface WishlistContextValue {
  savedIds: string[];
  savedPlaces: SavedPlace[];
  isSaved: (id: string) => boolean;
  toggleSave: (place: SavedPlace) => void;
}

const STORAGE_KEY = 'aegora_wishlist_v1';

const WishlistContext = createContext<WishlistContextValue>({
  savedIds: [],
  savedPlaces: [],
  isSaved: () => false,
  toggleSave: () => {},
});

export function WishlistProvider({ children }: { children: React.ReactNode }) {
  const [savedPlaces, setSavedPlaces] = useState<SavedPlace[]>([]);

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) setSavedPlaces(parsed);
        }
      } catch {
        // ignore malformed storage
      }
    });
    return () => cancelAnimationFrame(raf);
  }, []);

  const toggleSave = useCallback((place: SavedPlace) => {
    setSavedPlaces((prev) => {
      const exists = prev.some((p) => p.id === place.id);
      const next = exists ? prev.filter((p) => p.id !== place.id) : [place, ...prev];
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  }, []);

  const isSaved = useCallback((id: string) => savedPlaces.some((p) => p.id === id), [savedPlaces]);
  const savedIds = savedPlaces.map((p) => p.id);

  return (
    <WishlistContext.Provider value={{ savedIds, savedPlaces, isSaved, toggleSave }}>
      {children}
    </WishlistContext.Provider>
  );
}

export function useWishlist() {
  return useContext(WishlistContext);
}
