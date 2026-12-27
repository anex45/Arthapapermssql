import { ComponentFixture, TestBed } from '@angular/core/testing';

import { IntegrationGateBannerComponent } from './integration-gate-banner.component';

describe('IntegrationGateBannerComponent', () => {
  let component: IntegrationGateBannerComponent;
  let fixture: ComponentFixture<IntegrationGateBannerComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [IntegrationGateBannerComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(IntegrationGateBannerComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
