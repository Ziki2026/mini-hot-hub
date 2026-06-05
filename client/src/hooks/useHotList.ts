import { useCallback, useEffect, useState } from 'react';
import { fetchAllHot, fetchHotPlatform, HotApiError } from '../api/hot';
import { PLATFORM_ERROR_MESSAGE } from '../components/HotCard/platformConfig';
import type { HotPlatform, PlatformCardState } from '../types/hot';

export const HOT_PLATFORMS: HotPlatform[] = ['weibo', 'zhihu', 'bilibili'];

const AGGREGATE_ERROR_MESSAGE = '暂时无法获取热榜数据，请稍后再试';

function createInitialCards(): Record<HotPlatform, PlatformCardState> {
  return HOT_PLATFORMS.reduce(
    (acc, platform) => {
      acc[platform] = { loading: true, error: null, data: null };
      return acc;
    },
    {} as Record<HotPlatform, PlatformCardState>,
  );
}

function toErrorCards(message: string): Record<HotPlatform, PlatformCardState> {
  return HOT_PLATFORMS.reduce(
    (acc, platform) => {
      acc[platform] = { loading: false, error: message, data: null };
      return acc;
    },
    {} as Record<HotPlatform, PlatformCardState>,
  );
}

export function useHotList() {
  const [loading, setLoading] = useState(true);
  const [cards, setCards] = useState(createInitialCards);

  const reload = useCallback(async () => {
    setLoading(true);
    setCards(createInitialCards());

    try {
      const all = await fetchAllHot();
      setCards(
        HOT_PLATFORMS.reduce(
          (acc, platform) => {
            acc[platform] = { loading: false, error: null, data: all[platform] ?? null };
            return acc;
          },
          {} as Record<HotPlatform, PlatformCardState>,
        ),
      );
    } catch (err) {
      const message = err instanceof HotApiError ? err.message : AGGREGATE_ERROR_MESSAGE;
      setCards(toErrorCards(message));
    } finally {
      setLoading(false);
    }
  }, []);

  const reloadPlatform = useCallback(async (platform: HotPlatform) => {
    setCards((prev) => ({
      ...prev,
      [platform]: { loading: true, error: null, data: prev[platform].data },
    }));

    try {
      const data = await fetchHotPlatform(platform);
      setCards((prev) => ({
        ...prev,
        [platform]: { loading: false, error: null, data },
      }));
    } catch (err) {
      const message = err instanceof HotApiError ? err.message : PLATFORM_ERROR_MESSAGE[platform];
      setCards((prev) => ({
        ...prev,
        [platform]: { loading: false, error: message, data: null },
      }));
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { loading, cards, reload, reloadPlatform, platforms: HOT_PLATFORMS };
}
