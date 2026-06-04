import type { HotPlatform } from '../../types/hot';

interface PlatformIconProps {
  platform: HotPlatform;
  color: string;
}

export function PlatformIcon({ platform, color }: PlatformIconProps) {
  if (platform === 'weibo') {
    return (
      <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="10" fill={color} />
        <path
          d="M7 10.5c1.2-1.8 3.4-2.8 5.8-2.5.9.1 1.7.5 2.3 1.1-1 .2-1.9.7-2.5 1.4-.8.9-1.2 2.1-1 3.2.3 1.8 1.8 3.2 3.7 3.4-1.5 1-3.3 1.5-5.2 1.3-2.8-.3-5-2.5-5.3-5.3-.1-1 .1-2 .6-2.6z"
          fill="#fff"
        />
      </svg>
    );
  }

  if (platform === 'zhihu') {
    return (
      <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
        <rect x="3" y="3" width="18" height="18" rx="4" fill={color} />
        <text x="12" y="16" textAnchor="middle" fill="#fff" fontSize="11" fontWeight="700">
          知
        </text>
      </svg>
    );
  }

  return (
    <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
      <rect x="3" y="5" width="18" height="14" rx="3" fill={color} />
      <text x="12" y="15" textAnchor="middle" fill="#fff" fontSize="9" fontWeight="700">
        bilibili
      </text>
    </svg>
  );
}
