import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CoachArenaViewComponent } from './coach-arena-view.component';

describe('CoachArenaViewComponent', () => {
  let component: CoachArenaViewComponent;
  let fixture: ComponentFixture<CoachArenaViewComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CoachArenaViewComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(CoachArenaViewComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
