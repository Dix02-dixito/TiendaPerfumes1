package com.cibertec.app.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

@Entity
@Table(name = "banner_configuracion")
@Getter @Setter
public class BannerConfiguracion {
    @Id private Integer id = 1;
    private int cantidad = 3;
    private boolean publicado;
    @Version private Long version = 0L;
}
