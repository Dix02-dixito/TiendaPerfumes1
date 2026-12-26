package com.cibertec.app.repository;
import com.cibertec.app.entity.EscaparateConfiguracion;
import jakarta.persistence.LockModeType;
import java.util.Optional;
import org.springframework.data.jpa.repository.*;

public interface EscaparateConfiguracionRepository extends JpaRepository<EscaparateConfiguracion, Integer> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select c from EscaparateConfiguracion c where c.id = 1")
    Optional<EscaparateConfiguracion> bloquear();
}
