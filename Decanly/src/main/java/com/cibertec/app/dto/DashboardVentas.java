package com.cibertec.app.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public record DashboardVentas(FiltroDashboard filtro, Resumen resumen, long unidades,
        List<VentaPerfume> masVendidos, List<VentaPerfume> menosVendidos,
        List<VentaPresentacion> presentaciones, Pagina<VentaPerfume> ventas, Pagina<SinVenta> sinVentas) {

    public record Resumen(long pedidos, BigDecimal subtotal, BigDecimal descuentos, BigDecimal total) { }
    public record VentaPerfume(long id, String nombre, boolean activo, long unidades,
            long tresMl, long cincoMl, long diezMl, BigDecimal importe) { }
    public record VentaPresentacion(int ml, long unidades, BigDecimal importe) { }
    public record SinVenta(long id, String nombre, LocalDateTime ultimaVenta, long stock) { }
    public record Pagina<T>(List<T> filas, int numero, long total, int paginas) {
        public boolean isAnterior() { return numero > 1; }
        public boolean isSiguiente() { return numero < paginas; }
    }
}
