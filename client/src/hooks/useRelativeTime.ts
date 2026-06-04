import { useEffect, useState } from 'react';
import { formatUpdatedAt } from '../utils/formatUpdatedAt';

export function useRelativeTime(updatedAt: string): string {
  const [label, setLabel] = useState(() => formatUpdatedAt(updatedAt));

  useEffect(() => {
    setLabel(formatUpdatedAt(updatedAt));

    const timer = window.setInterval(() => {
      setLabel(formatUpdatedAt(updatedAt));
    }, 60_000);

    return () => window.clearInterval(timer);
  }, [updatedAt]);

  return label;
}
