package com.cibertec.app.repository;

import java.util.List;
import java.util.StringJoiner;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.support.PageableExecutionUtils;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class PaginaCatalogoRepository {
    private final NamedParameterJdbcTemplate jdbc;

    public PaginaCatalogoRepository(NamedParameterJdbcTemplate jdbc) { this.jdbc = jdbc; }

    public Page<Long> buscar(String texto, String marca, String ocasion, List<String> notas, String orden,
            String seccion, Pageable pagina) {
        var parametros = new MapSqlParameterSource();
        var desde = new StringBuilder("""
                FROM producto p JOIN marca m ON m.id_marca = p.marca_id_producto
                WHERE p.activo_producto = true
                """);
        if (!texto.isEmpty()) {
            desde.append(" AND LOWER(CONCAT(p.nombre_producto, ' ', m.nombre_marca)) LIKE :texto ESCAPE '!'");
            String literal = texto.replace("!", "!!").replace("%", "!%").replace("_", "!_");
            parametros.addValue("texto", "%" + literal + "%");
        }
        if (!marca.isBlank()) {
            desde.append(" AND LOWER(m.nombre_marca) = LOWER(:marca)");
            parametros.addValue("marca", marca);
        }
        if (!ocasion.isBlank()) {
            desde.append(" AND p.ocasion_producto = :ocasion");
            parametros.addValue("ocasion", ocasion);
        }
        if (!seccion.equals("Todo")) {
            desde.append(" AND p.publico_producto IN (:seccion, 'Unisex')");
            parametros.addValue("seccion", seccion);
        }
        if (!notas.isEmpty()) {
            var condiciones = new StringJoiner(" OR ", " AND (", ")");
            for (int i = 0; i < notas.size(); i++) {
                condiciones.add("LOWER(p.notas_producto) LIKE :nota" + i);
                parametros.addValue("nota" + i, "%" + notas.get(i) + "%");
            }
            desde.append(condiciones);
        }

        String prioridad = "COALESCE(p.orden_catalogo_producto, 2147483647), p.id_producto";
        String precio = """
                (SELECT ROUND(MIN(v.precio_presentacion) * (100 - COALESCE(p.descuento_producto, 0)) / 100, 2)
                 FROM presentacion v WHERE v.producto_id_presentacion = p.id_producto AND v.ml_presentacion = 3)
                """;
        String ordenar = switch (orden) {
            case "name" -> "p.nombre_producto, " + prioridad;
            case "price-up" -> precio + " ASC, " + prioridad;
            case "price-down" -> precio + " DESC, " + prioridad;
            default -> prioridad;
        };
        parametros.addValue("limite", pagina.getPageSize()).addValue("inicio", pagina.getOffset());
        var ids = jdbc.queryForList("SELECT p.id_producto " + desde + " ORDER BY " + ordenar
                + " LIMIT :limite OFFSET :inicio", parametros, Long.class);
        return PageableExecutionUtils.getPage(ids, pagina,
                () -> jdbc.queryForObject("SELECT COUNT(*) " + desde, parametros, Long.class));
    }
}
