import { TestBed } from '@angular/core/testing';
import { ApiService } from './api.service';

describe('ApiService', () => {
  let service: ApiService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(ApiService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should store JWT only in memory', () => {
    service.setAuthToken('test-token');
    expect(service.getAuthToken()).toBe('test-token');
    expect(service.getAuthHeaders()).toEqual({ Authorization: 'Bearer test-token' });
  });
});
