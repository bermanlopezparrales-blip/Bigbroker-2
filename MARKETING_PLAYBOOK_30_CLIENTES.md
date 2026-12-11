# Plan Maestro de Mercadeo & Embudo de Ventas — BigBroker 2
**Meta:** 30+ clientes pagando en el Mes 1 (y escalar a 60–100 clientes en el Mes 3) con **inversión mínima ($0 a $150/mes en pauta)**.

---

## 1. Cliente Ideal (ICP) — A quién apuntar primero
No le vendas a "todo el mundo". Concéntrate en quienes sienten el dolor hoy y tienen liquidez para pagar $29–$99/mes sin pedir permiso corporativo:
1. **Corredores Independientes Activos (Plan Senior $29/mes o $279/año):**
   - Tienen entre 10 y 60 propiedades activas en Costa Rica (GAM: Escazú, Santa Ana, Curridabat, Heredia, Alajuela; Guanacaste y Pacífico Central) o Nicaragua (Managua, Granada, San Juan del Sur).
   - **Dolor:** Mandan fotos desordenadas por WhatsApp, pierden seguimiento de clientes y pagan anuncios caros en portales donde compiten al lado de otros 50 corredores.
2. **Agencias Boutique de 2 a 6 Asesores (Plan Master $59/mes o Pro $99/mes):**
   - **Dolor:** No saben qué hace cada asesor, no tienen CRM centralizado, pierden leads nocturnos en WhatsApp y quieren su propia web profesional con SEO.

---

## 2. Arquitectura del Embudo (TOFU → MOFU → BOFU)
Todo el tráfico aterriza en `https://bigbroker-2.pages.dev` con etiquetas **UTM** para medir qué campaña convierte más en tu tabla `saas_marketing_leads`:

1. **TOFU (Atracción — Videos IA + Orgánico + Pauta Micro):**
   - Videos cortos de 30–60s (Reels, TikTok, Shorts y Meta Ads) mostrando el **antes vs. después** de enviar una ficha profesional con calculadora hipotecaria por WhatsApp.
   - Enlace con UTM: `https://bigbroker-2.pages.dev/?utm_source=meta&utm_medium=cpc&utm_campaign=founders_cr`
2. **MOFU (Confianza y Deseo — Landing + Videos + Calculadora ROI):**
   - El corredor entra a la landing, ve el video IA de 60s, usa la **Calculadora ROI** (*"1 venta extra = 5+ años pagados"*) y llena el formulario de **Oferta Fundadores (Primeros 30 Clientes)**.
3. **BOFU (Cierre Rápido por WhatsApp — 10 min):**
   - Al registrarse, el formulario abre WhatsApp con su mensaje pre-llenado.
   - **Regla de oro:** Responde en <15 minutos, haz una **demo en vivo de 10 minutos por Zoom/Meet o video personalizado de 2 min**, y cierra con:
     - **Opción A (Más rápida en CR):** Pago 100% anual con **20% OFF por SINPE Móvil** (te queda el 100% limpio).
     - **Opción B:** **6 cuotas Tasa Cero** o **Plan Mensual** para eliminar objeción de flujo de caja.

---

## 3. Estrategia de Adquisición por Canal (Mes 1 a Mes 3, Mínima Inversión)

### Canal 1: Prospección Directa "Sniper" ($0 de inversión — trae los primeros 10–15 clientes en 14 días)
- **Dónde encontrarlos hoy:** Encuentra24, Marketplace de Facebook (propiedades), Instagram (`#bienesraicescostarica`, `#realestatecr`, `#bienesraicesnicaragua`) y grupos de corredores en Facebook/WhatsApp.
- **Táctica diaria (20 mensajes/día = 600 contactos/mes):**
  - Elige una propiedad real de un corredor, cárgala en 2 minutos en tu demo de BigBroker 2 y envíale un mensaje corto por WhatsApp:
    > *"Hola [Nombre], vi tu propiedad en [Zona]. Armé en 1 minuto cómo se vería tu ficha profesional con calculadora bancaria y tu propia marca en BigBroker 2: [link]. ¿Te muestro en 5 min cómo tener tu propia app/CRM desde $29/mes?"*
  - **Conversión esperada:** 20–30% responden → 5–8% compran = **10 a 15 clientes con $0 en publicidad**.

