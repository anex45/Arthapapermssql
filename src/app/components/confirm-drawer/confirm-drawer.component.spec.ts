import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ConfirmDrawerComponent } from './confirm-drawer.component';

describe('ConfirmDrawerComponent', () => {
  let component: ConfirmDrawerComponent;
  let fixture: ComponentFixture<ConfirmDrawerComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ConfirmDrawerComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ConfirmDrawerComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
