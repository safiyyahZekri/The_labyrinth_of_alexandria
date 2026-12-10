import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { AppComponent } from './app.component';

/** Stands in for the real pages, so the test only looks at the frame. */
@Component({ template: '' })
class EmptyPage {}

describe('AppComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [
        provideRouter([
          { path: '', component: EmptyPage },
          { path: 'game/:id', component: EmptyPage },
        ]),
      ],
    }).compileComponents();
  });

  async function openAt(url: string): Promise<HTMLElement> {
    const fixture = TestBed.createComponent(AppComponent);
    await TestBed.inject(Router).navigateByUrl(url);
    fixture.detectChanges();
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  it('shows the title on the menu pages', async () => {
    const page = await openAt('/');
    expect(page.querySelector('header')?.classList.contains('visually-hidden')).toBe(false);
  });

  it('hides the title on the game page, but keeps it for screen readers', async () => {
    const page = await openAt('/game/game-7');
    const header = page.querySelector('header');
    expect(header?.classList.contains('visually-hidden')).toBe(true);
    expect(header?.querySelector('h1')?.textContent).toContain('The Labyrinth of Alexandria');
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(AppComponent);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('should show the game title', async () => {
    const fixture = TestBed.createComponent(AppComponent);
    await fixture.whenStable();
    const page = fixture.nativeElement as HTMLElement;
    expect(page.querySelector('h1')?.textContent).toContain('The Labyrinth of Alexandria');
  });
});
