package com.cibertec.app.entity;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

@Entity @Table(name = "coleccion_inicio") @Getter @Setter
public class ColeccionInicio {
    @Id private Integer id = 1;
    @Version private Long version = 0L;
    @Column(length=60, nullable=false) private String etiqueta = "Colección destacada";
    @Column(length=160, nullable=false) private String titulo = "Descubre una\nnueva forma de\nllevar tu perfume.";
    @Column(name="titulo_movil", length=160, nullable=false) private String tituloMovil = "No vuelvas a\nllevar el mismo\naroma dos veces.";
    @Column(length=400, nullable=false) private String descripcion = "Perfumes que siempre quisiste probar, en formatos de 3, 5 y 10 ml. Encuentra tus favoritos y lleva contigo solo lo que necesitas.";
    @Column(name="texto_enlace", length=40, nullable=false) private String textoEnlace = "Ver la colección";
    @Column(name="producto_id") private Long productoId;
    @Column(name="imagen_id") private Long imagenId;
    @Column(name="imagen_movil_id") private Long imagenMovilId;
    @Column(length=160, nullable=false) private String alternativa = "Creed Aventus junto a un decant sobre piedra natural";
}
