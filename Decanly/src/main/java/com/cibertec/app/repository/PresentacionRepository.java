package com.cibertec.app.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.cibertec.app.entity.Presentacion;

import jakarta.persistence.LockModeType;

public interface PresentacionRepository
        extends JpaRepository<Presentacion, Long> {

    List<Presentacion> findByProducto_IdOrderByMlAsc(
            Long productoId);

    Optional<Presentacion> findByProducto_IdAndMl(
            Long productoId,
            Integer ml);
    interface FotoPresentacion {
        Long getProductoId();
        Integer getMl();
        Long getImagenId();
    }

    @Query("""
            select p.id as productoId, v.ml as ml, coalesce(v.imagenId, p.imagen.id) as imagenId
            from Presentacion v join v.producto p where p.id in :ids
            """)
    List<FotoPresentacion> fotosDeProductos(@Param("ids") List<Long> ids);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
            select p from Presentacion p
            where p.producto.id = :productoId
              and p.ml = :ml
            """)
    Optional<Presentacion> bloquearPorProductoYml(
            @Param("productoId") Long productoId,
            @Param("ml") Integer ml);
}