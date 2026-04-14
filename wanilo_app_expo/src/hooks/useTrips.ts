import { useState, useCallback } from 'react';
import { Trip, TripSearchParams } from '@/types';
import { tripService } from '@/services/tripService';

export function useTrips() {
  const [trips, setTrips] = useState<Trip[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [page, setPage] = useState(0);
  const [lastParams, setLastParams] = useState<TripSearchParams>({});

  const search = useCallback(async (params: TripSearchParams) => {
    setIsLoading(true);
    setError(null);
    setPage(0);
    setLastParams(params);
    try {
      const results = await tripService.searchTrips(params, 0);
      setTrips(results);
      setHasMore(results.length === 20);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erreur lors de la recherche');
      setTrips([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const loadAll = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    setPage(0);
    try {
      const results = await tripService.getAllAvailableTrips(0);
      setTrips(results);
      setHasMore(results.length === 20);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erreur de chargement');
    } finally {
      setIsLoading(false);
    }
  }, []);

  const loadMore = useCallback(async () => {
    if (isLoading) return;
    const nextPage = page + 1;
    setIsLoading(true);
    try {
      const results = await tripService.searchTrips(lastParams, nextPage);
      setTrips((prev) => [...prev, ...results]);
      setHasMore(results.length === 20);
      setPage(nextPage);
    } catch { /* silent */ }
    finally { setIsLoading(false); }
  }, [isLoading, page, lastParams]);

  return { trips, isLoading, error, hasMore, search, loadAll, loadMore };
}
