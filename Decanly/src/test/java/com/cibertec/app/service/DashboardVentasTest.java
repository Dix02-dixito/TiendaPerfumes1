package com.cibertec.app.service;

import static org.junit.jupiter.api.Assertions.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import com.cibertec.app.dto.FiltroDashboard;
import com.cibertec.app.repository.DashboardRepository;

@DataJpaTest(properties = {"spring.jpa.hibernate.ddl-auto=create-drop", "spring.sql.init.mode=never"}, showSql = false)
@Import({DashboardRepository.class, DashboardService.class})
class DashboardVentasTest {
    static final LocalDate HOY = LocalDate.of(2026, 11, 7);
    @Autowired JdbcTemplate jdbc;
    @Autowired DashboardService servicio;

    @BeforeEach void datos() {
        for (int id = 1; id <= 6; id++) producto(id, id != 5);
        pedido(1, "2026-11-02 13:00:00", true, "80.00", "10.00");
        linea(1, 1, 3, 2, "10.00"); linea(1, 1, 5, 1, "20.00"); linea(1, 2, 10, 1, "40.00");
        pedido(2, "2026-11-07 23:59:59", true, "97.50", "7.50");
        linea(2, 1, 3, 3, "12.50"); linea(2, 5, 10, 2, "30.00");
        pedido(3, "2026-10-01 00:00:00", true, "9.99", "0.00"); linea(3, 3, 5, 1, "9.99");
        pedido(4, "2026-07-30 00:00:00", true, "8.00", "0.00"); linea(4, 4, 10, 1, "8.00");
        pedido(5, "2026-11-04 00:00:00", false, "99.00", "0.00"); linea(5, 6, 3, 99, "1.00");
        pedido(6, "2026-11-08 00:00:00", true, "500.00", "0.00"); linea(6, 1, 3, 5, "100.00");
    }

    private FiltroDashboard filtro(String periodo, String inactividad) {
        return FiltroDashboard.crear(periodo, "", "", inactividad, "mas", 1, 1, HOY);
    }
    private void producto(int id, boolean activo) {
        jdbc.update("INSERT INTO producto(id_producto,nombre_producto,activo_producto,version_producto) VALUES (?,?,?,0)",
                id, "Perfume " + id, activo);
        for (int ml : List.of(3,5,10)) jdbc.update("""
                INSERT INTO presentacion(producto_id_presentacion,ml_presentacion,precio_presentacion,stock_presentacion)
                VALUES (?,?,999.00,5)
                """, id, ml);
    }
    private void pedido(int id, String fecha, boolean manual, String subtotal, String descuento) {
        var sub = new BigDecimal(subtotal); var rebaja = new BigDecimal(descuento);
        jdbc.update("""
                INSERT INTO pedido(idpedido,nombrecliente,telefono,direccion,fechapedido,estadopedido,
                subtotalpedido,descuentopedido,totalpedido,registro_manual,token_registro,fecha_registro)
                VALUES (?,'Cliente prueba','900000000','',?,'ENTREGADO',?,?,?,?,?,CURRENT_TIMESTAMP)
                """, id, java.sql.Timestamp.valueOf(fecha), sub, rebaja, sub.subtract(rebaja), manual, UUID.randomUUID().toString());
    }
    private void linea(int pedido, int producto, int ml, int cantidad, String precio) {
        jdbc.update("INSERT INTO detallepedido(pedidoid,productoid,ml,cantidad,precio,nombreproducto) VALUES (?,?,?,?,?,'Nombre histórico')",
                pedido, producto, ml, cantidad, new BigDecimal(precio));
    }
    private void importe(String esperado, BigDecimal real) { assertEquals(0, new BigDecimal(esperado).compareTo(real)); }

    @Test void totalesNoSeMultiplicanPorLasLineasYConservanPreciosHistoricos() {
        var d = servicio.consultar(filtro("mes", "periodo"));
        assertEquals(2, d.resumen().pedidos()); importe("177.50", d.resumen().subtotal());
        importe("17.50", d.resumen().descuentos()); importe("160.00", d.resumen().total());
        assertEquals(9, d.unidades()); assertEquals(3, d.ventas().total());
        var primero = d.masVendidos().get(0); assertEquals(1, primero.id()); assertEquals(6, primero.unidades());
        assertEquals(5, primero.tresMl()); assertEquals(1, primero.cincoMl()); importe("77.50", primero.importe());
        assertEquals(2, d.menosVendidos().get(0).id());
        assertTrue(d.ventas().filas().stream().anyMatch(v -> v.id() == 5 && !v.activo()));
        assertEquals(List.of(5L, 1L, 3L), d.presentaciones().stream().map(v -> v.unidades()).toList());
        importe("177.50", d.ventas().filas().stream().map(v -> v.importe()).reduce(BigDecimal.ZERO, BigDecimal::add));
        importe("177.50", d.presentaciones().stream().map(v -> v.importe()).reduce(BigDecimal.ZERO, BigDecimal::add));
    }

