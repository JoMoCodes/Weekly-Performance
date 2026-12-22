// What a page-only window is opened on travels in its address, and its title says what it shows.

import { describe, expect, it } from 'vitest';
import {
  PAGE_IDS,
  PAGE_TABS,
  currentTarget,
  isTabOf,
  isWindowTarget,
  parseWindowTarget,
  sameTarget,
  windowQuery,
  windowTitle,
} from './windows';

describe('the pages and their tabs', () => {
  it('lists the seven pages in menu order', () => {
    expect(PAGE_IDS).toEqual([
      'home',
      'dashboard',
      'associates',
      'scorecards',
      'how-to-use',
      'features-log',
      'settings',
    ]);
  });

  it('knows the tabs of the two tabbed pages, and that the others have none', () => {
    expect(PAGE_TABS.associates.map((tab) => tab.id)).toEqual(['associates', 'lifetime-routes']);
    expect(PAGE_TABS.scorecards.map((tab) => tab.id)).toEqual([
      'performance',
      'reports',
      'imports',
    ]);
    for (const page of ['home', 'dashboard', 'settings'] as const) {
      expect(PAGE_TABS[page]).toEqual([]);
    }
  });

  it('tells a tab of a page from one of another page', () => {
    expect(isTabOf('scorecards', 'reports')).toBe(true);
    expect(isTabOf('associates', 'reports')).toBe(false);
    expect(isTabOf('settings', 'reports')).toBe(false);
    expect(isTabOf('scorecards', null)).toBe(false);
  });
});

describe('a window target (what the page sends on app:open-window)', () => {
  it('is a page, with a tab only when it is one of that page’s tabs', () => {
    expect(isWindowTarget({ page: 'settings' })).toBe(true);
    expect(isWindowTarget({ page: 'scorecards', tab: 'imports' })).toBe(true);
    expect(isWindowTarget({ page: 'scorecards', tab: 'associates' })).toBe(false);
    expect(isWindowTarget({ page: 'settings', tab: 'reports' })).toBe(false);
    expect(isWindowTarget({ page: 'nowhere' })).toBe(false);
    expect(isWindowTarget({ tab: 'reports' })).toBe(false);
    expect(isWindowTarget('scorecards')).toBe(false);
    expect(isWindowTarget(null)).toBe(false);
    expect(isWindowTarget(['scorecards'])).toBe(false);
  });

  it('names the same window only for the same page and tab', () => {
    expect(
      sameTarget({ page: 'scorecards', tab: 'reports' }, { page: 'scorecards', tab: 'reports' }),
    ).toBe(true);
    expect(sameTarget({ page: 'settings' }, { page: 'settings' })).toBe(true);
    expect(sameTarget({ page: 'scorecards', tab: 'reports' }, { page: 'scorecards' })).toBe(false);
    expect(
      sameTarget({ page: 'scorecards', tab: 'reports' }, { page: 'scorecards', tab: 'imports' }),
    ).toBe(false);
  });
});

describe('the window title', () => {
  it('is the page, then the tab', () => {
    expect(windowTitle({ page: 'associates', tab: 'lifetime-routes' })).toBe(
      'Associates · Lifetime Routes',
    );
    expect(windowTitle({ page: 'scorecards', tab: 'imports' })).toBe('Scorecards · Imports');
  });

  it('is the page alone when there is no tab', () => {
    expect(windowTitle({ page: 'settings' })).toBe('Settings');
    expect(windowTitle({ page: 'scorecards' })).toBe('Scorecards');
  });
});

describe('the address of a page-only window', () => {
  it('carries the page and the tab, and reads them back', () => {
    const target = { page: 'scorecards', tab: 'imports' } as const;
    const query = windowQuery(target);
    expect(query).toEqual({ page: 'scorecards', tab: 'imports' });
    expect(parseWindowTarget(`?${new URLSearchParams(query).toString()}`)).toEqual(target);
    expect(windowQuery({ page: 'settings' })).toEqual({ page: 'settings' });
    expect(parseWindowTarget('?page=settings')).toEqual({ page: 'settings' });
  });

  it('is nothing for the main window, which has no page in its address', () => {
    expect(parseWindowTarget('')).toBeNull();
    expect(parseWindowTarget('?other=1')).toBeNull();
  });

  it('ignores a page that is not one, and a tab that is not the page’s', () => {
    expect(parseWindowTarget('?page=nowhere')).toBeNull();
    expect(parseWindowTarget('?page=scorecards&tab=nowhere')).toEqual({ page: 'scorecards' });
    expect(parseWindowTarget('?page=settings&tab=reports')).toEqual({ page: 'settings' });
    expect(parseWindowTarget('?page=scorecards&tab=')).toEqual({ page: 'scorecards' });
  });

  it('opens the new place for an address from before a page or tab was renamed', () => {
    expect(parseWindowTarget('?page=performance')).toEqual({ page: 'scorecards' });
    expect(parseWindowTarget('?page=performance&tab=drivers')).toEqual({
      page: 'scorecards',
      tab: 'performance',
    });
    expect(parseWindowTarget('?page=performance&tab=imports')).toEqual({
      page: 'scorecards',
      tab: 'imports',
    });
    // The Directory tab is gone: the page opens as usual.
    expect(parseWindowTarget('?page=performance&tab=directory')).toEqual({ page: 'scorecards' });
  });
});

describe('an old page or tab name', () => {
  it('leads to where that page or tab is now', () => {
    expect(currentTarget('performance')).toEqual({ page: 'scorecards' });
    expect(currentTarget('performance', 'drivers')).toEqual({
      page: 'scorecards',
      tab: 'performance',
    });
    expect(currentTarget('scorecards', 'drivers')).toEqual({
      page: 'scorecards',
      tab: 'performance',
    });
  });

  it('leaves a current name alone, and drops a tab that is not the page’s', () => {
    expect(currentTarget('scorecards', 'reports')).toEqual({ page: 'scorecards', tab: 'reports' });
    expect(currentTarget('settings')).toEqual({ page: 'settings' });
    expect(currentTarget('settings', '')).toEqual({ page: 'settings' });
    expect(currentTarget('scorecards', 'directory')).toEqual({ page: 'scorecards' });
  });

  it('is nothing for a name that was never a page', () => {
    expect(currentTarget('nowhere')).toBeNull();
    expect(currentTarget(null)).toBeNull();
    expect(currentTarget(undefined)).toBeNull();
    expect(currentTarget('toString')).toBeNull();
  });
});
