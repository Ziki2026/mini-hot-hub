import type { CSSProperties } from 'react';
import { useRelativeTime } from '../../hooks/useRelativeTime';
import { formatAbsoluteUpdatedAt } from '../../utils/formatUpdatedAt';
import { formatHeatDisplay } from '../../utils/formatHeat';
import type { HotPlatform, PlatformHotSuccess } from '../../types/hot';
import { HotCardSkeleton } from './HotCardSkeleton';
import { PLATFORM_CONFIG, PLATFORM_ERROR_MESSAGE } from './platformConfig';
import { PlatformIcon } from './PlatformIcon';
import styles from './HotCard.module.css';

const RANK_ITEM_CLASS: Record<number, string | undefined> = {
  1: styles.itemTop1,
  2: styles.itemTop2,
  3: styles.itemTop3,
};

function getRankItemClass(rank: number): string {
  const rankClass = RANK_ITEM_CLASS[rank];
  return rankClass ? `${styles.item} ${rankClass}` : styles.item;
}

export interface HotCardProps {
  platform: HotPlatform;
  loading?: boolean;
  retrying?: boolean;
  error?: string | null;
  data?: PlatformHotSuccess | null;
  onRetry?: () => void;
}

function HotCardHeader({ platform }: { platform: HotPlatform }) {
  const config = PLATFORM_CONFIG[platform];

  return (
    <header className={styles.header}>
      <PlatformIcon platform={platform} color={config.color} />
      <div className={styles.headerText}>
        <h2 className={styles.sourceName}>{config.sourceName}</h2>
        <p className={styles.listName}>{config.listName}</p>
      </div>
    </header>
  );
}

function HotCardSuccess({
  platform,
  data,
}: {
  platform: HotPlatform;
  data: PlatformHotSuccess;
}) {
  const config = PLATFORM_CONFIG[platform];
  const updatedLabel = useRelativeTime(data.updatedAt);
  const footerText = updatedLabel === '刚刚' ? '刚刚' : `更新 ${updatedLabel}`;
  const sourceName = data.platformName || config.sourceName;
  const isStale = data.stale === true;

  return (
    <article
      className={styles.card}
      style={{ '--platform-color': config.color } as CSSProperties}
    >
      <header className={styles.header}>
        <PlatformIcon platform={platform} color={config.color} />
        <div className={styles.headerText}>
          <h2 className={styles.sourceName}>{sourceName}</h2>
          <p className={styles.listName}>{config.listName}</p>
        </div>
      </header>

      {isStale && <p className={styles.staleBanner}>数据可能不是最新</p>}

      {data.items.length === 0 ? (
        <p className={styles.empty}>暂无数据</p>
      ) : (
        <ol className={styles.list}>
          {data.items.map((item) => {
            const heatText = formatHeatDisplay(item.heat);
            return (
            <li key={`${item.rank}-${item.url}`} className={getRankItemClass(item.rank)}>
              <span className={styles.rank}>{item.rank}</span>
              <div className={styles.itemMain}>
                <a
                  className={styles.titleLink}
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={item.title}
                >
                  {item.title}
                </a>
                {heatText && <span className={styles.heat}>{heatText}</span>}
              </div>
            </li>
            );
          })}
        </ol>
      )}

      <footer
        className={styles.footer}
        title={formatAbsoluteUpdatedAt(data.updatedAt) || undefined}
      >
        {footerText}
      </footer>
    </article>
  );
}

function HotCardError({
  platform,
  message,
  retrying = false,
  onRetry,
}: {
  platform: HotPlatform;
  message: string;
  retrying?: boolean;
  onRetry?: () => void;
}) {
  const config = PLATFORM_CONFIG[platform];

  return (
    <article
      className={styles.card}
      style={{ '--platform-color': config.color } as CSSProperties}
    >
      <HotCardHeader platform={platform} />
      <div className={styles.errorBody}>
        <p className={styles.error}>{message}</p>
        {onRetry && (
          <button
            type="button"
            className={styles.retryButton}
            onClick={onRetry}
            disabled={retrying}
            aria-busy={retrying}
          >
            {retrying ? '重试中…' : '点击重试'}
          </button>
        )}
      </div>
    </article>
  );
}

export function HotCard({
  platform,
  loading = false,
  retrying = false,
  error = null,
  data = null,
  onRetry,
}: HotCardProps) {
  if (loading) {
    return <HotCardSkeleton platform={platform} />;
  }

  if (error) {
    return (
      <HotCardError
        platform={platform}
        message={error}
        retrying={retrying}
        onRetry={onRetry}
      />
    );
  }

  if (data) {
    return <HotCardSuccess platform={platform} data={data} />;
  }

  return (
    <HotCardError
      platform={platform}
      message={PLATFORM_ERROR_MESSAGE[platform]}
      retrying={retrying}
      onRetry={onRetry}
    />
  );
}
