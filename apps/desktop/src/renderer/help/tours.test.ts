import { describe, expect, it } from 'vitest';
import { sanitizePatch } from '../../shared/settings';
import { TOURS, TOUR_NAMES, openScorecardsTab, tourNameFor } from './tours';

describe('the page tours', () => {
  it('cover Home, Associates, each Scorecards tab, the Dashboard and Settings', () => {
    for (const name of [
      'home',
      'associates',
      'scorecards-performance',
      'scorecards-reports',
      'scorecards-imports',
      'dashboard',
      'settings',
    ]) {
      expect(TOURS[name], name).toBeDefined();
    }
  });

  it('have 3 to 6 short steps each', () => {
    for (const tour of Object.values(TOURS)) {
      expect(tour.steps.length, tour.name).toBeGreaterThanOrEqual(3);
      expect(tour.steps.length, tour.name).toBeLessThanOrEqual(6);
      for (const step of tour.steps) {
        expect(step.title.length, step.title).toBeLessThanOrEqual(40);
        // About three short sentences at most.
        expect(step.text.length, step.title).toBeLessThanOrEqual(170);
      }
    }
  });

  it('are stored under names the settings accept', () => {
    expect(sanitizePatch({ toursSeen: TOUR_NAMES })).toEqual({ toursSeen: TOUR_NAMES });
    for (const [key, tour] of Object.entries(TOURS)) expect(tour.name).toBe(key);
  });

  it('pick the tour for the page on screen, and the open tab on Scorecards', () => {
    expect(tourNameFor('home', null)).toBe('home');
    expect(tourNameFor('settings', null)).toBe('settings');
    expect(tourNameFor('scorecards', null)).toBe('scorecards-performance');
    expect(tourNameFor('scorecards', 'imports')).toBe('scorecards-imports');
    expect(tourNameFor('scorecards', 'nothing-like-this')).toBeNull();
    expect(tourNameFor('dashboard', null)).toBe('dashboard');
    expect(tourNameFor('how-to-use', null)).toBeNull();
    expect(tourNameFor('features-log', null)).toBeNull();
  });

  it('point the weekly tours at the Scorecards page and the Dashboard', () => {
    for (const name of TOUR_NAMES.filter((one) => one.startsWith('scorecards-'))) {
      for (const step of TOURS[name]!.steps) {
        if (step.element) expect(step.element, name).toContain('[data-page="scorecards"]');
      }
    }
    for (const step of TOURS.dashboard!.steps) {
      expect(step.element).toContain('[data-page="dashboard"]');
    }
  });

  it('read the open Scorecards tab from the page', () => {
    const tab = {
      getAttribute: (name: string) => (name === 'id' ? 'scorecards-tab-reports' : null),
    };
    const root = { querySelector: () => tab } as unknown as ParentNode;
    expect(openScorecardsTab(root)).toBe('reports');
    const none = { querySelector: () => null } as unknown as ParentNode;
    expect(openScorecardsTab(none)).toBeNull();
  });
});
