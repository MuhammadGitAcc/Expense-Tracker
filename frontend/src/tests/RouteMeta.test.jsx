import { describe, it, expect, afterEach } from 'vitest';
import { render, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import '@/i18n';
import { RouteMeta } from '@/routes/RouteMeta';

const canonical = () => document.querySelector('link[rel="canonical"]');
const robots = () => document.querySelector('meta[name="robots"]');

function renderAt(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <RouteMeta />
    </MemoryRouter>,
  );
}

describe('RouteMeta', () => {
  afterEach(() => {
    cleanup();
    canonical()?.remove();
    robots()?.remove();
  });

  it('gives the public pages their own canonical link and lets search engines list them', () => {
    renderAt('/register');
    expect(canonical().getAttribute('href')).toBe(`${window.location.origin}/register`);
    expect(robots().getAttribute('content')).toBe('index, follow');
  });

  it('has no canonical link on a private page and keeps it out of search results', () => {
    renderAt('/dashboard');
    expect(canonical()).toBeNull();
    expect(robots().getAttribute('content')).toBe('noindex, nofollow');
  });
});
