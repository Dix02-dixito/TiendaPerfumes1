package com.cibertec.app.entity;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

@Entity @Table(name = "escaparate_configuracion") @Getter @Setter
public class EscaparateConfiguracion {
    @Id private Integer id = 1;
    @Version private Long version = 0L;
}
