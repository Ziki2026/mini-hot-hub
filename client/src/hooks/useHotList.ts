import { useCallback, useEffect, useState } from 'react';
import hotMock from '../mock/hot.json';
import { fetchHotPlatform, HotApiError } from '../api/hot';
import { PLATFORM_ERROR_MESSAGE } from '../components/HotCard/platformConfig';
import type { HotMockFile, HotPlatform, MockPlatformEntry, PlatformCardState } from '../types/hot';

const MOCK_DELAY_MS = 500;

export const HOT_PLATFORMS: HotPlatform[] = ['weibo', 'zhihu', 'bilibili'];

// 已接入真实后端接口的平台；其余仍读 mock 文件。
const API_PLATFORMS: HotPlatform[] = ['weibo'];

function usesApi(platform: HotPlatform): boolean {
  return API_PLATFORMS.includes(platform);
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isMockError(entry: MockPlatformEntry): entry is { error: true; message: string } {
  return 'error' in entry && entry.error === true;
}

function parsePlatformEntry(entry: MockPlatformEntry): Pick<PlatformCardState, 'error' | 'data'> {
  if (isMockError(entry)) {
    return { error: entry.message, data: null };
  }
  return { error: null, data: entry };
}

async function loadPlatformState(platform: HotPlatform): Promise<PlatformCardState> {
  if (usesApi(platform)) {
    try {
      const data = await fetchHotPlatform(platform);
      return { loading: false, error: null, data };
    } catch (err) {
      const message =
        err instanceof HotApiError ? err.message : PLATFORM_ERROR_MESSAGE[platform];
      return { loading: false, error: message, data: null };
    }
  }

  await delay(MOCK_DELAY_MS);
  const { error, data } = parsePlatformEntry((hotMock as HotMockFile)[platform]);
  return { loading: false, error, data };
}

function createInitialCards(): Record<HotPlatform, PlatformCardState> {
  return HOT_PLATFORMS.reduce(
    (acc, platform) => {
      acc[platform] = { loading: true, error: null, data: null };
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
      const entries = await Promise.all(
        HOT_PLATFORMS.map(async (platform) => [platform, await loadPlatformState(platform)] as const),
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

    const state = await loadPlatformState(platform);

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
