import { Pipe, PipeTransform } from '@angular/core';
import { formatINR } from '../models/trading.models';

@Pipe({
  name: 'inr',
  standalone: true,
})
export class InrPipe implements PipeTransform {
  transform(value: number | null | undefined, decimals = 2): string {
    return formatINR(Number(value ?? 0), decimals);
  }
}
