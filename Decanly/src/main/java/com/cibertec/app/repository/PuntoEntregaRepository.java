package com.cibertec.app.repository;

import com.cibertec.app.entity.PuntoEntrega;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.transaction.annotation.Transactional;

public interface PuntoEntregaRepository extends JpaRepository<PuntoEntrega, Long> {
    List<PuntoEntrega> findByActivoTrueOrderByOrdenAscIdAsc();
    List<PuntoEntrega> findAllByOrderByOrdenAscIdAsc();
    Optional<PuntoEntrega> findByIdAndActivoTrue(Long id);

    @Transactional
    @Modifying
    @Query("delete from PuntoEntrega p where p.id = :id and p.version = :version")
    int eliminarVersion(Long id, Long version);
}
