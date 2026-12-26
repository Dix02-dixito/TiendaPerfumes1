package com.cibertec.app.dto;

import java.math.BigDecimal;
import java.util.List;
import java.util.Set;
import org.springframework.data.domain.Page;
import com.cibertec.app.entity.*;

// Proyecciones sin relaciones JPA, contenido binario ni referencias circulares.
public final class CatalogoApi {
    private CatalogoApi() {}

    public record Pagina<T>(List<T> items, int pagina, int paginas, long total) {
        public static <T> Pagina<T> de(Page<T> page) {
            return new Pagina<>(page.getContent(), page.getNumber() + 1, page.getTotalPages(), page.getTotalElements());
        }
    }

    public record MarcaDto(Long id, String nombre) {
        public static MarcaDto de(Marca m) {
            return m == null ? null : new MarcaDto(m.getId(), m.getNombre());
        }
    }

    public record Tamano(Integer ml, BigDecimal precio, BigDecimal precioFinal, Integer stock, Long imagenId) {
        public static Tamano de(Presentacion v) {
            return new Tamano(v.getMl(), v.getPrecio(), v.getPrecioFinal(), v.getStock(), v.getImagenId());
        }
    }

    public record Perfume(Long id, String nombre, MarcaDto marca, Producto.Publico publico, String ocasion,
            String notas, Integer descuento, Long imagenId, boolean conStock, List<Tamano> presentaciones) {
        public static Perfume de(Producto p) {
            return new Perfume(p.getId(), p.getNombre(), MarcaDto.de(p.getMarca()), p.getPublico(), p.getOcasion(),
                    p.getNotas(), p.getDescuento(), p.getImagen() == null ? null : p.getImagen().getId(),
                    p.isConStock(), p.getPresentaciones().stream().map(Tamano::de).toList());
        }
    }

    public record ProductoAdmin(Perfume producto, boolean activo, Integer version, Integer ordenCatalogo, Integer ordenInicio) {
        public static ProductoAdmin de(Producto p) {
            return new ProductoAdmin(Perfume.de(p), p.isActivo(), p.getVersion(), p.getOrdenCatalogo(), p.getOrdenInicio());
        }
    }

    public record Componente(Perfume producto, Integer ml, Integer cantidad) {}
    public record Promocion(Long id, String nombre, String descripcion, String etiqueta, Long imagenId,
            Integer descuento, Integer mlPredeterminado, Set<Integer> tamanos, List<Componente> detalles,
            List<Pack.Variante> variantes, Pack.Variante desde) {
        public static Promocion de(Pack p, int descuentoGeneral) {
            var detalles = p.getDetalles().stream().map(d ->
                    new Componente(Perfume.de(d.getProducto()), d.getMl(), d.getCantidad())).toList();
            return new Promocion(p.getIdPack(), p.getNombre(), p.getDescripcion(), p.getEtiqueta(), p.getImagenId(),
                    p.getDescuento(), p.getMlPredeterminado(), Set.copyOf(p.getTamanos()), detalles,
                    p.variantes(descuentoGeneral), p.varianteDesde(descuentoGeneral));
        }
    }
    public record PackAdmin(Promocion pack, Boolean activo, Integer version) {
        public static PackAdmin de(Pack p, int descuento) {
            return new PackAdmin(Promocion.de(p, descuento), p.getActivo(), p.getVersion());
        }
    }
}
