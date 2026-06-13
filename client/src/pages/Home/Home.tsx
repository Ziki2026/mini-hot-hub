import { HotCard } from '../../components/HotCard/HotCard';
import { Footer } from '../../components/Footer/Footer';
import { useHotList } from '../../hooks/useHotList';
import styles from './Home.module.css';

export function Home() {
  const { loading, refreshingAll, cards, reloadPlatform, reloadAll, platforms } = useHotList();

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <h1 className={styles.title}>迷你今日热榜</h1>
        <p className={styles.subtitle}>聚合微博、知乎、B 站热搜，一眼扫热点</p>
        <button
          type="button"
          className={styles.refreshAllButton}
          onClick={() => void reloadAll()}
          disabled={refreshingAll || loading}
          aria-busy={refreshingAll}
          title="重新请求 /api/hot"
        >
          {refreshingAll ? '刷新中…' : '刷新全部'}
        </button>
      </header>

      <main className={styles.grid} aria-busy={loading || refreshingAll}>
        {platforms.map((platform) => {
          const card = cards[platform];
          return (
            <HotCard
              key={platform}
              platform={platform}
              loading={card.loading}
              retrying={card.retrying}
              error={card.error}
              data={card.data}
              onRetry={() => void reloadPlatform(platform)}
            />
          );
        })}
      </main>

      <Footer />
    </div>
  );
}
