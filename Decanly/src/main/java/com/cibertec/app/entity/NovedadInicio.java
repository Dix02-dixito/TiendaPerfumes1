package com.cibertec.app.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

@Entity
@Table(name = "novedad_inicio")
@Getter @Setter
public class NovedadInicio {
    @Id private Integer posicion;
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "producto_id", unique = true)
    private Producto producto;
    @Column(name = "imagen_id")
    private Long imagenId;
    @Column(name = "texto_portada", length = 180)
    private String textoPortada;
    private boolean favorito;
}
