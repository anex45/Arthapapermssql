import { ComponentFixture, TestBed } from '@angular/core/testing';

import { StrategyLabViewComponent } from './strategy-lab-view.component';

describe('StrategyLabViewComponent', () => {
  let component: StrategyLabViewComponent;
  let fixture: ComponentFixture<StrategyLabViewComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [StrategyLabViewComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(StrategyLabViewComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
