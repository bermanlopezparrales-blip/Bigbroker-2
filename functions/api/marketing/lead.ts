import { Env, jsonResponse, supabaseRest } from "../billing/_shared";

export const onRequestOptions = async () => jsonResponse({ ok: true });

export const onRequestPost = async (context: { request: Request; env: Env }) => {
  try {
    const body: any = await context.request.json().catch(() => ({}));
    const {
      fullName,
      agencyName,
      email,
      whatsapp,
      country = "CR",
      teamSize = "1",
      mainGoal = "organizar_crm",
      utmSource = "direct",
      utmMedium = "organic",
      utmCampaign = "founders_30",
      sourceSection = "funnel_form",
    } = body;

    if (!fullName || !whatsapp) {
      return jsonResponse(
        { ok: false, error: "Por favor indica tu nombre y número de WhatsApp." },
        400
      );
    }

    const leadId = crypto.randomUUID();
    const cleanPhone = String(whatsapp).replace(/[^\d+]/g, "");

    await supabaseRest(context.env, "saas_marketing_leads", "POST", {
      body: {
        id: leadId,
        full_name: String(fullName).trim(),
        agency_name: String(agencyName || "").trim() || null,
        email: email ? String(email).trim().toLowerCase() : null,
        whatsapp: cleanPhone,
        country: String(country).toUpperCase(),
        team_size: String(teamSize),
        main_goal: String(mainGoal),
        utm_source: String(utmSource),
        utm_medium: String(utmMedium),
        utm_campaign: String(utmCampaign),
        source_section: String(sourceSection),
        status: "new",
      },
    });

    const salesPhone = (context.env.SINPE_MOVIL_PHONE || "+50670255586").replace(/\D/g, "");
    const prefilledMsg = encodeURIComponent(
      `Hola! Soy ${fullName}${agencyName ? ` de ${agencyName}` : ""} (${country}). Acabo de registrarme en BigBroker 2 para la oferta de fundadores (equipo: ${teamSize} asesores) y quiero activar mi demo / plan.`
    );

    return jsonResponse({
      ok: true,
      leadId,
      whatsappCloseUrl: `https://wa.me/${salesPhone}?text=${prefilledMsg}`,
      message: "Registro confirmado. Ya tienes acceso inmediato a la demo y prioridad para la oferta de fundadores.",
    });
  } catch (err: any) {
    return jsonResponse(
      { ok: false, error: err?.message || "No se pudo registrar el lead." },
      500
    );
  }
};