    @Test void incluyeTodoElUltimoDiaYExcluyeVentasFueraDelRango() {
        var f = FiltroDashboard.crear("fechas", "2026-11-07", "2026-11-07", "periodo", "mas", 1, 1, HOY);
        var d = servicio.consultar(f); assertEquals(1, d.resumen().pedidos()); importe("90.00", d.resumen().total());
        assertEquals(5, d.unidades());
        var historico = servicio.consultar(filtro("total", "periodo"));
        assertEquals(4, historico.resumen().pedidos()); importe("177.99", historico.resumen().total());
        assertEquals(11, historico.unidades());
    }

    @Test void sinVentasDistinguePeriodoInactividadYNingunaVentaManual() {
        assertEquals(List.of(6L,4L,3L), servicio.consultar(filtro("mes", "periodo")).sinVentas().filas().stream().map(v -> v.id()).toList());
        assertEquals(3, servicio.consultar(filtro("mes", "30")).sinVentas().total());
        assertEquals(2, servicio.consultar(filtro("mes", "60")).sinVentas().total());
        assertEquals(2, servicio.consultar(filtro("mes", "90")).sinVentas().total());
        var nunca = servicio.consultar(filtro("mes", "nunca")).sinVentas();
        assertEquals(1, nunca.total()); assertEquals(6, nunca.filas().get(0).id());
        assertNull(nunca.filas().get(0).ultimaVenta()); assertEquals(15, nunca.filas().get(0).stock());
        // Cambiar el período no cambia los últimos 60 días respecto a hoy.
        assertEquals(2, servicio.consultar(filtro("total", "60")).sinVentas().total());
    }

    @Test void inactividadIncluyeHoyYRespetaLaFechaDelLimite() {
        producto(7,true); producto(8,true);
        pedido(7, HOY.minusDays(29) + " 00:00:00", true,"1.00","0.00"); linea(7,7,3,1,"1.00");
        pedido(8, HOY.minusDays(30) + " 23:59:59", true,"1.00","0.00"); linea(8,8,3,1,"1.00");
        var ids = servicio.consultar(filtro("mes","30")).sinVentas().filas().stream().map(v->v.id()).toList();
        assertFalse(ids.contains(7L)); assertTrue(ids.contains(8L));
    }

    @Test void paginasAcotadasSinDuplicadosNiDesbordamientosPorParametrosGrandes() {
        for (int i=7;i<=26;i++) producto(i,true);
        var f = filtro("mes","periodo"); var primera = servicio.consultar(f).sinVentas();
        assertEquals(23,primera.total()); assertEquals(10,primera.filas().size()); assertEquals(3,primera.paginas());
        var ultima = servicio.consultar(FiltroDashboard.crear("mes","","","periodo","mas",Integer.MAX_VALUE,Integer.MAX_VALUE,HOY));
        assertEquals(3,ultima.sinVentas().numero()); assertEquals(3,ultima.sinVentas().filas().size());
        assertTrue(ultima.sinVentas().filas().stream().noneMatch(v -> primera.filas().stream().anyMatch(p->p.id()==v.id())));
        assertEquals(1,ultima.ventas().numero());
    }

    @Test void baseSinVentasMuestraCerosYFormatosCompletos() {
        jdbc.update("DELETE FROM detallepedido"); jdbc.update("DELETE FROM pedido");
        var d = servicio.consultar(filtro("mes","periodo")); assertEquals(0,d.resumen().pedidos());
        importe("0",d.resumen().total()); assertEquals(0,d.unidades());
        assertTrue(d.masVendidos().isEmpty()); assertTrue(d.menosVendidos().isEmpty()); assertTrue(d.ventas().filas().isEmpty());
        assertEquals(3,d.presentaciones().size()); assertEquals(5,d.sinVentas().total());
    }
}
