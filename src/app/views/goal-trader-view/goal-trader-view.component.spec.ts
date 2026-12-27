import { ComponentFixture, TestBed } from '@angular/core/testing';

import { GoalTraderViewComponent } from './goal-trader-view.component';

describe('GoalTraderViewComponent', () => {
  let component: GoalTraderViewComponent;
  let fixture: ComponentFixture<GoalTraderViewComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GoalTraderViewComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(GoalTraderViewComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
