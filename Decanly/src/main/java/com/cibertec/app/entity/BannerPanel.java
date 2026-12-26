package com.cibertec.app.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

@Entity
@Table(name = "banner_panel")
@Getter @Setter
public class BannerPanel {
    @Id private Integer id;
    private int orden;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "imagen_id")
    private Imagen imagen;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "imagen_movil_id")
    private Imagen imagenMovil;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "producto_id")
    private Producto producto;
    @Column(length = 160, nullable = false) private String descripcion = "";
    @Column(length = 60, nullable = false) private String etiqueta = "";
    @Column(length = 100, nullable = false) private String titulo = "";
    @Column(name = "texto_enlace", length = 40, nullable = false) private String textoEnlace = "";
}
