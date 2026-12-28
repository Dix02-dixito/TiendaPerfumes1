import { Component, ChangeDetectionStrategy } from '@angular/core';
import { AdminPage } from '../pagina';
import { PageState } from '../estado/estado';
import { FormsModule } from '@angular/forms';
import { MoneyPipe } from '../../compartido/soles.pipe';
import { RouterLink } from '@angular/router';
import { ElementRef, effect, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Chart, BarController, BarElement, CategoryScale, LinearScale, Tooltip } from 'chart.js';
import { today, displayDate } from '../pagina';
import { DashboardData, Ranking } from '../admin.modelos';
Chart.register(BarController, BarElement, CategoryScale, LinearScale, Tooltip);
@Component({
  selector: 'admin-dashboard',
  standalone: true,
  imports: [PageState, FormsModule, MoneyPipe, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
})
export class Dashboard extends AdminPage {
  date = displayDate;
  data?: DashboardData;
  from = '';
  to = '';
  max = today();
  canvas = viewChild<ElementRef<HTMLCanvasElement>>('canvas');
  constructor() {
    super();
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe(() => this.load());
    effect((onCleanup) => {
      const canvas = this.canvas()?.nativeElement;
      if (this.loading() || !canvas || !this.data) return;
      const rows = this.data.presentaciones;
      const chart = new Chart(canvas, {
        type: 'bar',
        data: {
          labels: this.sizes.map((ml) => ml + ' ml'),
          datasets: [
            {
              label: 'Unidades',
              data: this.sizes.map((ml) => rows.find((r) => r.ml === ml)?.unidades ?? 0),
              backgroundColor: ['#d4d4d4', '#8a1c2c', '#111'],
              maxBarThickness: 72,
            },
          ],
        },
        options: {
          maintainAspectRatio: false,
          animation: false,
          plugins: { legend: { display: false } },
          scales: {
            x: { grid: { display: false } },
            y: { beginAtZero: true, ticks: { precision: 0 } },
          },
        },
      });
      onCleanup(() => chart.destroy());
    });
  }
  load() {
    const params = this.route.snapshot.queryParamMap;
    const period = params.get('periodo');
    const periodo =
      period === 'total' || period === 'semana' || period === 'fechas' ? period : 'mes';
    this.from = params.get('desde') || '';
    this.to = params.get('hasta') || '';
    this.read(
      this.api.dashboard({
        periodo,
        desde: this.from,
        hasta: this.to,
        paginaSinVentas: Number(params.get('paginaSinVentas')) || 1,
      }),
      (d) => {
        this.data = d;
        this.max = d.filtro.hoy;
        this.from = periodo === 'total' ? '' : d.filtro.desde;
        this.to = periodo === 'total' ? '' : d.filtro.hasta;
      },
    );
  }
  filter(periodo: string, days?: number) {
    if (days) {
      const start = new Date(this.max + 'T00:00:00Z');
      start.setUTCDate(start.getUTCDate() - days + 1);
      this.from = start.toISOString().slice(0, 10);
      this.to = this.max;
    }
    if (
      periodo === 'fechas' &&
      (!this.from || !this.to || this.from > this.to || this.to > this.max)
    )
      return this.fail('Revisa ambas fechas. No se permiten fechas futuras.');
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams:
        periodo === 'fechas' ? { periodo, desde: this.from, hasta: this.to } : { periodo },
    });
  }
  page(n: number) {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParamsHandling: 'merge',
      queryParams: { paginaSinVentas: n },
    });
  }
  peak(rows: Ranking[]) {
    return Math.max(1, ...rows.map((x) => x.unidades));
  }
}
