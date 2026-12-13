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

## 3. Demo: el ciclo del dinero (3 min)

En https://aire-rwa.vercel.app/demo, con dos cuentas de Lace en preprod: la
del inversor y la del inquilino del Piloto 1. Después de cambiar de cuenta en
Lace, recargar la página.

1. **El inversor ve en qué invierte.** Abrir el Piloto 1: cuota de 1 tUSDM,
   0,75 de alquiler al fondo y 0,25 de ahorro del inquilino en su escrow.
   Todo se lee del contrato; la dirección abre Cardanoscan.
2. **Invierte.** Invertir 10 tUSDM al valor de la cuotaparte (hoy 1,0775):
   recibe unas 9,28 cuotapartes. El precio lo calcula el contrato con el estado
   del fondo. Portfolio muestra la posición.
3. **La regla de negocio.** Con la cuenta del inquilino, Invertir queda
   bloqueado: no puede invertir en el fondo que financia su propia casa.
4. **El inquilino paga.** En "¿Sos inquilino? Entrá a tu contrato", pagar la
   cuota. El contrato reparte solo: 0,75 al fondo, 0,25 a su ahorro. Puede
   salir cuando quiera con su ahorro, aun con el protocolo en pausa.
5. **El inversor gana.** Con la cuenta del inversor, Portfolio: la cuotaparte
   subió a unos 1,10 porque el alquiler entró al fondo. Retirar: unos 10,24
   tUSDM sobre 10 invertidos, salidos solo del alquiler.
6. **Todo verificable.** Actividad lista la inversión y el alquiler cobrado
   con su transacción. Recorridos muestra los otros finales en preprod: el
   inquilino que llega a la meta y se queda con la casa, y el impago. La compra
   de cada casa sale del fondo con 2 de 3 firmas de managers (Deploy).

Si Lace falla en vivo: Recorridos tiene el mismo ciclo con transacciones
reales. Las cifras de los pasos 2 y 5 cambian si otro inversor entra antes.

## 3b. Cómo gana plata Aire (30 s)

Supuestos (a validar), con los números del Piloto 1: casa de USD 60.000,
cuota de USD 800 (600 de alquiler + 200 de ahorro) y meta de anticipo del 15%
(USD 9.000, unas 45 cuotas, ≈ 3,75 años).

| Fee | Quién lo paga | Por casa | ¿Recurrente? |
|---|---|---|---|
| Originación: 3% del precio | El vendedor, que hoy no vende y con Aire consigue un comprador que ya paga (similar a una comisión inmobiliaria) | USD 1.800 al firmar | No |
| Administración: 1% anual sobre el capital invertido | El fondo (estándar en fondos inmobiliarios) | USD 600 por año | Sí |
| Cobranza: 2% de cada cuota | Sale de la cuota | USD 192 por año | Sí |

Por casa:

- **ARR: USD 792 por casa** (600 + 192).
- En todo el contrato: 1.800 + 792 × 3,75 ≈ **USD 4.770**.
- El inversor cobra el alquiler menos los fees recurrentes:
  (7.200 − 600 − 192) / 60.000 ≈ **10,7% anual en USD**.
- El costo on-chain es marginal: cada cuota es una transacción de Cardano de
  unos USD 0,10.

| Casas activas | ARR de Aire | + originación por casa nueva |
|---|---|---|
| 10 | ≈ USD 7.900 | USD 1.800 |
| 100 | ≈ USD 79.000 | USD 1.800 |
| 1.000 | ≈ USD 792.000 | USD 1.800 |

Con un costo fijo estimado de USD 2.000 por mes (operación y legal), el ARR
solo cubre costos con unas **30 casas activas**, sin contar la originación.
Aire no pone capital propio: el ingreso escala con las casas, no con el
balance.

Medido contra el capital administrado, Aire cobra **≈ 1,3% anual** (792 /
60.000) más **3% de originación**, en el rango de lo que cobran los fondos
inmobiliarios. Subirlo le quita atractivo al inversor, así que la palanca no
es el fee sino el volumen:

| Casas | Capital de inversores | ARR de Aire |
|---|---|---|
| 30 (equilibrio) | USD 1,8 M | ≈ USD 24.000 |
| 100 | USD 6 M | ≈ USD 79.000 |
| 1.000 | USD 60 M | ≈ USD 792.000 + originación |

Frase para el pitch: "Cobramos 1,3% anual sobre lo administrado más 3% de
originación, en línea con el mercado. El inversor se queda con ~10,7% en USD.
El negocio escala con el capital que atraemos, y la tokenización en Cardano es
lo que nos deja juntarlo de miles de microinversores."

Hoy los fees no están en los contratos. Es el siguiente paso, y tiene dónde
engancharse: el fondo ya registra on-chain el capital invertido (base del fee
de administración) y el lease ya separa cada cuota en alquiler y ahorro (el
fee de cobranza es una parte más).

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

Siguiente en los contratos:

- **Fees on-chain:** originación, administración sobre el capital invertido y
  cobranza por cuota (sección 3b).
- **Recargo por mora:** hoy el inquilino que se atrasa se puede poner al día
  sin recargo hasta que Aire declare la mora. Con una cota de validez superior
  en el pago, el contrato distingue un pago a tiempo de uno tardío y exige el
  recargo, que va al fondo. El inquilino no puede simular que pagó antes.
- **Escala:** órdenes + batcher para cientos de inversores.
- **KYC con credencial on-chain:** la verificación de identidad se hace fuera
  de la cadena con un proveedor. Al aprobarla, Aire emite a la wallet un token
  de credencial, sin datos personales. El fondo exige ese token para
  depositar y el contrato del inquilino para abrirse: un pool con permisos,
  como los RWA regulados. La regla "el inquilino no invierte en su casa", hoy
  en la interfaz, pasa a validarse en el contrato.

El estado económico (fondo, cuotapartes, cuotas, ahorro) vive en Cardano y no
necesita base de datos. La base entra para identidad y documentos, que por
diseño no van a la cadena.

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
- **¿Cómo gana Aire?** Originación del 3% al vendedor, administración del 1%
  anual sobre el capital invertido y 2% de cobranza por cuota: USD 792 de ARR
  por casa más USD 1.800 al firmar (ver 3b).
- **¿Y si Aire se escapa con la plata del fondo?** No puede: la plata sale
  solo con 2 de 3 firmas de managers, solo al vendedor declarado y queda
  registrada en el fondo. Lo hace cumplir el contrato, no la confianza.
- **¿Escala a cientos de inversores?** Hoy todas las operaciones pasan por un
  único UTxO del fondo, así que entra una por bloque. Lo siguiente es un
  patrón de órdenes con un batcher, como los DEX de Cardano: cada inversor
  deja su orden y un batcher aplica decenas por transacción.
