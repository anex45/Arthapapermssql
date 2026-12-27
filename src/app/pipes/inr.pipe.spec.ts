import { InrPipe } from './inr.pipe';

describe('InrPipe', () => {
  it('create an instance and format INR values', () => {
    const pipe = new InrPipe();
    expect(pipe).toBeTruthy();
    expect(pipe.transform(1000)).toContain('1,000.00');
  });
});
