package com.cibertec.app.dto;

import com.cibertec.app.entity.CarritoItem;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;

public record ResumenCarrito(BigDecimal total, BigDecimal ahorro) {
    public static final BigDecimal META = new BigDecimal("149.00");

    public static ResumenCarrito de(List<CarritoItem> carrito) {
        BigDecimal total = BigDecimal.ZERO, ahorro = BigDecimal.ZERO;
        for (var linea : carrito) {
            total = total.add(linea.getSubtotal());
            ahorro = ahorro.add(linea.getAhorro());
        }
        return new ResumenCarrito(total, ahorro);
    }
    public static boolean envioGratis(BigDecimal total) { return total.compareTo(META) >= 0; }
    public boolean gratis() { return envioGratis(total); }
    public BigDecimal falta() { return META.subtract(total).max(BigDecimal.ZERO); }
    public int porcentaje() {
        return total.min(META).multiply(BigDecimal.valueOf(100)).divide(META, 0, RoundingMode.DOWN).intValue();
    }
}
