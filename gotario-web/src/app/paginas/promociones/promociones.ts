import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY, Subject, catchError, expand, reduce, startWith, switchMap } from 'rxjs';
import { Pack } from '../../core/api.modelos';
import { TiendaService } from '../../core/tienda.service';
import { PackCard } from '../../compartido/tarjeta-pack/tarjeta-pack';

@Component({
  selector: 'app-promotions',
  imports: [RouterLink, PackCard],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './promociones.html',
  styleUrl: './promociones.scss',
})
export class Promotions {
  private tienda = inject(TiendaService);
  readonly packs = signal<Pack[] | null>(null);
  readonly error = signal(false);
  readonly recargar = new Subject<void>();
  constructor() {
    this.recargar
      .pipe(
        startWith(null),
        switchMap(() => {
          this.error.set(false);
          return this.tienda.packs().pipe(
            expand((r) => (r.pagina < r.paginas ? this.tienda.packs(r.pagina + 1) : EMPTY)),
            reduce((items, r) => items.concat(r.items), [] as Pack[]),
            catchError(() => {
              this.error.set(true);
              return EMPTY;
            }),
          );
        }),
        takeUntilDestroyed(),
      )
      .subscribe((p) => this.packs.set(p));
  }
}
