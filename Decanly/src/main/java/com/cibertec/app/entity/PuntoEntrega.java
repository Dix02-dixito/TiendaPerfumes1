package com.cibertec.app.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

@Entity
@Table(name="punto_entrega")
@Getter @Setter
public class PuntoEntrega {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
    @Column(nullable=false, length=80) private String nombre;
    @Column(nullable=false, length=140) private String referencia = "";
    private int orden;
    private boolean activo;
    @Version private Long version;

    public String descripcion() {
        return referencia.isBlank() ? nombre : nombre + " · " + referencia;
    }
}
