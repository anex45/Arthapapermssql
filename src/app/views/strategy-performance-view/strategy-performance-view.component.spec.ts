import { ComponentFixture, TestBed } from '@angular/core/testing';

import { StrategyPerformanceViewComponent } from './strategy-performance-view.component';

describe('StrategyPerformanceViewComponent', () => {
  let component: StrategyPerformanceViewComponent;
  let fixture: ComponentFixture<StrategyPerformanceViewComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [StrategyPerformanceViewComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(StrategyPerformanceViewComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
