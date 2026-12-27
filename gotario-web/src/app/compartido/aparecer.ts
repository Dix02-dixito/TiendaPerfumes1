import { Directive, ElementRef, OnDestroy, OnInit, inject } from '@angular/core';

@Directive({ selector: '[appReveal]', host: { class: 'reveal' } })
export class Reveal implements OnInit, OnDestroy {
  private el = inject<ElementRef<HTMLElement>>(ElementRef);
  private io?: IntersectionObserver;

  ngOnInit() {
    const n = this.el.nativeElement;
    if (!('IntersectionObserver' in window)) { n.classList.add('in'); return; }
    this.io = new IntersectionObserver(es => {
      if (es.some(e => e.isIntersecting)) { n.classList.add('in'); this.io?.disconnect(); }
    }, { threshold: 0.12 });
    this.io.observe(n);
  }
  ngOnDestroy() { this.io?.disconnect(); }
}
