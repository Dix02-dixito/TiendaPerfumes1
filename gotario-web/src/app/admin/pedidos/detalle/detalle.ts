import { Component, ChangeDetectionStrategy } from '@angular/core';
import { AdminPage } from '../../pagina';
import { PageState } from '../../estado/estado';
import { RouterLink } from '@angular/router';
import { MoneyPipe } from '../../../compartido/soles.pipe';
import { Sale } from '../../admin.modelos';
import { displayDate } from '../../pagina';
@Component({
  selector: 'admin-detalle',
  standalone: true,
  imports: [PageState, RouterLink, MoneyPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './detalle.html',
  styleUrl: './detalle.scss',
})
export class OrderDetail extends AdminPage {
  order?: Sale;
  date = displayDate;
  ngOnInit() {
    this.load();
  }
  load() {
    this.read(
      this.api.order(Number(this.route.snapshot.paramMap.get('id'))),
      (d) => (this.order = d),
    );
  }
}
