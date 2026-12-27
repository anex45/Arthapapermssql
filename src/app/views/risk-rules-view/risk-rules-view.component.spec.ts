import { ComponentFixture, TestBed } from '@angular/core/testing';

import { RiskRulesViewComponent } from './risk-rules-view.component';

describe('RiskRulesViewComponent', () => {
  let component: RiskRulesViewComponent;
  let fixture: ComponentFixture<RiskRulesViewComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RiskRulesViewComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(RiskRulesViewComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
