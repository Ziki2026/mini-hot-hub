import { useCallback, useEffect, useState } from 'react';
import { fetchAllHot, fetchHotPlatform, HotApiError } from '../api/hot';
import { PLATFORM_ERROR_MESSAGE } from '../components/HotCard/platformConfig';
import type { HotPlatform, PlatformCardState } from '../types/hot';

export const HOT_PLATFORMS: HotPlatform[] = ['weibo', 'zhihu', 'bilibili'];

function createInitialCards(): Record<HotPlatform, PlatformCardState> {
  return HOT_PLATFORMS.reduce(
    (acc, platform) => {
      acc[platform] = { loading: true, error: null, data: null };
      return acc;
    },
    {} as Record<HotPlatform, PlatformCardState>,
  );
}

function createEmptyCards(): Record<HotPlatform, PlatformCardState> {
  return HOT_PLATFORMS.reduce(
    (acc, platform) => {
      acc[platform] = { loading: false, error: null, data: null };
      return acc;
    },
    {} as Record<HotPlatform, PlatformCardState>,
  );
}

async function loadCard(platform: HotPlatform, refresh = false): Promise<PlatformCardState> {
  try {
    const data = await fetchHotPlatform(platform, 10, refresh);
    return { loading: false, error: null, data };
  } catch (err) {
    const message = err instanceof HotApiError ? err.message : PLATFORM_ERROR_MESSAGE[platform];
    return { loading: false, error: message, data: null };
  }
}

export function useHotList() {
  const [refreshingAll, setRefreshingAll] = useState(false);
  const [cards, setCards] = useState(createInitialCards);

  const loading = HOT_PLATFORMS.some((platform) => cards[platform].loading);

  const loadAllParallel = useCallback(async (refresh = false) => {
    await Promise.all(
      HOT_PLATFORMS.map(async (platform) => {
        const state = await loadCard(platform, refresh);
        setCards((prev) => ({
          ...prev,
          [platform]: state,
        }));
      }),
    );
  }, []);

  const reloadPlatform = useCallback(async (platform: HotPlatform) => {
    setCards((prev) => ({
      ...prev,
      [platform]: {
        loading: false,
        retrying: true,
        error: prev[platform].error,
        data: prev[platform].data,
      },
    }));

    const state = await loadCard(platform, true);
    setCards((prev) => ({
      ...prev,
      [platform]: { ...state, retrying: false },
    }));
  }, []);

  const reloadAll = useCallback(async () => {
    setRefreshingAll(true);

    try {
      const next = await fetchAllHot(10, true);
      setCards((prev) =>
        HOT_PLATFORMS.reduce(
          (acc, platform) => {
            acc[platform] = next[platform] ?? prev[platform];
            return acc;
          },
          createEmptyCards(),
        ),
      );
    } catch (err) {
      const message = err instanceof HotApiError ? err.message : '刷新失败，请稍后再试';
      setCards((prev) =>
        HOT_PLATFORMS.reduce(
          (acc, platform) => {
            if (prev[platform].data) {
              acc[platform] = prev[platform];
            } else {
              acc[platform] = {
                loading: false,
                error: message,
                data: null,
              };
            }
            return acc;
          },
          createEmptyCards(),
        ),
      );
    } finally {
      setRefreshingAll(false);
    }
  }, []);

  useEffect(() => {
    void loadAllParallel(false);
  }, [loadAllParallel]);

  return {
    loading,
    refreshingAll,
    cards,
    reloadPlatform,
    reloadAll,
    platforms: HOT_PLATFORMS,
  };
}
