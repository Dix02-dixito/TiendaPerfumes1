package com.cibertec.app.dto;

import lombok.Getter;
import lombok.Setter;

@Getter @Setter
public class EntregaFormulario {
    public enum Modalidad { LIMA, CONTRA_ENTREGA, SHALOM }
    private Modalidad modalidad = Modalidad.LIMA;
    private String nombreCliente;
    private String telefono;
    private String direccion;
    private String dni;
    private String agencia;
    private Long puntoId;
    private boolean aceptaTerminos;
}
