import { ComponentFixture, TestBed } from '@angular/core/testing';

import { WorkflowGuideComponent } from './workflow-guide.component';

describe('WorkflowGuideComponent', () => {
  let component: WorkflowGuideComponent;
  let fixture: ComponentFixture<WorkflowGuideComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [WorkflowGuideComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(WorkflowGuideComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
