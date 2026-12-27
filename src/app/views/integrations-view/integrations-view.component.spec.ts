import { ComponentFixture, TestBed } from '@angular/core/testing';

import { IntegrationsViewComponent } from './integrations-view.component';

describe('IntegrationsViewComponent', () => {
  let component: IntegrationsViewComponent;
  let fixture: ComponentFixture<IntegrationsViewComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [IntegrationsViewComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(IntegrationsViewComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
