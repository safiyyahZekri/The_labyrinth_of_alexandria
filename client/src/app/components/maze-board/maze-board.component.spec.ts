import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MazeBoardComponent } from './maze-board.component';

describe('MazeBoardComponent', () => {
  let component: MazeBoardComponent;
  let fixture: ComponentFixture<MazeBoardComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MazeBoardComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(MazeBoardComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
