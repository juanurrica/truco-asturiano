# 🃏 Truco Asturiano

App de truco para el grupo de amigos del Centro Asturiano (Vicente López). Es una PWA: se instala en Android o iPhone desde el navegador, sin pasar por las tiendas.

Código abierto bajo licencia MIT.

## Qué hace

- **Usuarios** con usuario y contraseña, perfil con foto y apodo. Un admin puede agregar jugadores que todavía no tienen cuenta: cuando se registran con ese usuario, heredan su historial.
- **Mesa redonda**: se sienta a los jugadores en orden, alternando equipos, y se elige quién reparte. El reparto pasa solo a la derecha, y siempre se ve quién reparte y quién es mano.
- **Anotador** con palitos (cuadraditos de 5), malas y buenas, a 15 o a 30.
  - Envido, Real Envido y Falta Envido, Truco, Retruco y Vale Cuatro. Se juega sin flor.
  - Falta Envido: en malas vale 15; en buenas, lo que le falta al que va ganando; en un cruce de pica-pica, 6.
  - Si no se quiere, solo se suman los puntos. Si se quiere, se marca quién ganó (y los tantos del envido).
  - +1 / −1 para corregir palitos (quedan registrados como ajuste) y botón Deshacer.
  - Funciona sin conexión: guarda en el celular y sube cuando vuelve internet.
  - Cualquiera puede ser el anotador, juegue o no, y se puede pasar el anotador a otra persona. El resto sigue la partida en vivo.
- **Pica-pica (3 vs 3)**: arranca cuando un equipo llega a 5 y se alterna una mano de todos contra todos con una ronda de pica-pica. Termina al completar una ronda con 25 o más. Los cruces se calculan solos: cada uno juega contra el rival que tiene enfrente.
- **Momentos épicos**: "le salió el ancho de espada", "le ganaron al ancho" (se anota quién tenía el ancho y quién le ganó la mano) y el festejo con sonido de la Falta Envido.
- **MVP asturiano** de cada mano y de cada partida: puntos que aportó cada uno, más los momentos épicos.
- **Video de festejo**: cada uno graba con el celu un video de 5 segundos festejando. Se muestra cuando sale MVP asturiano y cuando se corona Rey Pelayo.
- **Tablas** anual e histórica, ranking tipo ELO, parejas, tríos, pica-pica, MVPs, momentos.
- **Perfil**: con quién jugó, a quiénes les jugó, mejor y peor compañero, su cliente y su verdugo, su hijo y su padre en el pica-pica, rachas 🔥/💀 y logros.
- **Jornadas**: 👑 Rey Pelayo y 🌭 "Se comió toda la morcilla asturiana", con imagen para compartir.
- **Torneos**: eliminación directa, grupos + eliminación o todos contra todos. Incluye sorteo de equipos, cuadro, campeón y salón de la fama.
- **Extras**: feed con reacciones y comentarios, fotos, "¿Quién paga?", títulos (jugador del mes, pareja maldita…), "El año en el truco", compartir por WhatsApp como imagen y modo claro/oscuro.

## Probarla sin instalar nada (modo demo)

```bash
npm install
npm run dev
```

Abrí la dirección que muestra la consola y tocá **"Probar en modo demo"**. Carga 10 jugadores y partidas de ejemplo, y todo se guarda solo en ese navegador.

## Ponerla en línea para el grupo (gratis)

Se necesitan dos servicios con plan gratuito: **Supabase** (la base de datos) y **Vercel** (donde se publica la app).

### 1. Base de datos en Supabase

1. Creá una cuenta en [supabase.com](https://supabase.com) y un proyecto nuevo.
2. Entrá a **SQL Editor**, pegá todo el archivo `supabase/schema.sql` y tocá **Run**.
3. Entrá a **Authentication → Providers → Email** y **desactivá "Confirm email"**. La app usa usuario y contraseña, no emails reales.
4. En **Project Settings → API**, copiá la **Project URL** y la **anon public key**.

> El **primer usuario que se registre queda como admin**. Conviene que te registres vos primero.

### 2. Subir el código a GitHub

```bash
git init
git add .
git commit -m "Truco Asturiano"
```

Creá un repositorio en GitHub y seguí las instrucciones para subirlo (`git remote add origin …` y `git push`).

### 3. Publicar en Vercel

1. Entrá a [vercel.com](https://vercel.com) con tu cuenta de GitHub y tocá **Add New → Project**. Elegí el repositorio.
2. En **Environment Variables** agregá:
   - `VITE_SUPABASE_URL`: la Project URL
   - `VITE_SUPABASE_ANON_KEY`: la anon key
3. Tocá **Deploy**. En un minuto vas a tener un link del tipo `truco-asturiano.vercel.app`.

Mandá ese link al grupo. Cada uno lo abre en el celular y lo instala:

- **iPhone (Safari)**: Compartir → "Agregar a inicio".
- **Android (Chrome)**: menú ⋮ → "Instalar app".

### 4. El escudo del club

Poné el escudo como `public/escudo.png` (cuadrado, fondo transparente). La app lo muestra en el login, el inicio y las imágenes para compartir. Si no está, usa la Cruz de la Victoria.

## Desarrollo local con la base real

```bash
cp .env.example .env   # completá las dos variables
npm install
npm run dev
npm test               # pruebas del motor del juego
```

## Cómo está armada

```
src/
  lib/engine.js     ← motor del anotador: cantos, pica-pica, reparto, MVP
  lib/stats.js      ← tablas, ELO, compañeros, rivales, logros, Rey Pelayo, Morcilla
  lib/torneos.js    ← sorteo, fixture, cuadro de eliminación, grupos
  lib/sync.js       ← cola sin conexión
  lib/demo.js       ← "Supabase de mentira" para el modo demo
  components/       ← Anotador, Mesa, CantoModal, Resumen, Feed, ui
  pages/            ← una pantalla por archivo
supabase/schema.sql ← tablas, seguridad (RLS) y almacenamiento de fotos
tests/              ← pruebas del motor
```

- Cada toque del anotador es un **evento**. El marcador se recalcula siempre a partir de la lista de eventos, por eso funcionan Deshacer, las correcciones y el modo sin conexión.
- Al cerrar una partida se guarda un **resumen** con los puntos por jugador, los cruces del pica-pica, el MVP, etc. Las tablas se calculan en el navegador a partir de esos resúmenes.

### Reglas que se pueden ajustar

En `src/lib/engine.js`:

- `PICA_INICIO` (5) y `PICA_FIN` (25).
- `FALTA_EN_MALAS` (15) y `FALTA_EN_PICA` (6); en buenas, la falta vale lo que le falta al que va ganando.
- `PESOS_IMPACTO`: cómo se calcula el MVP.

En `src/lib/util.js`, `fechaJornada`: lo jugado hasta las 6 de la mañana cuenta para la noche anterior.

## Seguridad y privacidad

- Las claves van en variables de entorno y nunca se suben al repositorio (`.env` está en `.gitignore`). La anon key de Supabase es pública por diseño. La seguridad la dan las políticas RLS de `schema.sql`.
- Solo los usuarios registrados ven los datos. Solo el anotador de una partida (o un admin) puede anotar en ella.

## Licencia

MIT. Usala, copiala y mejorala.
