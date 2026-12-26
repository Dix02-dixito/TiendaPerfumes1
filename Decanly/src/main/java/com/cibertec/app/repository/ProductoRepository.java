package com.cibertec.app.repository;

import com.cibertec.app.entity.Producto;
import java.util.Optional;

import jakarta.persistence.LockModeType;

import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ProductoRepository extends JpaRepository<Producto, Long> {
	@EntityGraph(attributePaths = {"marca", "presentaciones"})
	@Query("select p from Producto p order by coalesce(p.ordenCatalogo, 2147483647), p.id")
	List<Producto> listarCatalogo();
	@EntityGraph(attributePaths = {"marca", "presentaciones"})
	@Query("select p from Producto p where p.activo = true and p.ordenInicio is not null order by p.ordenInicio")
	List<Producto> destacados();
    @Query("""
        select p.id from Producto p where p.activo = true
        order by case when p.ordenInicio is null then 1 else 0 end, p.ordenInicio,
                 coalesce(p.ordenCatalogo, 2147483647), p.id
        """)
    List<Long> idsPrincipales(Limit limite);
    @EntityGraph(attributePaths = {"marca", "presentaciones"})
    List<Producto> findByIdIn(List<Long> ids);
	boolean existsByIdAndActivoTrue(Long id);
	List<Producto> findAllByOrderByIdAsc();
	boolean existsByMarca_Id(Long marcaId);
	// Solo IDs: actualizar las fotos del carrito no carga los archivos ni los precios.
	@Query("select p.id as productoId, p.imagen.id as imagenId from Producto p where p.id in :ids and p.imagen is not null")
	List<Portada> portadas(@Param("ids") java.util.Collection<Long> ids);
	interface Portada {
		Long getProductoId();
		Long getImagenId();
	}
	@Lock(LockModeType.PESSIMISTIC_FORCE_INCREMENT)
	@Query("select p from Producto p where p.id = :id")
	Optional<Producto> bloquearPorId(@Param("id") Long id);
	
}
