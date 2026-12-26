package com.cibertec.app.repository;

import com.cibertec.app.entity.BannerConfiguracion;
import jakarta.persistence.LockModeType;
import java.util.Optional;
import org.springframework.data.jpa.repository.*;

public interface BannerConfiguracionRepository extends JpaRepository<BannerConfiguracion, Integer> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select b from BannerConfiguracion b where b.id = 1")
    Optional<BannerConfiguracion> bloquear();
}
