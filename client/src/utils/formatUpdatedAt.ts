export function formatUpdatedAt(updatedAt: string, now = Date.now()): string {
  const timestamp = new Date(updatedAt).getTime();
  if (Number.isNaN(timestamp)) {
    return '更新于 —';
  }

  const deltaMs = Math.max(0, now - timestamp);
  if (deltaMs < 60_000) {
    return '刚刚';
  }

  const minutes = Math.floor(deltaMs / 60_000);
  return `更新于 ${minutes} 分钟前`;
}
