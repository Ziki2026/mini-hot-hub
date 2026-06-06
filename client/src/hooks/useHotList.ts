import { useCallback, useEffect, useState } from 'react';
import { fetchHotPlatform, HotApiError } from '../api/hot';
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

async function loadCard(platform: HotPlatform): Promise<PlatformCardState> {
  try {
    const data = await fetchHotPlatform(platform);
    return { loading: false, error: null, data };
  } catch (err) {
    const message = err instanceof HotApiError ? err.message : PLATFORM_ERROR_MESSAGE[platform];
    return { loading: false, error: message, data: null };
  }
}

export function useHotList() {
  const [loading, setLoading] = useState(true);
  const [cards, setCards] = useState(createInitialCards);

  const reload = useCallback(async () => {
    setLoading(true);
    setCards(createInitialCards());

    try {
      // 文档约定：三平台并行独立请求，单卡失败不影响其余。
      const entries = await Promise.all(
        HOT_PLATFORMS.map(async (platform) => [platform, await loadCard(platform)] as const),
      );

      setCards(
        entries.reduce(
          (acc, [platform, state]) => {
            acc[platform] = state;
            return acc;
          },
          {} as Record<HotPlatform, PlatformCardState>,
        ),
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const reloadPlatform = useCallback(async (platform: HotPlatform) => {
    setCards((prev) => ({
      ...prev,
      [platform]: { loading: true, error: null, data: prev[platform].data },
    }));

    const state = await loadCard(platform);
    setCards((prev) => ({
      ...prev,
      [platform]: state,
    }));
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { loading, cards, reload, reloadPlatform, platforms: HOT_PLATFORMS };
}
