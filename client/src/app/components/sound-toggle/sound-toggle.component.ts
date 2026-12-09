import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MenuMusicService } from '../../services/menu-music.service';

/** The ♪ button in the top corner of the menu pages: turns the menu music on or off. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-sound-toggle',
  styleUrl: './sound-toggle.component.css',
  template: `
    <button
      type="button"
      class="sound-toggle"
      [attr.aria-pressed]="music.soundOn()"
      [attr.aria-label]="music.soundOn() ? 'Music on' : 'Music off'"
      [title]="music.soundOn() ? 'Turn the music off' : 'Turn the music on'"
      (click)="music.toggle()"
    >
      ♪
    </button>
  `,
})
export class SoundToggleComponent {
  protected readonly music = inject(MenuMusicService);
}
