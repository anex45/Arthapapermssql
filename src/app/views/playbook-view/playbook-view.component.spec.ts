import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PlaybookViewComponent } from './playbook-view.component';

describe('PlaybookViewComponent', () => {
  let component: PlaybookViewComponent;
  let fixture: ComponentFixture<PlaybookViewComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PlaybookViewComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(PlaybookViewComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
