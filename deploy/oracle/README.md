# Desplegar en Oracle Cloud (Always Free)

Guía para tener AprendeAProgramar en tu propio servidor gratuito de Oracle Cloud, con HTTPS y
actualización automática cada noche. Si solo quieres que la gente pueda usar la web sin servidor,
la versión de **GitHub Pages** ya lo hace (compila y ejecuta Java en el navegador); el servidor
añade el **paso a paso** y una ejecución más rápida.

## ¿Cuesta dinero?

No, si usas solo recursos **Always Free** y **no** pasas la cuenta a *Pay As You Go*:

- Al registrarte Oracle pide una **tarjeta** para verificar tu identidad. Puede hacer una
  retención temporal de verificación, pero una cuenta *Free Tier* no cobra.
- Los recursos marcados como **Always Free-eligible** no caducan. Ahora mismo (2026) el límite
  de las máquinas ARM es de unas **2 OCPU y 12 GB de RAM** en total, de sobra para esta app.
- **Aviso importante:** Oracle puede **detener** las instancias Always Free que considera
  inactivas (uso de CPU, red y memoria muy bajos durante 7 días). Si te pasa, vuelve a
  arrancarla desde la consola (*Instances → Start*); la app arranca sola. La versión de
  GitHub Pages sigue funcionando mientras tanto.
- Revisa de vez en cuando *Billing → Cost analysis*: debe seguir en 0 €.

Las condiciones las fija Oracle y cambian: consúltalas en
[Always Free Resources](https://docs.oracle.com/iaas/Content/FreeTier/resourceref.htm).

## 1. Crear la cuenta

1. Entra en <https://www.oracle.com/cloud/free/> y pulsa **Start for free**.
2. Elige la **región de inicio** con cuidado: no se puede cambiar y las máquinas Always Free
   solo se crean ahí. Elige una cercana (por ejemplo, *Spain Central (Madrid)* o
   *Germany Central (Frankfurt)*).
3. Completa la verificación con la tarjeta. **No** actualices a *Pay As You Go*.

## 2. Crear la máquina

En la consola: **Compute → Instances → Create instance**.

| Campo | Valor |
|---|---|
| Name | `aprendeaprogramar` |
| Image | **Canonical Ubuntu 24.04** |
| Shape | **Ampere → VM.Standard.A1.Flex**, 2 OCPU y 12 GB (aparece la etiqueta *Always Free-eligible*) |
| Networking | Deja la VCN que propone y marca **Assign a public IPv4 address** |
| SSH keys | **Generate a key pair for me** y descarga la clave privada (`.key`) |

Pulsa **Create**. Si sale *Out of capacity*, prueba otro *Availability domain* o inténtalo más
tarde. Como alternativa vale **VM.Standard.E2.1.Micro** (1 GB, también Always Free): el
script lo detecta y ajusta los límites para que quepa.

## 3. Abrir los puertos 80 y 443

En la página de la instancia: **Primary VNIC → Subnet → Security → Default Security List →
Add Ingress Rules**, y añade dos reglas:

| Source CIDR | IP Protocol | Destination port |
|---|---|---|
| `0.0.0.0/0` | TCP | `80` |
| `0.0.0.0/0` | TCP | `443` |

(El cortafuegos interno de Ubuntu lo abre el script.)

## 4. Instalar

Copia la **IP pública** de la instancia y conéctate por SSH (en Windows, desde PowerShell):

```powershell
ssh -i ruta\a\la-clave.key ubuntu@IP_PUBLICA
```

Ya dentro de la máquina:

```bash
curl -fsSL https://raw.githubusercontent.com/marcosramooss/AprendeAProgramar/main/deploy/oracle/instalar.sh -o instalar.sh
bash instalar.sh
```

El script instala Docker, abre el cortafuegos, construye la app y la publica con **HTTPS
automático** en una dirección gratuita del tipo `https://152-70-1-2.sslip.io` (la muestra al
terminar). La primera vez tarda unos minutos.

¿Tienes dominio propio? Crea un registro **A** que apunte a la IP y ejecuta
`bash instalar.sh tudominio.es`.

## Mantenimiento

| Qué | Cómo |
|---|---|
| Actualizar | Automático cada noche a las 4:00 si hay cambios en `main`. A mano: `sudo /opt/aprendeaprogramar/deploy/oracle/actualizar.sh` |
| Ver el estado | `cd /opt/aprendeaprogramar/deploy/oracle && sudo docker compose ps` |
| Ver los registros | `sudo docker compose logs -f app` |
| Reiniciar | `sudo docker compose restart` |
| Más alumnos a la vez | Edita `.env` (`APP_EXEC_CONCURRENCY`, `APP_EXEC_MEMORY_MB`) y `sudo docker compose up -d` |

## Seguridad

- La app se ejecuta en un contenedor sin privilegios de root y cada programa de alumno en una
  JVM aparte con límites de tiempo, memoria y salida, y con el gestor de seguridad de Java
  (sin red, sin procesos y solo su carpeta de trabajo).
- Solo quedan abiertos SSH (22), HTTP (80, que redirige a HTTPS) y HTTPS (443).
- Mantén Ubuntu al día: `sudo apt update && sudo apt upgrade` de vez en cuando.
