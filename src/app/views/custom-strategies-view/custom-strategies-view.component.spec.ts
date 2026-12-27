import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CustomStrategiesViewComponent } from './custom-strategies-view.component';

describe('CustomStrategiesViewComponent', () => {
  let component: CustomStrategiesViewComponent;
  let fixture: ComponentFixture<CustomStrategiesViewComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CustomStrategiesViewComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(CustomStrategiesViewComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
