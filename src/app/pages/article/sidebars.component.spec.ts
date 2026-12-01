import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { LessonMeta, Track } from '@content/shared/types';
import { StateSync } from '../../core/state-sync.service';
import { AuthService } from '../../services/auth.service';
import { CurriculumSidebarComponent } from './sidebars.component';

const lesson = (slug: string) => ({ slug, title: slug }) as LessonMeta;

const TRACK = {
  id: 'dsa',
  title: 'Data Structures & Algorithms',
  shortTitle: 'DSA',
  basePath: '/dsa',
  problems: [],
  stages: [
    {
      id: 'basics',
      number: 1,
      title: 'Basics',
      modules: [{ id: 'arrays', title: 'Arrays', lessons: [lesson('arrays-1'), lesson('arrays-2')] }],
    },
    {
      id: 'advanced',
      number: 2,
      title: 'Graphs, DP & Greedy',
      modules: [
        { id: 'graphs', title: 'Graphs', lessons: [lesson('graph-basics'), lesson('dfs')] },
        { id: 'dp-1', title: 'DP: 1-D', lessons: [lesson('dp-intro'), lesson('house-robber')] },
        { id: 'dp-2', title: 'DP: 2-D', lessons: [lesson('grid-paths'), lesson('lcs')] },
      ],
    },
  ],
} as unknown as Track;

describe('CurriculumSidebarComponent', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { userId: signal('user-1') } },
        { provide: StateSync, useValue: { register: () => {}, changed: () => {}, beforeExit: () => () => {} } },
      ],
    });
  });

  const render = (currentSlug: string) => {
    const fixture = TestBed.createComponent(CurriculumSidebarComponent);
    fixture.componentRef.setInput('track', TRACK);
    fixture.componentRef.setInput('title', TRACK.title);
    fixture.componentRef.setInput('currentSlug', currentSlug);
    fixture.detectChanges();
    const nav = (fixture.nativeElement as HTMLElement).querySelector('nav')!;
    // Stages are the nav's own <details>; modules are the <details> nested inside a stage.
    const openStages = () =>
      [...nav.querySelectorAll<HTMLDetailsElement>(':scope > details')]
        .filter((stage) => stage.open)
        .map((stage) => stage.querySelector('summary')!.textContent!.trim());
    const openModules = () =>
      [...nav.querySelectorAll<HTMLDetailsElement>('details details')]
        .filter((module) => module.open)
        .map((module) => module.querySelector('summary span')!.textContent!.trim());
    return { fixture, nav, openStages, openModules };
  };

  it('opens only the stage and the module holding the current lesson', () => {
    const { nav, openStages, openModules } = render('house-robber');
    expect(nav.querySelectorAll('details details')).toHaveLength(4);
    expect(openStages()).toHaveLength(1);
    expect(openStages()[0]).toContain('Graphs, DP & Greedy');
    expect(openModules()).toEqual(['DP: 1-D']);
    expect(nav.querySelector('[aria-current="page"]')?.closest('details')?.open).toBe(true);
  });

  it('moves the open module along with the current lesson', () => {
    const { fixture, openStages, openModules } = render('graph-basics');
    expect(openModules()).toEqual(['Graphs']);

    fixture.componentRef.setInput('currentSlug', 'lcs');
    fixture.detectChanges();
    expect(openModules()).toEqual(['DP: 2-D']);

    fixture.componentRef.setInput('currentSlug', 'arrays-2');
    fixture.detectChanges();
    expect(openModules()).toEqual(['Arrays']);
    expect(openStages()).toHaveLength(1);
    expect(openStages()[0]).toContain('Basics');
  });
});
