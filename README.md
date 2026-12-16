# Caja escribanía · DIVERSO Desarrollos

App para llevar la plata física que hay en la escribanía, por obra.

- Un chat grupal por obra (Arribeños, Mendoza, La Pampa, Teodoro, 11 de Septiembre).
- Cualquier mensaje ("entraron US$ 2.000") se puede **marcar como movimiento**: la app sugiere ingreso/egreso, monto y moneda leyendo el texto, y al confirmar actualiza la caja.
- Arriba de todo se ve siempre el **total de caja** (USD grande, ARS si hay) por obra y el total general, para compararlo con Lebané.
- Cada movimiento tiene el tilde **"Ya cargado en Lebané"** y un filtro para ver lo que falta pasar.
- Los movimientos no se borran ni se editan: se **anulan** (queda registro de quién y cuándo).
- El movimiento se manda **al chat** con el botón **$** y queda "por aplicar" hasta que alguien toca **Aplicar a la caja**.
- Dentro de cada obra hay un chat **General** y se pueden crear **chats privados** entre algunos integrantes.
- Chat **Entre obras** para préstamos y devoluciones entre proyectos: mueve la plata de una caja a otra y lleva la cuenta de cuánto le debe cada obra a otra (con botón Devolver).
- Se puede **cargar a mano el total real** de cada caja (saldo inicial o ajuste después de contarla).
- Cualquiera puede **crear su cuenta** desde el link; queda esperando hasta que la admin la **aprueba** en *Equipo* y elige a qué obras entra. Cada persona ve solo sus obras.
- Se instala en el celular desde el navegador ("Agregar a pantalla de inicio").

## Probarla sin cuentas (modo prueba)

```bash
npm install
npm run dev
```
Sin configurar Supabase arranca en **modo prueba**: elegís entrar como Ali, Nico o Pili y los datos quedan solo en ese navegador.

## Ponerla online (una sola vez)

### 1. Supabase (base de datos y usuarios, gratis)
1. Crear cuenta en https://supabase.com y un proyecto nuevo (región: São Paulo).
2. Ir a **SQL Editor**, pegar todo el contenido de `supabase/schema.sql` y apretar **Run**. Eso crea las tablas, la seguridad y las 5 obras.
3. (Recomendado) Ir a **Authentication > Sign In / Providers > Email** y desactivar **Confirm email**, así la gente puede entrar apenas crea la cuenta (igual nadie ve nada hasta que la admin lo aprueba).
4. Ir a **Project Settings > API** y copiar **Project URL** y la clave **anon public**.
5. Una vez publicada la app (paso 2), **Ali crea su cuenta primero**: la primera cuenta queda como administradora con acceso a todas las obras. Después invita al resto desde *Equipo*, y ahí mismo le tilda a Pili "Puede aprobar gente nueva" para que también vea ese botón.

### 2. Vercel (publicar la app, gratis)
1. Entrar a https://vercel.com con la cuenta de GitHub e importar el repo `app-diverso`.
2. En **Environment Variables** agregar `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` con lo copiado.
3. Deploy. Te da un link tipo `app-diverso.vercel.app`: abrirlo en el celu y "Agregar a pantalla de inicio".

## Estructura
- `src/lib/store.js`: datos (modo prueba o Supabase en tiempo real)
- `src/lib/parse.js`: lee el mensaje y sugiere el movimiento
- `src/components/`: pantallas (Inicio, Chat, Caja, hoja de movimiento)
- `supabase/schema.sql`: base de datos
