# Pitch de Aire — Cardano DevX Hackathon

Duración objetivo: 3 minutos. Cada bloque indica qué mostrar.

## 1. Problema (30 s)

"La mayoría de las ventas no se concretan porque falta poca plata." Lo dijo un
propietario que vende su departamento en GBA Oeste.

Relevamos 30 avisos de dueño directo en AMBA: 13 ofrecen financiar ellos
mismos. Entrevistamos a tres. Los tres reciben consultas y ninguno cerró la
venta. Se repiten tres patrones:

- Al comprador le falta poco: un 10–20% del precio más los gastos de escritura.
- No hay un formato confiable para cobrar en cuotas.
- El comprador desconfía de un dueño directo: "la gente piensa que va a ser
  estafada".

Mostrar: `/validacion`.

## 2. Solución (40 s)

Aire es el tercero neutral entre el dueño y el comprador. Es un alquiler con
opción a compra donde cada cuota se divide en Cardano:

- La renta va al propietario.
- El ahorro queda en un escrow que ninguna de las dos partes puede tocar.

Si el comprador llega a la meta, el ahorro se libera como anticipo. Si se va
antes, recupera todo. Ni siquiera la pausa del protocolo puede bloquear esa
salida.

Mostrar: la landing, sección "Lo que garantiza el contrato".

## 3. Demo (60 s)

1. Pagar una cuota desde la wallet del residente, en tUSDM sobre preprod.
2. Ver el split: la renta va a la tesorería y la participación al escrow.
3. Ver la línea de tiempo on-chain y el panel del inversor.

Mostrar: `/demo`.

## 4. Hoja de ruta (30 s)

1. **Cerrar operaciones.** Aire actúa como tercero de confianza: evalúa al
   comprador, pone el escrow, cobra las cuotas y trabaja con escribano.
2. **Acumular el historial.** Cada cuota cobrada queda registrada en Cardano.
   Así se construye el historial de crédito de la gente que el banco no ve.
3. **Tokenizar el crédito.** Con una cartera y su historial, los créditos
   pueden venderse a microinversores.

Los propietarios que financian ya generan un crédito: el saldo en cuotas en
dólares, con hipoteca en primer grado. En el paso 3 ese crédito se registra en
Cardano para que inversores lo compren:

- El propietario recibe liquidez hoy, en lugar de esperar 5 a 9 años de cuotas.
- El comprador accede a la financiación.
- El inversor cobra las cuotas, con la hipoteca como garantía. La referencia
  es de alrededor del 12% anual en USD, según una financiación ofrecida en el
  mercado.

Aire no presta plata propia: origina el crédito, verifica a las partes y
gestiona la cobranza. No es una financiera. Es la infraestructura que hace
transferible un crédito que hoy existe solo entre dos personas.

## 5. Lo que todavía no sabemos (20 s)

- No entrevistamos compradores: el lado demanda está sin validar.
- El crédito tokenizado está en diseño, no construido. Ofrecerlo al público
  requiere una estructura regulada por la CNV.
- El riesgo principal del crédito es la mora: ejecutar una hipoteca en
  Argentina es lento.

## Preguntas probables

- **¿Es una financiera?** No. Aire no toma depósitos ni presta capital propio.
  Si juntara plata de inversores para prestarla, eso es intermediación
  financiera. Por eso el crédito se estructura vía fideicomiso o un instrumento
  regulado por la CNV, no como préstamo de Aire.
- **¿Por qué Cardano?** El escrow hace cumplir las reglas sin depender de
  confiar en Aire. Las cuotas se pagan en una stablecoin, así el ahorro no se
  licúa.
- **¿Cómo gana Aire?** Un fee por cuota y un fee de cierre. En el modelo de
  crédito, un fee de originación y otro de administración de la cobranza.
