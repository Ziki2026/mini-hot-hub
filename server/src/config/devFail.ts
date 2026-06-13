import type { PlatformId } from '../types/hot.js';

const PLATFORM_ORDER: PlatformId[] = ['weibo', 'zhihu', 'bilibili'];

const MOCK_FAIL_ENV: Record<PlatformId, string> = {
  weibo: 'MOCK_FAIL_WEIBO',
  zhihu: 'MOCK_FAIL_ZHIHU',
  bilibili: 'MOCK_FAIL_BILIBILI',
};

function isTruthyEnv(value: string | undefined): boolean {
  if (!value) {
    return false;
  }
  return ['1', 'true', 'yes', 'on'].includes(value.trim().toLowerCase());
}

/** 开发环境模拟单平台抓取失败；生产环境恒为 false。 */
export function isDevMockFailEnabled(platform: PlatformId): boolean {
  if (process.env.NODE_ENV === 'production') {
    return false;
  }
  return isTruthyEnv(process.env[MOCK_FAIL_ENV[platform]]);
}

/** 开启 MOCK_FAIL_* 时跳过该平台缓存，便于前端直接看到 error 卡片。 */
export function shouldBypassCache(platform: PlatformId, forceRefresh: boolean): boolean {
  return forceRefresh || isDevMockFailEnabled(platform);
}

export function throwIfDevMockFail(platform: PlatformId): void {
  if (!isDevMockFailEnabled(platform)) {
    return;
  }
  throw new Error(`[dev] ${MOCK_FAIL_ENV[platform]}=1，模拟抓取失败`);
}

export function logDevMockFailStatus(): void {
  if (process.env.NODE_ENV === 'production') {
    return;
  }

  const enabled = PLATFORM_ORDER.filter(isDevMockFailEnabled);
  if (enabled.length === 0) {
    return;
  }

  const labels = enabled.map((platform) => MOCK_FAIL_ENV[platform]).join(', ');
  console.log(`[dev] 模拟抓取失败已开启: ${labels}`);
}
