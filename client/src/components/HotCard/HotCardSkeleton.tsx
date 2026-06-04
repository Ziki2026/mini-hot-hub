import type { CSSProperties } from 'react';
import type { HotPlatform } from '../../types/hot';
import { PLATFORM_CONFIG } from './platformConfig';
import styles from './HotCard.module.css';

interface HotCardSkeletonProps {
  platform?: HotPlatform;
}

export function HotCardSkeleton({ platform }: HotCardSkeletonProps) {
  const platformColor = platform ? PLATFORM_CONFIG[platform].color : undefined;

  return (
    <div
      className={styles.card}
      style={platformColor ? ({ '--platform-color': platformColor } as CSSProperties) : undefined}
      aria-busy="true"
      aria-label="加载中"
    >
      <div className={styles.skeletonHeader}>
        <div className={`${styles.skeletonBlock} ${styles.skeletonIcon}`} />
        <div className={styles.skeletonTextGroup}>
          <div className={`${styles.skeletonBlock} ${styles.skeletonTitle}`} />
          <div className={`${styles.skeletonBlock} ${styles.skeletonSubtitle}`} />
        </div>
      </div>
      <ul className={styles.skeletonList}>
        {Array.from({ length: 5 }, (_, index) => (
          <li key={index} className={styles.skeletonRow}>
            <div className={`${styles.skeletonBlock} ${styles.skeletonRank}`} />
            <div className={`${styles.skeletonBlock} ${styles.skeletonLine}`} />
          </li>
        ))}
      </ul>
      <div className={`${styles.skeletonBlock} ${styles.skeletonFooter}`} />
    </div>
  );
}
