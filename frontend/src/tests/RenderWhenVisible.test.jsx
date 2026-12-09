import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import { RenderWhenVisible } from '@/components/common/RenderWhenVisible';

describe('RenderWhenVisible', () => {
  const original = globalThis.IntersectionObserver;

  afterEach(() => {
    globalThis.IntersectionObserver = original;
  });

  it('shows the fallback until the spot comes near the screen, then the content', () => {
    let notify;
    const disconnect = vi.fn();
    globalThis.IntersectionObserver = class {
      constructor(callback) {
        notify = callback;
      }
      observe() {}
      disconnect() {
        disconnect();
      }
    };

    render(
      <RenderWhenVisible fallback={<p>loading</p>}>
        <p>chart</p>
      </RenderWhenVisible>,
    );
    expect(screen.getByText('loading')).toBeTruthy();
    expect(screen.queryByText('chart')).toBeNull();

    act(() => notify([{ isIntersecting: false }]));
    expect(screen.queryByText('chart')).toBeNull();

    act(() => notify([{ isIntersecting: true }]));
    expect(screen.getByText('chart')).toBeTruthy();
    expect(disconnect).toHaveBeenCalled();
  });

  it('shows the content at once when the browser has no IntersectionObserver', () => {
    globalThis.IntersectionObserver = undefined;

    render(
      <RenderWhenVisible fallback={<p>loading</p>}>
        <p>chart</p>
      </RenderWhenVisible>,
    );
    expect(screen.getByText('chart')).toBeTruthy();
  });
});
