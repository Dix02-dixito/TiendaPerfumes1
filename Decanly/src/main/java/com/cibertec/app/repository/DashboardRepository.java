package com.cibertec.app.repository;

import java.util.List;
import java.sql.ResultSet;
import java.sql.SQLException;

import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

import com.cibertec.app.dto.DashboardVentas.*;
import com.cibertec.app.dto.FiltroDashboard;

/** Consultas de solo lectura: agregados en SQL, sin entidades, imágenes ni clientes. */
@Repository
public class DashboardRepository {
    private final NamedParameterJdbcTemplate jdbc;
    private static final String PERIODO = "p.registro_manual = TRUE AND p.fechapedido >= :desde AND p.fechapedido < :fin";
    private static final String DETALLES = " FROM detallepedido d JOIN pedido p ON p.idpedido = d.pedidoid ";
    private static final String VENTAS = """
            SELECT pr.id_producto, pr.nombre_producto, pr.activo_producto,
                   SUM(d.cantidad) AS unidades,
                   SUM(CASE WHEN d.ml = 3 THEN d.cantidad ELSE 0 END) AS tres,
                   SUM(CASE WHEN d.ml = 5 THEN d.cantidad ELSE 0 END) AS cinco,
                   SUM(CASE WHEN d.ml = 10 THEN d.cantidad ELSE 0 END) AS diez,
                   SUM(d.precio * d.cantidad) AS importe
            """ + DETALLES + " JOIN producto pr ON pr.id_producto = d.productoid WHERE " + PERIODO
            + " GROUP BY pr.id_producto, pr.nombre_producto, pr.activo_producto ";
    private static final RowMapper<VentaPerfume> VENTA = (r, n) -> new VentaPerfume(
            r.getLong("id_producto"), r.getString("nombre_producto"), r.getBoolean("activo_producto"),
            r.getLong("unidades"), r.getLong("tres"), r.getLong("cinco"), r.getLong("diez"), r.getBigDecimal("importe"));
    private static final String SIN_VENTAS = """
             FROM producto pr
             LEFT JOIN (
                 SELECT d.productoid, MAX(p.fechapedido) AS ultima,
                        SUM(CASE WHEN p.fechapedido >= :desde AND p.fechapedido < :fin
                            THEN d.cantidad ELSE 0 END) AS cantidad_periodo
                 FROM detallepedido d JOIN pedido p ON p.idpedido = d.pedidoid
                 WHERE p.registro_manual = TRUE AND p.fechapedido < :manana
                 GROUP BY d.productoid
             ) v ON v.productoid = pr.id_producto
             WHERE pr.activo_producto = TRUE AND
            """;

    public DashboardRepository(NamedParameterJdbcTemplate jdbc) { this.jdbc = jdbc; }

    private MapSqlParameterSource parametros(FiltroDashboard f) {
        return new MapSqlParameterSource().addValue("desde", f.inicio()).addValue("fin", f.finExclusivo())
                .addValue("manana", f.manana()).addValue("corte", f.corteInactividad());
    }

    public Resumen resumen(FiltroDashboard f) {
        // Separado de las líneas para no multiplicar el total/descuento de un pedido.
        return jdbc.queryForObject("""
                SELECT COUNT(*) AS pedidos, COALESCE(SUM(p.subtotalpedido), 0) AS subtotal,
                       COALESCE(SUM(p.descuentopedido), 0) AS descuentos,
                       COALESCE(SUM(p.totalpedido), 0) AS total
                FROM pedido p WHERE
                """ + PERIODO, parametros(f), (r, n) -> new Resumen(r.getLong("pedidos"),
                        r.getBigDecimal("subtotal"), r.getBigDecimal("descuentos"), r.getBigDecimal("total")));
    }

    public List<VentaPresentacion> presentaciones(FiltroDashboard f) {
        return jdbc.query("SELECT d.ml, SUM(d.cantidad) AS unidades, SUM(d.precio*d.cantidad) AS importe"
                + DETALLES + " WHERE " + PERIODO + " GROUP BY d.ml ORDER BY d.ml", parametros(f),
                (r, n) -> new VentaPresentacion(r.getInt("ml"), r.getLong("unidades"), r.getBigDecimal("importe")));
    }

    public long contarVendidos(FiltroDashboard f) {
        return jdbc.queryForObject("SELECT COUNT(DISTINCT d.productoid)" + DETALLES + " WHERE " + PERIODO,
                parametros(f), Long.class);
    }

    public List<VentaPerfume> ventas(FiltroDashboard f, boolean ascendente, int limite, long desplazamiento) {
        String orden = ascendente ? "ASC" : "DESC";
        return jdbc.query(VENTAS + " ORDER BY unidades " + orden + ", pr.id_producto ASC LIMIT :limite OFFSET :offset",
                parametros(f).addValue("limite", limite).addValue("offset", desplazamiento), VENTA);
    }

    private String condicionSinVentas(FiltroDashboard f) {
        return switch (f.inactividad()) {
            case "periodo" -> "COALESCE(v.cantidad_periodo, 0) = 0";
            case "nunca" -> "v.ultima IS NULL";
            default -> "(v.ultima IS NULL OR v.ultima < :corte)";
        };
    }

    public long contarSinVentas(FiltroDashboard f) {
        return jdbc.queryForObject("SELECT COUNT(*)" + SIN_VENTAS + condicionSinVentas(f), parametros(f), Long.class);
    }

    public List<SinVenta> sinVentas(FiltroDashboard f, int limite, long desplazamiento) {
        return jdbc.query("""
                SELECT pr.id_producto, pr.nombre_producto, v.ultima,
                       (SELECT COALESCE(SUM(s.stock_presentacion),0) FROM presentacion s
                        WHERE s.producto_id_presentacion = pr.id_producto) AS stock
                """ + SIN_VENTAS + condicionSinVentas(f)
                + " ORDER BY CASE WHEN v.ultima IS NULL THEN 0 ELSE 1 END, v.ultima, pr.id_producto LIMIT :limite OFFSET :offset",
                parametros(f).addValue("limite", limite).addValue("offset", desplazamiento),
                (r, n) -> new SinVenta(r.getLong("id_producto"), r.getString("nombre_producto"), ultima(r), r.getLong("stock")));
    }

    private java.time.LocalDateTime ultima(ResultSet r) throws SQLException {
        var fecha = r.getTimestamp("ultima");
        return fecha == null ? null : fecha.toLocalDateTime();
    }
}