### Canal 2: Videos Promocionales con IA + Orgánico en Reels / TikTok / YouTube Shorts ($0–$20/mes)
- **Stack mínimo de producción IA:**
  - **Guion:** Gemini / ChatGPT.
  - **Grabación real de pantalla de BigBroker 2:** OBS Studio (gratis) o Loom.
  - **Avatar / Voz IA y edición dinámica con subtítulos:** CapCut (gratis) + ElevenLabs (voz natural) o HeyGen/InVideo.
  - **Alojamiento gratis de videos para la landing:** YouTube (Oculto/Público) o tu bucket **Cloudflare R2 (`bigbroker-2-media`)**. Luego pegas la URL en `src/config/marketingVideos.ts`.
- **Frecuencia:** 4 videos cortos por semana (lunes, miércoles, viernes, domingo).

### Canal 3: Meta Ads "Click-to-WhatsApp" + Retargeting ($5/día = $150/mes — trae 15–20 clientes)
- **Campaña 1 ($3.50/día — Tráfico frío segmentado):**
  - **Ubicación:** Costa Rica (GAM + Guanacaste + Puntarenas) — en Mes 2 abrir conjunto para Nicaragua (Managua, Granada, Rivas).
  - **Intereses:** *Bienes raíces, Agente inmobiliario, Corretaje inmobiliario, Inversión inmobiliaria, Remax, Century 21, Keller Williams, HubSpot, CRM*.
  - **Objetivo:** Mensajes a WhatsApp o Conversiones a `https://bigbroker-2.pages.dev/?utm_source=meta&utm_medium=cpc&utm_campaign=cr_whatsapp`.
  - **Creativo:** Video IA de 45s mostrando el celular enviando una ficha técnica de lujo + calculadora bancaria.
- **Campaña 2 ($1.50/día — Retargeting):**
  - Solo a personas que visitaron la landing o vieron el 50% de tus videos, recordando la **Oferta Fundadores (quedan pocos cupos de los primeros 30)**.

### Canal 4: Programa de Referidos "1 Mes Gratis por Colega" ($0 inversión inicial)
- A cada uno de tus primeros clientes (incluyendo tus 3 agencias actuales) ofréceles **1 mes gratis** (o **15% de comisión recurrente**) por cada colega inmobiliario que se suscriba. En bienes raíces todos los corredores hacen colegaje diario entre sí.

---

## 4. Tres Guiones Listos para tus Videos Promocionales con IA (30–60 seg)

### Guion 1 — Dolor de WhatsApp (Para Meta Ads / Reels)
- **Gancho (0–4s):** *"Si vendes propiedades y todavía mandas 20 fotos sueltas por WhatsApp, estás perdiendo clientes todos los días."*
- **Problema (5–15s):** *"El comprador se confunde, no ve el precio en colones/dólares ni la cuota bancaria, y termina comprándole a otra agencia."*
- **Solución en pantalla (16–40s):** *"Con BigBroker 2 envías una ficha profesional con tu marca, calculadora hipotecaria, mapa y tarjeta digital en 2 clics. Además tienes CRM, IA y se instala directo en tu celular y PC."*
- **CTA (41–55s):** *"Estamos abriendo 30 cupos de fundadores con 20% de descuento y pago por SINPE o a plazos. Toca el enlace y prueba la demo gratis hoy."*

### Guion 2 — Demo "El Efecto Wow" (Grabación de pantalla + Voz IA)
- **Gancho (0–5s):** *"Mira cómo un corredor independiente se ve como una agencia internacional en menos de 60 segundos."*
- **Demo rápida (6–40s):** Mostrar: 1) Catálogo público con SEO → 2) Botón de Ficha modo Colegaje → 3) Calculadora hipotecaria → 4) Copiloto IA redactando el anuncio.
- **CTA (41–55s):** *"Todo desde $29/mes sin comisiones de portales. Comenta 'DEMO' o entra al enlace de mi perfil."*

### Guion 3 — Bot WhatsApp 24/7 (Para Agencias — Plan Pro)
- **Gancho (0–5s):** *"¿Qué pasa cuando un comprador te escribe a las 10 de la noche preguntando por una casa de $250,000?"*
- **Solución (6–35s):** *"El Bot con Inteligencia Artificial de BigBroker 2 responde al instante, califica su presupuesto, le muestra propiedades de tu cartera y te deja la visita lista para la mañana siguiente."*
- **CTA (36–50s):** *"Con una sola comisión pagas el sistema por 10 años. Agenda tu demo de 10 minutos en el enlace."*

---

