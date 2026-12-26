import React, { createContext, useContext, useState, useEffect, ReactNode, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { FavoriteItem } from '../types';
import { moveFavoriteItem } from '../utils/favoritesHelper';
import { devError } from '../utils/devLog';

const FAVORITES_KEY = 'firefighter_favorites';

interface FavoritesContextType {
  favorites: FavoriteItem[];
  addFavorite: (item: FavoriteItem) => void;
  removeFavorite: (id: string) => void;
  isFavorite: (id: string) => boolean;
  toggleFavorite: (item: FavoriteItem) => void;
  reorderFavorites: (nextFavorites: FavoriteItem[]) => void;
  moveFavoriteById: (id: string, toIndex: number) => void;
}

const FavoritesContext = createContext<FavoritesContextType | undefined>(undefined);

export const FavoritesProvider = ({ children }: { children: ReactNode }) => {
  const [favorites, setFavorites] = useState<FavoriteItem[]>([]);

  useEffect(() => {
    loadFavorites();
  }, []);

  const loadFavorites = async () => {
    try {
      const stored = await AsyncStorage.getItem(FAVORITES_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          setFavorites(parsed);
        }
      }
    } catch (error) {
      devError('Error loading favorites:', error);
    }
  };

  const saveFavorites = useCallback(async (newFavorites: FavoriteItem[]) => {
    try {
      await AsyncStorage.setItem(FAVORITES_KEY, JSON.stringify(newFavorites));
    } catch (error) {
      devError('Error saving favorites:', error);
    }
  }, []);

  const addFavorite = useCallback((item: FavoriteItem) => {
    setFavorites((prev) => {
      if (prev.some((f) => f.id === item.id)) {
        return prev;
      }
      const next = [...prev, item];
      void saveFavorites(next);
      return next;
    });
  }, [saveFavorites]);

  const removeFavorite = useCallback((id: string) => {
    setFavorites((prev) => {
      const next = prev.filter((f) => f.id !== id);
      void saveFavorites(next);
      return next;
    });
  }, [saveFavorites]);

  const isFavorite = useCallback((id: string) => {
    return favorites.some((f) => f.id === id);
  }, [favorites]);

  const toggleFavorite = useCallback((item: FavoriteItem) => {
    setFavorites((prev) => {
      const exists = prev.some((f) => f.id === item.id);
      const next = exists ? prev.filter((f) => f.id !== item.id) : [...prev, item];
      void saveFavorites(next);
      return next;
    });
  }, [saveFavorites]);

  const reorderFavorites = useCallback((nextFavorites: FavoriteItem[]) => {
    setFavorites(nextFavorites);
    void saveFavorites(nextFavorites);
  }, [saveFavorites]);

  const moveFavoriteById = useCallback((id: string, toIndex: number) => {
    setFavorites((prev) => {
      const fromIndex = prev.findIndex((f) => f.id === id);
      if (fromIndex < 0 || fromIndex === toIndex) return prev;
      const next = moveFavoriteItem(prev, fromIndex, toIndex);
      void saveFavorites(next);
      return next;
    });
  }, [saveFavorites]);

  return (
    <FavoritesContext.Provider
      value={{
        favorites,
        addFavorite,
        removeFavorite,
        isFavorite,
        toggleFavorite,
        reorderFavorites,
        moveFavoriteById,
      }}
    >
      {children}
    </FavoritesContext.Provider>
  );
};

export const useFavorites = () => {
  const context = useContext(FavoritesContext);
  if (!context) {
    throw new Error('useFavorites must be used within a FavoritesProvider');
  }
  return context;
};
