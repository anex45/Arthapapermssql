import { ComponentFixture, TestBed } from '@angular/core/testing';

import { FeeCalculatorViewComponent } from './fee-calculator-view.component';

describe('FeeCalculatorViewComponent', () => {
  let component: FeeCalculatorViewComponent;
  let fixture: ComponentFixture<FeeCalculatorViewComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FeeCalculatorViewComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(FeeCalculatorViewComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
