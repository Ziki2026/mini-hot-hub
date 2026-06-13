import { useEffect, useState } from 'react';
import { formatRelativeTime } from '../utils/formatUpdatedAt';

export function useRelativeTime(updatedAt: string): string {
  const [label, setLabel] = useState(() => formatRelativeTime(updatedAt));

  useEffect(() => {
    setLabel(formatRelativeTime(updatedAt));

    const timer = window.setInterval(() => {
      setLabel(formatRelativeTime(updatedAt));
    }, 60_000);

    return () => window.clearInterval(timer);
  }, [updatedAt]);

  return label;
}
