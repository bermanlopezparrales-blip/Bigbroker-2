-- =====================================================================================
-- BIGBROKER 2 — ESQUEMA MULTI-TENANT SAAS + FACTURACIÓN DUAL (CR & INTERNACIONAL)
-- Compatible con Supabase PostgreSQL Free Tier ($0/mes)
-- =====================================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. TENANTS (Inmobiliarias y asesores suscritos a BigBroker 2)
CREATE TABLE IF NOT EXISTS saas_tenants (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    slug TEXT UNIQUE NOT NULL,
    agency_name TEXT NOT NULL,
    owner_name TEXT NOT NULL,
    owner_email TEXT UNIQUE NOT NULL,
    owner_phone TEXT,
    country_code TEXT DEFAULT 'CR', -- CR, NI, PA, MX, US, etc.
    plan_id TEXT NOT NULL DEFAULT 'senior' CHECK (plan_id IN ('senior', 'master', 'pro', 'promaster')),
    billing_cycle TEXT NOT NULL DEFAULT 'monthly' CHECK (billing_cycle IN ('monthly', 'annual', 'installments')),
    max_users INTEGER NOT NULL DEFAULT 1,
    whatsapp_bot_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    status TEXT NOT NULL DEFAULT 'trial' CHECK (status IN ('trial', 'pending_payment', 'active', 'past_due', 'suspended', 'cancelled')),
    paid_until TIMESTAMPTZ,
    custom_domain TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_saas_tenants_email ON saas_tenants(owner_email);
CREATE INDEX IF NOT EXISTS idx_saas_tenants_status ON saas_tenants(status);

-- 2. SUSCRIPCIONES Y ÓRDENES DE PAGO (Pago 100% y Pago a Plazos / Cuotas / Recurrencia)
CREATE TABLE IF NOT EXISTS saas_subscriptions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES saas_tenants(id) ON DELETE CASCADE,
    region TEXT NOT NULL CHECK (region IN ('CR', 'INTL')),
    provider TEXT NOT NULL CHECK (provider IN ('sinpe', 'onvo', 'tilopay', 'lemonsqueezy', 'paddle')),
    payment_mode TEXT NOT NULL CHECK (payment_mode IN ('full_100', 'installments_bank', 'recurring_monthly')),
    plan_id TEXT NOT NULL CHECK (plan_id IN ('senior', 'master', 'pro', 'promaster')),
    billing_cycle TEXT NOT NULL CHECK (billing_cycle IN ('monthly', 'annual')),
    installments_count INTEGER DEFAULT 1, -- 1 = contado 100%, 3/6/12 = cuotas bancarias
    currency TEXT NOT NULL DEFAULT 'USD', -- USD o CRC
    net_target_usd NUMERIC(10, 2) NOT NULL, -- Meta neta que debe quedarle al desarrollador
    list_price_charged NUMERIC(12, 2) NOT NULL, -- Precio cobrado al cliente (incluye ajuste de comisión en plazos)
    gateway_fee_pct NUMERIC(5, 2) DEFAULT 0,
    provider_subscription_id TEXT,
    provider_checkout_id TEXT,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'past_due', 'cancelled', 'completed')),
    current_period_start TIMESTAMPTZ,
    current_period_end TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_saas_subs_tenant ON saas_subscriptions(tenant_id);
CREATE INDEX IF NOT EXISTS idx_saas_subs_provider_id ON saas_subscriptions(provider_subscription_id);

-- 3. LOG INMUTABLE DE WEBHOOKS Y EVENTOS DE PAGO
CREATE TABLE IF NOT EXISTS saas_payment_events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    provider TEXT NOT NULL,
    event_type TEXT NOT NULL,
    external_event_id TEXT,
    tenant_id UUID REFERENCES saas_tenants(id) ON DELETE SET NULL,
    amount NUMERIC(12, 2),
    currency TEXT DEFAULT 'USD',
    verified BOOLEAN DEFAULT FALSE,
    payload JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_saas_events_provider ON saas_payment_events(provider, created_at DESC);

-- 4. REPORTES DE PAGO SINPE MÓVIL / TRANSFERENCIA DIRECTA (0% comisión = 100% margen)
CREATE TABLE IF NOT EXISTS saas_sinpe_reports (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID REFERENCES saas_tenants(id) ON DELETE SET NULL,
    owner_email TEXT NOT NULL,
    agency_name TEXT NOT NULL,
    plan_id TEXT NOT NULL,
    billing_cycle TEXT NOT NULL,
    amount_paid NUMERIC(12, 2) NOT NULL,
    currency TEXT NOT NULL DEFAULT 'CRC',
    reference_number TEXT NOT NULL,
    sender_phone TEXT,
    status TEXT NOT NULL DEFAULT 'pending_review' CHECK (status IN ('pending_review', 'approved', 'rejected')),
    approved_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. ESTADO MULTI-TENANT AISLADO PARA PROPIEDADES Y CLIENTES
CREATE TABLE IF NOT EXISTS brokerflow_state (
    instance_id TEXT NOT NULL,
    collection_name TEXT NOT NULL,
    payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    PRIMARY KEY (instance_id, collection_name)
);

-- 6. LEADS DEL EMBUDO DE MERCADEO Y CAMPAÑAS (Con atribución UTM)
CREATE TABLE IF NOT EXISTS saas_marketing_leads (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    full_name TEXT NOT NULL,
    agency_name TEXT,
    email TEXT,
    whatsapp TEXT NOT NULL,
    country TEXT DEFAULT 'CR',
    team_size TEXT DEFAULT '1',
    main_goal TEXT DEFAULT 'organizar_crm',
    utm_source TEXT DEFAULT 'direct',
    utm_medium TEXT DEFAULT 'organic',
    utm_campaign TEXT DEFAULT 'founders_30',
    source_section TEXT DEFAULT 'funnel_form',
    status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'contacted', 'demo_scheduled', 'won', 'lost')),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_saas_marketing_leads_campaign ON saas_marketing_leads(utm_campaign, created_at DESC);

-- 7. ANALÍTICA DE TRÁFICO, TIEMPO POR SECCIÓN, CLICS Y UTMS ($0/mes)
CREATE TABLE IF NOT EXISTS saas_analytics_events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    session_id TEXT NOT NULL,
    visitor_id TEXT NOT NULL,
    event_type TEXT NOT NULL CHECK (event_type IN ('page_view', 'section_dwell', 'click', 'video_play', 'plan_open', 'session_end')),
    section_id TEXT,
    target_label TEXT,
    duration_sec NUMERIC(10, 2) DEFAULT 0,
    scroll_pct INTEGER DEFAULT 0,
    utm_source TEXT DEFAULT 'direct',
    utm_medium TEXT DEFAULT 'organic',
    utm_campaign TEXT DEFAULT 'none',
    device_type TEXT DEFAULT 'desktop',
    referrer TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_saas_analytics_created ON saas_analytics_events(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_saas_analytics_type ON saas_analytics_events(event_type, created_at DESC);
