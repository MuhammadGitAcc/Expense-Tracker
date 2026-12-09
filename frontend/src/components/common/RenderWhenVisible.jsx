import { useEffect, useRef, useState } from 'react';

/**
 * Renders its children only when this spot is close to the screen. Used for heavy things below
 * the fold (the dashboard charts): the code of a lazy child is not even downloaded before that.
 * Give it a `fallback` of the same size as the real content, so the page does not jump.
 */
export function RenderWhenVisible({ children, fallback = null, rootMargin = '100px' }) {
  const ref = useRef(null);
  // Without IntersectionObserver (very old browsers) the content is simply shown at once.
  const [visible, setVisible] = useState(() => typeof IntersectionObserver === 'undefined');

  useEffect(() => {
    if (visible) return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin },
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [visible, rootMargin]);

  return (
    <div ref={ref} className="h-full">
      {visible ? children : fallback}
    </div>
  );
}
