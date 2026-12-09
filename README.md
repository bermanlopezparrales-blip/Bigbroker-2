# BigBroker 2 — Plataforma SaaS Inmobiliaria Multi-Agente

Proyecto **100% independiente** diseñado para comercialización directa (0% comisión de Google Play / App Store) con infraestructura base **$0/mes Always Free** (Cloudflare Pages + R2 + Google Cloud Run + Supabase/Firestore) y pasarela de pagos dual:

- **Costa Rica:** SINPE Móvil / Transferencia (0% comisión = 100% margen), Onvo Pay y Tilopay (Pago 100% con descuento + Pago a plazos / Tasa Cero 3, 6 y 12 meses con precio de lista ajustado para proteger tu margen + Suscripción mensual).
- **Internacional (Nicaragua, Centroamérica, LATAM, USA):** Lemon Squeezy y Paddle (*Merchant of Record*, $0/mes fijo, manejo de impuestos globales, suscripción mensual y anual).
- **Entrega Multiplataforma:** Web App + **PWA instalable** en Windows, macOS, Android e iOS.

## Desarrollo Local
```bash
npm install
cp .env.example .env
npm run dev
```

## Compilación de Producción
```bash
npm run build
npm start
```

## Despliegue ($0/mes Base)
- **Frontend + PWA (Cloudflare Pages):** `npm run deploy:pages`
- **Backend API + Webhooks (Google Cloud Run):** `npm run deploy:cloudrun`
- **Base de Datos Multi-Tenant (Supabase):** Ejecutar `supabase-bigbroker2-schema.sql` en el SQL Editor de Supabase.
