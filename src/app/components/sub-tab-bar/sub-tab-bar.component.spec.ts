import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SubTabBarComponent } from './sub-tab-bar.component';

describe('SubTabBarComponent', () => {
  let component: SubTabBarComponent;
  let fixture: ComponentFixture<SubTabBarComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SubTabBarComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(SubTabBarComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
