import { HotCard } from '../../components/HotCard/HotCard';
import { HotCardSkeleton } from '../../components/HotCard/HotCardSkeleton';
import { Footer } from '../../components/Footer/Footer';
import { useHotList } from '../../hooks/useHotList';
import styles from './Home.module.css';

export function Home() {
  const { loading, cards, reloadPlatform, platforms } = useHotList();

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <h1 className={styles.title}>迷你今日热榜</h1>
        <p className={styles.subtitle}>聚合微博、知乎、B 站热搜，一眼扫热点</p>
      </header>

      <main className={styles.grid} aria-busy={loading}>
        {loading ? (
          <div className={styles.loadingWrap}>
            <p className={styles.loadingText} role="status">
              加载中...
            </p>
            <div className={styles.loadingGrid}>
              {platforms.map((platform) => (
                <HotCardSkeleton key={platform} platform={platform} />
              ))}
            </div>
          </div>
        ) : (
          platforms.map((platform) => {
            const card = cards[platform];
            return (
              <HotCard
                key={platform}
                platform={platform}
                loading={card.loading}
                error={card.error}
                data={card.data}
                onRetry={() => void reloadPlatform(platform)}
              />
            );
          })
        )}
      </main>

      <Footer />
    </div>
  );
}
