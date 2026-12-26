package com.cibertec.app.service;

import com.cibertec.app.entity.Imagen;
import com.cibertec.app.repository.ImagenRepository;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.*;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.Locale;
import java.util.UUID;
import javax.imageio.*;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

@Service
public class ImagenBannerService {
    private final ImagenRepository imagenes;
    public ImagenBannerService(ImagenRepository imagenes) { this.imagenes = imagenes; }

    public Imagen guardar(MultipartFile archivo) {
        if (archivo.getSize() > 2 * 1024 * 1024) throw new IllegalArgumentException("Cada imagen permite hasta 2 MB.");
        try (var entrada = ImageIO.createImageInputStream(new ByteArrayInputStream(archivo.getBytes()))) {
            var lectores = ImageIO.getImageReaders(entrada);
            if (!lectores.hasNext()) throw new IllegalArgumentException("Selecciona una imagen JPG o PNG válida.");
            var lector = lectores.next();
            BufferedImage original;
            String formato;
            try {
                formato = lector.getFormatName().toLowerCase(Locale.ROOT);
                if (!formato.equals("jpeg") && !formato.equals("png"))
                    throw new IllegalArgumentException("El banner admite imágenes JPG o PNG.");
                lector.setInput(entrada, true, true);
                int ancho = lector.getWidth(0), alto = lector.getHeight(0);
                if (ancho < 100 || alto < 100 || ancho > 8000 || alto > 8000 || (long) ancho * alto > 12_000_000)
                    throw new IllegalArgumentException("Usa una imagen de al menos 100 × 100 px y como máximo 12 megapíxeles (8000 px por lado).");
                original = lector.read(0);
            } finally { lector.dispose(); }
            // Redimensiona sin deformar y elimina metadatos; no acepta SVG ni contenido ejecutable.
            double escala = Math.min(1d, 2400d / Math.max(original.getWidth(), original.getHeight()));
            var salida = new BufferedImage(Math.max(1, (int) Math.round(original.getWidth() * escala)),
                    Math.max(1, (int) Math.round(original.getHeight() * escala)),
                    formato.equals("png") ? BufferedImage.TYPE_INT_ARGB : BufferedImage.TYPE_INT_RGB);
            var g = salida.createGraphics();
            try {
                g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC);
                g.drawImage(original, 0, 0, salida.getWidth(), salida.getHeight(), null);
            } finally { g.dispose(); }
            byte[] bytes;
            try (var buffer = new ByteArrayOutputStream(); var out = ImageIO.createImageOutputStream(buffer)) {
                var escritor = ImageIO.getImageWritersByFormatName(formato).next();
                try {
                    escritor.setOutput(out);
                    var parametros = escritor.getDefaultWriteParam();
                    if (formato.equals("jpeg")) {
                        parametros.setCompressionMode(ImageWriteParam.MODE_EXPLICIT);
                        parametros.setCompressionQuality(.9f);
                    }
                    escritor.write(null, new IIOImage(salida, null, null), parametros);
                    out.flush(); bytes = buffer.toByteArray();
                } finally { escritor.dispose(); }
            }
            if (bytes.length > 2 * 1024 * 1024)
                throw new IllegalArgumentException("La imagen procesada supera 2 MB. Reduce sus dimensiones o utiliza JPG.");
            var imagen = new Imagen();
            imagen.setNombreArchivo("banner-" + UUID.randomUUID() + (formato.equals("png") ? ".png" : ".jpg"));
            imagen.setTipoMime("image/" + formato); imagen.setContenido(bytes);
            imagen.setSha256(HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes)));
            return imagenes.save(imagen);
        } catch (IOException ex) {
            throw new IllegalArgumentException("No se pudo leer la imagen. Selecciona un JPG o PNG válido.", ex);
        } catch (NoSuchAlgorithmException ex) { throw new IllegalStateException(ex); }
    }
}
