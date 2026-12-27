import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AutoTraderHubViewComponent } from './auto-trader-hub-view.component';

describe('AutoTraderHubViewComponent', () => {
  let component: AutoTraderHubViewComponent;
  let fixture: ComponentFixture<AutoTraderHubViewComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AutoTraderHubViewComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AutoTraderHubViewComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
