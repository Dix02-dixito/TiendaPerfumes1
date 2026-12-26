package com.cibertec.app.controller;

import java.util.Map;
import org.springframework.beans.InvalidPropertyException;
import org.springframework.beans.TypeMismatchException;
import org.springframework.http.converter.HttpMessageNotReadableException;
import jakarta.persistence.OptimisticLockException;
import org.springframework.dao.ConcurrencyFailureException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.ResponseEntity;
import org.springframework.web.ErrorResponse;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.multipart.MaxUploadSizeExceededException;

@RestControllerAdvice
public class ErroresApi {
    @ExceptionHandler(IllegalArgumentException.class)
    ResponseEntity<?> datos(IllegalArgumentException ex) {
        return error(400, ex.getMessage());
    }

    @ExceptionHandler({InvalidPropertyException.class, TypeMismatchException.class, HttpMessageNotReadableException.class})
    ResponseEntity<?> formulario() {
        return error(400, "Revisa el formato de los datos.");
    }

    @ExceptionHandler({ConcurrencyFailureException.class, OptimisticLockException.class, DataIntegrityViolationException.class})
    ResponseEntity<?> conflicto() {
        return error(409, "Los datos cambiaron o están en uso. Actualiza la información antes de reintentar.");
    }

    @ExceptionHandler(MaxUploadSizeExceededException.class)
    ResponseEntity<?> archivo() {
        return error(413, "El archivo o el formulario excede el límite permitido.");
    }

    @ExceptionHandler(Exception.class)
    ResponseEntity<?> otro(Exception ex) {
        if (ex instanceof ErrorResponse web) {
            int status = web.getStatusCode().value();
            return error(status, switch (status) {
                case 404 -> "Recurso no encontrado.";
                case 405 -> "Método no permitido.";
                case 415 -> "Tipo de contenido no admitido.";
                default -> "Solicitud inválida.";
            });
        }
        org.slf4j.LoggerFactory.getLogger(getClass()).error("Error al procesar la solicitud", ex);
        return error(500, "No se pudo completar la solicitud.");
    }

    private ResponseEntity<?> error(int status, String mensaje) {
        return ResponseEntity.status(status).body(Map.of("message", mensaje == null ? "Datos inválidos." : mensaje));
    }
}
