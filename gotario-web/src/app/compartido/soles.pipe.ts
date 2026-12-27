import { Pipe, PipeTransform } from '@angular/core';

@Pipe({ name: 'money', standalone: true })
export class MoneyPipe implements PipeTransform {
  transform(n: number | null | undefined): string {
    return 'S/ ' + (Math.round(((n ?? 0) + Number.EPSILON) * 100) / 100).toFixed(2);
  }
}
