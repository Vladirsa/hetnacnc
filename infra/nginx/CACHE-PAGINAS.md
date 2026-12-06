# Microcaché de páginas (nginx)

Guarda 60 s las páginas públicas de la tienda (inicio, catálogo, fichas y
páginas informativas) para visitantes sin sesión. Pasados los 60 s, la copia
se sirve al instante y nginx arma la nueva por detrás. Inicio, fichas y
categorías (zona `hetna_fichas`) nunca muestran una copia de más de ~30 min;
las demás, hasta 24 h. Si la tienda o el API fallan, sirve la última copia.

## Actualizar a la versión de dos zonas (dic 2026)

Si ya estaba instalada, en el VPS como root:

```bash
U=$(awk '/^user/{gsub(";","",$2);print $2}' /etc/nginx/nginx.conf); mkdir -p /var/cache/nginx/hetna-fichas && chown -R ${U:-www-data} /var/cache/nginx && cp /root/hetnacnc/infra/nginx/hetna-cache-paginas.conf /etc/nginx/conf.d/ && cp /root/hetnacnc/infra/nginx/hetna-cache-paginas-location.conf /etc/nginx/ && nginx -t && systemctl reload nginx
```

Y la regla de sudo del despliegue (para que también vacíe la zona nueva):

```bash
printf '%s\n' 'hetna ALL=(root) NOPASSWD: /usr/bin/find /var/cache/nginx/hetna-paginas -type f -delete' 'hetna ALL=(root) NOPASSWD: /usr/bin/find /var/cache/nginx/hetna-fichas -type f -delete' > /etc/sudoers.d/hetna-cache && chmod 440 /etc/sudoers.d/hetna-cache && visudo -c
```

Hazlo después de desplegar la tienda nueva (que ya no pone cookies en la carga
de la página); en el orden contrario no pasa nada malo, sólo se guardan menos copias.

- `hetna-cache-paginas.conf` → nivel http (`/etc/nginx/conf.d/`)
- `hetna-cache-paginas-location.conf` → dentro del `location` que hace `proxy_pass` a la tienda (3000)

## Qué se probó (nginx 1.24, tienda falsa)

- Siempre van a la tienda: sesión (`_medusa_jwt`), panel, POST,
  navegación interna de Next (cabecera `RSC`), `?ref=` y toda ruta fuera de la lista permitida.
- Un visitante nuevo recibe la copia; `gclid` / `fbclid` / `utm_*` no rompen la copia.
- Idioma (`hetna_lang` / `/us`) y robots (`isBot`) tienen su propia copia.
- Copia vencida con la tienda bien → se arma de nuevo. Con la tienda dando 500 → se sirve la copia.
- `scripts/desplegar.sh` vacía la microcaché al reiniciar la tienda y el calentamiento la vuelve a llenar.

## Instalar (en el VPS, como root)

0. **Antes, pásale a quien te ayuda el bloque real de la tienda**, para revisar
   `proxy_buffering off`, cachés existentes o varios locations hacia el 3000:

```bash
nginx -T 2>/dev/null | grep -n -B3 -A15 "proxy_pass http://\(127.0.0.1\|localhost\):3000"
```

1. Respaldo, carpeta de la caché (nginx no la crea) y copia de los archivos
   (copias, no enlaces al repo: así un `git pull` nunca deja a nginx sin un
   archivo que espera). El respaldo sólo se hace si no existe ya el de hoy:

```bash
[ -d /root/nginx-respaldo-$(date +%F) ] || cp -a /etc/nginx /root/nginx-respaldo-$(date +%F); U=$(awk '/^user/{gsub(";","",$2);print $2}' /etc/nginx/nginx.conf); mkdir -p /var/cache/nginx/hetna-paginas /var/cache/nginx/hetna-fichas && chown -R ${U:-www-data} /var/cache/nginx && cp /root/hetnacnc/infra/nginx/hetna-cache-paginas.conf /etc/nginx/conf.d/ && cp /root/hetnacnc/infra/nginx/hetna-cache-paginas-location.conf /etc/nginx/
```

2. Agregar el `include` dentro de `location / {` (debajo de su `proxy_pass` al
   3000, nunca en el del API). Se puede correr dos veces sin duplicar:

```bash
F=/etc/nginx/sites-enabled/hetnacnc.com; grep -q hetna-cache-paginas-location "$F" || sed -i --follow-symlinks '/^\s*location \/ {/,/^\s*}/ s|^\(\s*\)proxy_pass http://127.0.0.1:3000;|&\n\1include /etc/nginx/hetna-cache-paginas-location.conf;|' "$F"; grep -c hetna-cache-paginas-location "$F"
```

   Debe imprimir `1`.

3. Revisar y aplicar (si `nginx -t` falla, no recargues):

```bash
nginx -t && systemctl reload nginx
```

## Comprobar

```bash
for i in 1 2 3; do curl -s -o /dev/null -w '%{time_starttransfer}s\n' -H 'Cookie: _medusa_cache_id=x; hetna_lang=es' https://hetnacnc.com/mx; done
```

La 2.ª y la 3.ª deben ser mucho más rápidas, y debe haber archivos en:

```bash
find /var/cache/nginx/hetna-paginas /var/cache/nginx/hetna-fichas -type f | wc -l
```

## Mantenerla caliente (21 nov 2026)

Con poco tráfico, la copia de 60 s casi siempre está vencida cuando llega un
visitante nuevo, y ese visitante (sin cookies) tampoco crea copia porque la
tienda le responde con Set-Cookie. `scripts/mantener-cache.sh` pide cada 30 s
las páginas de entrada (inicio, cotizar, calculadoras, talleres, guías,
Latinoamérica) con la cabecera `X-Hetna-Refrescar: calentar`: nginx las arma de
nuevo y guarda la copia. Así nunca se sirve una copia vencida y el visitante
nuevo recibe la página en ~0.1 s. `/cotizar` sólo se guarda sin consulta.

```bash
( crontab -l 2>/dev/null | grep -v mantener-cache; echo '* * * * * bash /root/hetnacnc/scripts/mantener-cache.sh >/dev/null 2>&1' ) | crontab -
```

## Quitar

```bash
sed -i --follow-symlinks '/hetna-cache-paginas-location/d' /etc/nginx/sites-enabled/hetnacnc.com && rm -f /etc/nginx/conf.d/hetna-cache-paginas.conf && nginx -t && systemctl reload nginx
```
 Vaciar a mano: `find /var/cache/nginx/hetna-paginas /var/cache/nginx/hetna-fichas -type f -delete`.

## Si cambias estos archivos en el repo

Vuelve a copiarlos (paso 1, sin el respaldo) y `nginx -t && systemctl reload nginx`.
Una página nueva sólo entra a la caché si se agrega a `$hetna_ruta_publica`, después
de revisar que no lea cookies de sesión o carrito.

## Qué cambia para el negocio

- Un cambio de precio o producto tarda en verse para visitantes sin sesión
  hasta ~1 min en páginas con tráfico, y como máximo ~30 min en fichas poco
  visitadas (el primer visitante ve la copia anterior y el siguiente la nueva).
  El carrito y el pago siempre cobran el precio real.
- Con la tienda caída, los visitantes ven la última copia en vez de un error.
