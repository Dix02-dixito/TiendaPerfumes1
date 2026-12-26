# Decanly · API para Angular

La rama `backend/api-angular` contiene el servicio Spring Boot, sus pruebas y la configuración de despliegue. Angular puede vivir en otro repositorio. El directorio de trabajo del servidor es `Decanly/`. Las imágenes del catálogo se obtienen por ID desde la API.

## Arranque

1. Instala un JDK 17 o 21 y prepara una copia de la base MySQL del proyecto. El servidor comprueba el esquema existente con `ddl-auto=validate`. Los datos y el SQL privado quedan fuera de Git.
2. Define `DB_URL`, `DB_USER` y `DB_PASSWORD` en el entorno del proceso. Por ejemplo, `DB_URL=jdbc:mysql://127.0.0.1:3306/decanly`. El envoltorio de Maven no lee un archivo `.env` de forma automática.
3. Desde la raíz del repositorio, ejecuta lo siguiente en Linux o macOS. En Windows usa `mvnw.cmd` en lugar de `sh mvnw`.

```sh
cd Decanly
sh mvnw test
sh mvnw spring-boot:run
```

Las pruebas usan datos sintéticos y H2. Para comprobar el servicio en local, abre [la configuración pública](http://localhost:8091/api/configuracion) o ejecuta `curl -i http://localhost:8091/api/productos`. El servidor escucha en `PORT` o en el puerto 8091. La ruta `/` queda para el cliente Angular.

Para Docker Compose copia [la plantilla de entorno](Decanly/.env.example) a `Decanly/.env` y completa las credenciales. Usa `COOKIE_SECURE=false` únicamente para pruebas locales por HTTP. Desde `Decanly/` ejecuta `docker compose up --build`. La imagen usa el perfil `prod` y expone el puerto interno 8080. En Railway configura el directorio raíz `/Decanly`, el Dockerfile y las variables del entorno. El paquete ejecutable se genera con `sh mvnw package`.

## Pruebas con Swagger UI

Con la API iniciada, abre `http://localhost:8091/swagger-ui/index.html` y ajusta el puerto si usas `PORT`. Elige `GET /api/productos`, pulsa **Try it out** y luego **Execute**. El contrato OpenAPI está en `/v3/api-docs`. El perfil `prod` desactiva ambos recursos.

Swagger obtiene el token CSRF antes de cada escritura en esta API. Para probar rutas administrativas, ejecuta `POST /api/sesion` con las credenciales de un administrador de pruebas. El navegador conserva la sesión. Usa `DELETE /api/sesion` para salir. Las operaciones modifican la base conectada, así que usa datos de prueba.

## Conexión del cliente

- En desarrollo, el origen autorizado por defecto es `http://localhost:4200`. Usa la base `http://localhost:8091/api` y `withCredentials: true` en todas las llamadas a este servidor, incluso las de invitado. Usa el mismo nombre de host en ambos servicios.
- En producción, lo más sencillo es publicar Angular y redirigir `/api/**` al servidor bajo el mismo dominio. El proxy debe preservar las cookies y las cabeceras de protocolo y host. Esta opción también funciona con el proxy de desarrollo de Angular.
- Con dos subdominios HTTPS del mismo sitio, define `ANGULAR_ORIGINS=https://tienda.ejemplo.com` en el servidor. Se admiten varios orígenes exactos separados por comas. En `prod` la lista está vacía por defecto. No uses comodines. La cookie `JSESSIONID` es `HttpOnly`, `Secure` y `SameSite=Lax` en producción. Para dominios de sitios distintos usa un proxy del mismo origen, ya que CORS por sí solo no permite cookies de terceros.
- La sesión contiene el carrito, el pack en preparación y la autenticación. En producción vence tras 30 minutos de inactividad. Al usar réplicas, configura afinidad de sesión o un almacenamiento compartido.

### Primera llamada y escrituras

1. Solicita `GET /api/csrf` con credenciales. Conserva en memoria los campos `headerName` y `token`.
2. Para cada `POST`, `PUT`, `PATCH` o `DELETE`, incluido el inicio de sesión, añade la cabecera cuyo nombre es `headerName` y cuyo valor es `token`. En Angular puedes usar `headers: { [csrf.headerName]: csrf.token }`. Envía esa cabecera solo a la API de confianza. El mecanismo XSRF predeterminado de Angular busca otra cookie.
3. Solicita un token nuevo después de entrar, salir o expirar la sesión. Para consultar la sesión usa `GET /api/sesion`. Un invitado obtiene `{"user":null}`.
4. Envía JSON salvo donde se indique `FormData`. Para `FormData` deja que el navegador genere `Content-Type` con su delimitador. Los textos se presentan con interpolación de Angular y los importes están en soles peruanos.

El [archivo de peticiones HTTP](Decanly/api.http) permite probar la navegación y el carrito desde un cliente compatible con REST Client y cookies habilitadas. Elige un producto en stock y ejecuta las solicitudes en orden.

## Tienda pública

Todas las rutas de las tablas parten de `/api`.

| Método | Ruta | Uso |
| --- | --- | --- |
| GET | `/configuracion` | Moneda, tamaños, meta de envío gratis y descuento de pack |
| GET | `/inicio` | Banner publicado, destacados, novedades, packs y descuento máximo. Si `banner` está vacío, usa la portada propia de la nueva marca |
| GET | `/marcas` | Identificadores y nombres de marcas |
| GET | `/productos` | Catálogo de perfumes activos. Filtros `q`, `marca`, `ocasion`, `estilo`, `seccion`, `orden` y `pagina` |
| GET | `/productos/{id}` | `producto`, `fotos` y `sugerencias`. Al cambiar de tamaño consulta `fotos.tamanos["5"].id` para 5 ml |
| GET | `/packs` | Promociones paginadas, detalles, variantes y precio `desde` con stock |
| GET | `/packs/{id}?ml=5` | Variante elegida, fotos de los componentes y sugerencias. Omitir `ml` usa la configuración predeterminada |
| GET | `/imagenes/{id}` | Binario con tipo MIME, caché y ETag. Se conserva el alias `/imagenes/{id}` fuera de la API |
| GET | `/csrf` | Token ligado a la sesión |
| GET, POST, DELETE | `/sesion` | Consultar, autenticar al administrador con `{"email":"…","password":"…"}` o cerrar la sesión completa |

Las listas públicas de productos y packs devuelven `{items, pagina, paginas, total}`. La primera página es 1 y contiene hasta 12 resultados. En el catálogo, `marca` usa el nombre, `seccion` acepta `Todo`, `Hombre` o `Mujer`, `ocasion` acepta `Día` o `Noche`, `estilo` admite `Verano`, `Invierno`, `Dulce`, `Amaderado`, `Floral` o `Limpio`. Los órdenes disponibles son `featured`, `name`, `price-up` y `price-down`.

### Carrito y packs a medida

| Método | Ruta | Cuerpo o resultado |
| --- | --- | --- |
| GET | `/carrito` | `{carrito, sugerencias}` |
| POST | `/carrito/productos` | `{"productoId":1,"ml":5,"cantidad":1}` |
| POST | `/carrito/promociones` | `{"packId":1,"ml":3,"cantidad":1}`. El tamaño es opcional |
| PATCH | `/carrito/lineas/{lineaId}` | `{"accion":"aumentar"}`, `disminuir` o `quitar` |
| DELETE | `/carrito` | Vaciar el carrito de la sesión |
| GET | `/pack-personalizado` | Selección, ahorro, total, faltantes y `listo` |
| POST | `/pack-personalizado` | `{"productoId":1,"ml":5}`. Repetir el perfume actualiza su tamaño |
| DELETE | `/pack-personalizado/{productoId}` | Retirar de la selección |
| POST | `/pack-personalizado/carrito` | Añadir al menos tres perfumes distintos y limpiar la selección al confirmar |
| GET | `/carrito/entrega` | Puntos activos, fotos por tamaño y resumen |
| POST | `/carrito/entrega` | Validar y devolver `{"url":"https://wa.me/…"}` |

Las escrituras sobre el carrito devuelven el resumen directamente con `items`, `cantidad`, `subtotal`, `ahorro`, `total`, `gratis`, `falta` y `porcentaje`. El servidor calcula los importes. Usa `lineaId` para editar y `grupoPack` para agrupar. Para mostrar sugerencias nuevas, vuelve a consultar el carrito.

### Entrega

Envía el último `total` recibido como `totalVisto`. Ejemplo para Lima con un importe ilustrativo.

```json
{
  "totalVisto": 45.00,
  "datos": {
    "modalidad": "LIMA",
    "nombreCliente": "Cliente de ejemplo",
    "telefono": "999888777",
    "direccion": "Av. Ejemplo 123",
    "aceptaTerminos": true
  }
}
```

Para `SHALOM` envía `nombreCliente`, `dni` de ocho dígitos y `agencia`. Para `CONTRA_ENTREGA` envía `puntoId` de la lista de puntos activos. En todos los casos se requieren la modalidad y la aceptación de términos. Al confirmar, el cliente decide cuándo abrir el enlace. Esta consulta conserva el carrito y el stock. La venta se registra desde administración al completarse el pago.

## Administración

Todas las rutas de esta tabla parten de `/api/admin` y requieren una sesión con el rol `ADMIN`. Al modificar recursos versionados usa la `version` de su última lectura. Los guardados sin cuerpo responden con `204`. Vuelve a consultar la lista después de guardar.

| Método | Ruta | Uso |
| --- | --- | --- |
| GET | `/productos?q=` y `/productos/{id}` | Listar también retirados, consultar datos y asignaciones de fotos |
| POST | `/productos` o `/productos/{id}` | Crear o editar mediante `FormData` |
| GET | `/packs` y `/packs/{id}` | Listar y consultar promociones |
| POST | `/packs` o `/packs/{id}` | Crear o editar mediante `FormData` |
| PATCH | `/productos/{id}` o `/packs/{id}` | Retirar o restaurar con `{"version":0,"activo":false}` |
| GET, POST | `/marcas` | Listar o crear con `{"nombre":"Marca"}` |
| POST, DELETE | `/marcas/{id}` | Renombrar con `nombre` o eliminar si está libre |
| GET, POST | `/puntos-entrega` | Listar o crear con `nombre`, `referencia`, `orden` desde 1 y `activo` |
| POST, DELETE | `/puntos-entrega/{id}` | Editar con `version` en el cuerpo o eliminar con `?version=0` |
| GET, POST | `/banner`, `/novedades`, `/coleccion` | Leer la configuración y opciones de producto. Guardar con `FormData` |
| GET | `/escaparate` | Versión, productos y posiciones de destacados |
| PATCH | `/escaparate` | Mover con `{"productoId":1,"posicion":2,"version":0}` |
| PUT | `/escaparate` | Enviar `productoIds` y `posiciones` de todos los activos en el mismo orden, junto con `version` |
| PUT | `/escaparate/destacados` | `{"productoIds":[1,2,null,null],"version":0}`. Siempre cuatro posiciones |
| GET | `/pedidos?id=&q=` y `/pedidos/{id}` | Buscar por ID o nombre y consultar la venta |
| GET, POST | `/pedidos/nuevo` y `/pedidos` | Obtener el token de alta y las opciones con GET. Registrar con POST |
| GET | `/dashboard` | Ventas, descuentos, unidades, perfumes y presentaciones, con paginación |

### Campos de FormData

- **Perfume**. Envía `nombre`, `marca.id`, `publico` (Hombre, Mujer o Unisex), `ocasion`, `notas`, `descuento` de 0 a 70 y `foto` al crear. Usa `presentaciones[i].precio` y `presentaciones[i].stock` para los índices 0, 1 y 2, correspondientes a 3, 5 y 10 ml. Incluye `version` al editar.
- **Fotos**. Para editar asignaciones, parte del objeto `fotos` devuelto al consultar el producto y envía `editada=true`. Conserva los seis campos `galeria[i].orden` del 1 al 6, sus `id` existentes y, cuando corresponda, `archivo` y `quitar`. Usa `fotoInicial`, `archivoInicial`, `tamanos[i].origen` y `tamanos[i].archivo`. Los orígenes incluyen `automatica`, `portada`, `galeria-0` a `galeria-5` e `imagen-ID` según los datos devueltos.
- **Pack**. Envía `nombre`, `descripcion`, `etiqueta`, `descuento`, `mlPredeterminado`, `tamanos`, `foto` o `quitarFoto` y `version` al editar. Repite los campos `productoIds`, `ml` y `cantidades` en el mismo orden para tres perfumes distintos.
- **Banner**. Envía `cantidad` de 1 a 3, `version` y los tres `paneles[i]` con `id`, `orden`, `productoId`, `descripcion`, `etiqueta`, `titulo`, `textoEnlace`, `imagen`, `imagenMovil` y `quitarMovil`. Cada posición visible requiere perfume activo, descripción e imagen principal.
- **Novedades**. Usa `primero`, `segundo`, `tercero`, `cuarto` con los ID elegidos, `favorito` de 0 a 4, `portada`, `quitar`, `textoPortada` y `version`.
- **Colección**. Usa `version`, `etiqueta`, `titulo`, `tituloMovil`, `descripcion`, `textoEnlace`, `alternativa`, `productoId`, `imagen`, `imagenMovil` y `quitarMovil`.

El límite es de 2 MB por archivo y 16 MB por solicitud. Para el banner usa PNG o JPEG. Para el catálogo se admite también WebP.

### Registro de una venta

Consulta `GET /api/admin/pedidos/nuevo` con la sesión actual. Usa el `token` recibido y la fecha de la venta en formato ISO. Envía de 1 a 50 líneas a `POST /api/admin/pedidos`. El punto de entrega es opcional.

```json
{
  "token": "TOKEN_DEVUELTO_POR_NUEVO",
  "nombreCliente": "Cliente de ejemplo",
  "telefono": "999888777",
  "fechaPedido": "2025-01-15",
  "descuento": 5,
  "lineas": [{"productoId": 1, "ml": 5, "cantidad": 2, "precioUnitario": 45}]
}
```

Este POST guarda una venta pagada y descuenta existencias en una transacción. Devuelve `{"id":42}`. Si hubo un fallo de conexión, reenvía la misma operación con su mismo token de alta para evitar duplicados. El token de alta y el CSRF tienen funciones independientes.

El dashboard acepta `periodo` (semana, mes, total, fechas), `desde` y `hasta` en formato ISO para fechas, `inactividad` (periodo, 30, 60, 90, nunca), `orden` (mas, menos), `paginaVentas` y `paginaSinVentas` desde 1.

### Errores

La API comunica los errores de validación con un campo `message`. Maneja `400` para datos inválidos, `401` para sesión requerida, `403` para permisos o CSRF, `404` para recursos ausentes, `409` para conflictos de actualización, `413` para tamaño excedido y `429` para bloqueo temporal de acceso. En este último caso respeta `Retry-After`. Tras cinco intentos fallidos, el bloqueo predeterminado es de 15 minutos.
