package com.cibertec.app.service;

import java.util.List;
import com.cibertec.app.entity.CarritoItem;
import com.cibertec.app.dto.SeleccionPack;

public interface CarritoService {

    List<CarritoItem> modificarLinea(
            String lineaId,
            String accion,
            List<CarritoItem> actuales);

    List<CarritoItem> agregarProducto(
            Long productoId,
            Integer ml,
            Integer cantidad,
            List<CarritoItem> actuales);

    default List<CarritoItem> agregarPromocion(Long packId, List<CarritoItem> actuales) {
        return agregarPromocion(packId, null, actuales);
    }

    default List<CarritoItem> agregarPromocion(Long packId, Integer ml, List<CarritoItem> actuales) {
        return agregarPromocion(packId, ml, 1, actuales);
    }

    List<CarritoItem> agregarPromocion(Long packId, Integer ml, int cantidad, List<CarritoItem> actuales);

    List<CarritoItem> agregarPackPersonalizado(
            List<SeleccionPack> seleccion,
            List<CarritoItem> actuales);
}