## 5. Metas Realistas (Mes 1 → Mes 3)
| Mes | Acciones clave | Inversión pauta | Meta clientes activos | Ingreso mensual estimado (MRR) |
| :--- | :--- | :---: | :---: | :---: |
| **Mes 1** | Prospección directa (20/día) + 12 Reels IA + Meta Ads CR ($5/día) + Oferta 30 Fundadores | $100 – $150 | **25 – 35 clientes** | **$1,100 – $1,800/mes** *(o +$5,000 en caja si 40% paga anual 100%)* |
| **Mes 2** | Testimonios en video de fundadores + Retargeting + Referidos + Lanzamiento Nicaragua | $200 – $300 | **55 – 70 clientes** | **$2,500 – $3,800/mes** |
| **Mes 3** | Upsell a Plan Pro (Bot 24/7 en VPS dedicado de $5/mes) + Alianzas cámaras inmobiliarias | $300 – $500 | **90 – 120 clientes** | **$4,500 – $7,000/mes** |

---

## 6. Kit Viral de Distribución y Copies Listos (Reels, TikTok y Meta Ads)

### A. Copy Viral para **Guion 2 (`guion2-demo-crm-vertical.mp4`)** — Corredores y Agencias
> ¿Por qué algunos corredores cierran 3X más teniendo las MISMAS propiedades? 🤯🏡
>
> Porque dejaron de mandar fotos sueltas y ahora usan **BigBroker 2**:
> ✅ Tu propia web con SEO (sin competir en portales)
> ✅ Fichas de lujo en Modo Agencia y Modo Colegaje (sin tu marca)
> ✅ CRM con Smart Matching automático + Publicador de Redes + Copiloto IA
>
> 🔥 **OFERTA FUNDADORES (Primeros 30 cupos):** 20% OFF + pago por SINPE Móvil o a plazos.
> 👇 Comenta **"DEMO"** y te paso el acceso ahora mismo, o entra directo aquí:
> `https://bigbroker-2.pages.dev/?utm_source=reels&utm_medium=organic&utm_campaign=guion2_viral`
>
> `#bienesraicescostarica #corredoresinmobiliarios #realestatecostarica #bienesraicesnicaragua #crminmobiliario #proptechlatam #asesorinmobiliario #ventasbienesraices #escazu #guanacaste`

### B. Copy Viral para **Guion 3 (`guion3-bot-whatsapp-vertical.mp4`)** — Bot WhatsApp 24/7 + Agenda IA
> Son las 10:00 PM y te escriben por una casa de $300,000... si tardas 10 minutos, ese cliente ya le escribió a otra agencia. 📲💸
>
> Mira dentro del CRM de **BigBroker 2** cómo nuestro **Asistente con IA**:
> 🤖 Responde WhatsApp 24/7 con información exacta de tus propiedades
> 💰 Califica el presupuesto real del comprador
> 📅 Agenda la visita automáticamente en tu calendario
>
> Con **1 sola comisión** pagas el sistema por años.
> 👇 Comenta **"BOT"** o reserva tu cupo de fundadores aquí:
> `https://bigbroker-2.pages.dev/?utm_source=meta&utm_medium=cpc&utm_campaign=guion3_bot247`
>
> `#agenciainmobiliaria #bienesraicescr #inteligenciaartificial #whatsappbot #crm #realestatecr #inversioninmobiliaria #bienesraiceslatam`

### C. Reglas de Viralidad y Alcance Máximo (Algoritmo 2026)
1. **Regla del comentario disparador ("Comenta DEMO / BOT"):** Cada comentario dispara el alcance orgánico en Instagram Reels y TikTok hasta 5x; respondes con el link UTM y abres conversación directa por DM/WhatsApp.
2. **Publicación cruzada sin marcas de agua:** Sube el mismo archivo `-vertical.mp4` nativamente a **Instagram Reels, TikTok, YouTube Shorts y Facebook Reels** (los 4 canales a la vez = 4x alcance con el mismo esfuerzo).
3. **Pauta inteligente ($5/día en Meta Ads):** Usa `guion1-dolor-whatsapp-vertical.mp4` y `guion2-demo-crm-vertical.mp4` en tráfico frío segmentado a Costa Rica (GAM, Guanacaste, Pacífico Central) + Nicaragua (Managua, Granada, Rivas), y usa `guion3-bot-whatsapp-vertical.mp4` en **Retargeting** para cerrar a quienes ya vieron el primer video.
