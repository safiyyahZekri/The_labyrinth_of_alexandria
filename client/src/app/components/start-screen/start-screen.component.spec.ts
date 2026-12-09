import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { GameState } from '../../models/game-state';
import { StartScreenComponent } from './start-screen.component';

const MAZES = [
  { id: 'catacomb-1', width: 12, height: 10 },
  { id: 'sunken-library', width: 20, height: 15 },
];

const STARTED: GameState = {
  gameId: 'game-42',
  mazeId: 'catacomb-1',
  playerName: 'Adham',
  level: 'EASY',
  status: 'IN_PROGRESS',
  turn: 0,
  hero: { x: 1, y: 1 },
  lives: 3,
  enemies: [],
  gems: [],
  events: [],
  gemsCollected: 0,
  elapsedMillis: 0,
};

describe('StartScreenComponent', () => {
  let fixture: ComponentFixture<StartScreenComponent>;
  let http: HttpTestingController;
  let navigate: ReturnType<typeof vi.spyOn>;
  let host: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [StartScreenComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    http = TestBed.inject(HttpTestingController);
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    fixture = TestBed.createComponent(StartScreenComponent);
    host = fixture.nativeElement;
  });

  afterEach(() => http.verify());

  async function settle(): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
  }

  /** Creates the page and answers the maze request, like a server that is up. */
  async function open(mazes = MAZES): Promise<void> {
    await settle();
    http.expectOne('/api/mazes').flush(mazes);
    await settle();
  }

  async function typeName(name: string): Promise<void> {
    const input = host.querySelector('input[name="playerName"]') as HTMLInputElement;
    input.value = name;
    input.dispatchEvent(new Event('input'));
    await settle();
  }

  function startButton(): HTMLButtonElement {
    return host.querySelector('button[type="submit"]') as HTMLButtonElement;
  }

  async function submit(): Promise<void> {
    (host.querySelector('form') as HTMLFormElement).dispatchEvent(
      new Event('submit', { cancelable: true }),
    );
    await settle();
  }

  it('lists the mazes the server offers and selects the first one', async () => {
    await open();

    const options = Array.from(host.querySelectorAll('select option')) as HTMLOptionElement[];
    expect(options.map((o) => o.value)).toEqual(['catacomb-1', 'sunken-library']);
    expect(options[0].textContent).toContain('12 × 10');
    expect((host.querySelector('select') as HTMLSelectElement).value).toBe('catacomb-1');
  });

  it('offers the three levels, with EASY selected', async () => {
    await open();

    const radios = Array.from(host.querySelectorAll('input[type="radio"]')) as HTMLInputElement[];
    expect(radios.map((r) => r.value)).toEqual(['EASY', 'MEDIUM', 'HARD']);
    expect(radios.map((r) => r.checked)).toEqual([true, false, false]);
  });

  it('cannot start until the explorer has a name', async () => {
    await open();
    expect(startButton().disabled).toBe(true);

    await typeName('   ');
    expect(startButton().disabled).toBe(true);

    await typeName('Adham');
    expect(startButton().disabled).toBe(false);
  });

  it('starts the chosen maze and level with the trimmed name, then opens the game page', async () => {
    await open();
    await typeName('  Adham ');
    (host.querySelector('select') as HTMLSelectElement).value = 'sunken-library';
    host.querySelector('select')!.dispatchEvent(new Event('change'));
    (host.querySelectorAll('input[type="radio"]')[2] as HTMLInputElement).dispatchEvent(
      new Event('change'),
    );
    await settle();

    await submit();

    const request = http.expectOne('/api/games');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      playerName: 'Adham',
      mazeId: 'sunken-library',
      level: 'HARD',
    });
    request.flush(
      { ...STARTED, mazeId: 'sunken-library', level: 'HARD' },
      { status: 201, statusText: 'Created' },
    );
    await settle();

    expect(navigate).toHaveBeenCalledWith(['/game', 'game-42']);
  });

  it('shows that it is starting and blocks a second start while the server is answering', async () => {
    await open();
    await typeName('Adham');

    await submit();
    expect(startButton().disabled).toBe(true);
    expect(startButton().textContent).toContain('Entering');

    await submit();
    http.expectOne('/api/games').flush(STARTED, { status: 201, statusText: 'Created' });
  });

  it('shows the server message and lets the player try again when the start fails', async () => {
    await open();
    await typeName('Adham');
    await submit();

    http
      .expectOne('/api/games')
      .flush(
        { status: 400, error: 'Bad Request', message: "Unknown level 'EASY'" },
        { status: 400, statusText: 'Bad Request' },
      );
    await settle();

    expect(host.querySelector('.error')?.textContent).toContain("Unknown level 'EASY'");
    expect(startButton().disabled).toBe(false);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('says the server cannot be reached when there is no answer', async () => {
    await open();
    await typeName('Adham');
    await submit();

    http.expectOne('/api/games').error(new ProgressEvent('error'));
    await settle();

    expect(host.querySelector('.error')?.textContent).toContain('could not be reached');
  });

  it('shows an error and a retry button when the maze list cannot be loaded', async () => {
    await settle();
    http.expectOne('/api/mazes').flush(null, { status: 500, statusText: 'Server Error' });
    await settle();

    expect(host.querySelector('.error')?.textContent).toContain('mazes could not be loaded');
    expect(host.querySelector('select')!.disabled).toBe(true);

    (host.querySelector('button[type="button"]') as HTMLButtonElement).click();
    await settle();
    http.expectOne('/api/mazes').flush(MAZES);
    await settle();

    expect(host.querySelector('.error')).toBeNull();
    expect(host.querySelectorAll('select option').length).toBe(2);
  });

  it('cannot start when the server has no mazes', async () => {
    await open([]);
    await typeName('Adham');

    expect(startButton().disabled).toBe(true);
  });
});
