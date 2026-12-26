package com.cibertec.app.repository;
import com.cibertec.app.entity.ColeccionInicio;
import jakarta.persistence.LockModeType;
import java.util.Optional;
import org.springframework.data.jpa.repository.*;

public interface ColeccionInicioRepository extends JpaRepository<ColeccionInicio, Integer> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select c from ColeccionInicio c where c.id = 1")
    Optional<ColeccionInicio> bloquear();
}
