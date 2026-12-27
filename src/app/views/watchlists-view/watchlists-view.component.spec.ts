import { ComponentFixture, TestBed } from '@angular/core/testing';

import { WatchlistsViewComponent } from './watchlists-view.component';

describe('WatchlistsViewComponent', () => {
  let component: WatchlistsViewComponent;
  let fixture: ComponentFixture<WatchlistsViewComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [WatchlistsViewComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(WatchlistsViewComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
