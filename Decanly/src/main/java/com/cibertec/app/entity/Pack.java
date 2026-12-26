package com.cibertec.app.entity;
import jakarta.persistence.*;

import lombok.*;
import java.util.*;
import java.math.BigDecimal;

@Getter @Setter @NoArgsConstructor
@Entity @Table(name = "pack")
public class Pack {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY)
    @Column(name="id_pack") private Long idPack;
    @Column(name="titulo_pack", length=60) private String nombre;
    @Column(name="descripcion_pack", length=180) private String descripcion;
    @Column(name="etiqueta_pack", length=40) private String etiqueta="";
    @Column(name="activo_pack") private Boolean activo=true;
    @Version @Column(name="version_pack") private Integer version;
    @Column(name="descuento_pack") private Integer descuento;
    @Column(name="ml_predeterminado_pack") private Integer mlPredeterminado;
    @Column(name="imagen_id_pack") private Long imagenId;
    @ElementCollection
    @CollectionTable(name="pack_tamano", joinColumns=@JoinColumn(name="pack_id"))
    @Column(name="ml", nullable=false)
    private Set<Integer> tamanos = new TreeSet<>();

    @OneToMany(mappedBy="pack") @OrderBy("productoId ASC")
    private List<PackDetalle> detalles=new ArrayList<>();

    public BigDecimal getSubtotal() {
        return subtotal(mlPredeterminado, 0, false);
    }

    public BigDecimal subtotal(Integer ml, int descuentoGeneral, boolean aplicarDescuento) {
        BigDecimal total = BigDecimal.ZERO;
        for (PackDetalle detalle : detalles) {
            Presentacion v = detalle.getProducto().buscarPresentacion(ml == null ? detalle.getMl() : ml);
            if (v != null) {
                BigDecimal precio = aplicarDescuento
                        ? v.precioConDescuento(porcentaje(detalle.getProducto(), descuentoGeneral)) : v.getPrecio();
                total = total.add(precio.multiply(BigDecimal.valueOf(detalle.getCantidad())));
            }
        }
        return total;
    }

    public int porcentaje(Producto producto, int general) {
        // Las promociones anteriores conservan la regla de mejor oferta hasta configurar su descuento.
        return descuento == null ? Math.max(general, producto.getDescuento()) : descuento;
    }

    public boolean admite(Integer ml) {
        return ml == null ? mlPredeterminado == null : tamanos.contains(ml);
    }

    public boolean isConStock() {
        return disponible(mlPredeterminado);
    }

    public boolean disponible(Integer ml) {
        return existencias(ml) > 0;
    }

    public List<Variante> variantes(int descuentoGeneral) {
        List<Integer> opciones = new ArrayList<>(new TreeSet<>(tamanos));
        if (mlPredeterminado == null) opciones.add(0, null);
        return opciones.stream().map(ml -> new Variante(ml, subtotal(ml, descuentoGeneral, false),
                subtotal(ml, descuentoGeneral, true), existencias(ml))).toList();
    }

    public Variante varianteDesde(int descuentoGeneral) {
        return variantes(descuentoGeneral).stream().filter(v -> v.stock() > 0)
                .min(Comparator.comparing(Variante::total)
                        .thenComparing(v -> !Objects.equals(v.ml(), mlPredeterminado)))
                .orElse(null);
    }

    public record Variante(Integer ml, BigDecimal base, BigDecimal total, int stock) {
        public int porcentajeAhorro() {
            if (base.signum() <= 0) return 0;
            return base.subtract(total).multiply(BigDecimal.valueOf(100))
                    .divide(base, 0, java.math.RoundingMode.HALF_UP).intValue();
        }
    }

    public int existencias(Integer ml) {
        if (!admite(ml) || detalles.isEmpty()) return 0;
        int packs = Integer.MAX_VALUE;
        for (PackDetalle detalle : detalles) {
            Producto producto = detalle.getProducto();
            Presentacion v = producto.buscarPresentacion(ml == null ? detalle.getMl() : ml);
            if (!producto.isActivo() || v == null || detalle.getCantidad() <= 0) return 0;
            packs = Math.min(packs, v.getStock() / detalle.getCantidad());
        }
        return packs;
    }
}
