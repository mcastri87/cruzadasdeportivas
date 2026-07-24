// notificar-admin.js — WhatsApp via Twilio para Cruzadas Deportivas
exports.handler = async function(event) {
  if (event.httpMethod !== 'POST') return { statusCode: 405, body: 'Method not allowed' };

  let body;
  try { body = JSON.parse(event.body); } catch(e) { return { statusCode: 400, body: 'Bad JSON' }; }

  const TWILIO_SID   = process.env.TWILIO_ACCOUNT_SID;
  const TWILIO_TOKEN = process.env.TWILIO_AUTH_TOKEN;
  const TWILIO_FROM  = process.env.TWILIO_WHATSAPP_FROM || 'whatsapp:+14155238886';
  const ADMIN_WA     = process.env.ADMIN_WHATSAPP || 'whatsapp:+59897223284';
  const BASE_URL     = process.env.URL || 'https://cruzadas-nu.vercel.app';

  const { tipo, telefono, nombre, monto, moneda, motivo, inscripcionId, club, viaje, responsable, token_estado } = body;

  // Construir mensajes según tipo
  let mensajeResponsable = null;
  let mensajeAdmin = null;

  if (tipo === 'pago_aprobado') {
    const tel = telefono ? `whatsapp:+598${String(telefono).replace(/\D/g,'').slice(-8)}` : null;
    mensajeResponsable = tel ? {
      to: tel,
      body: `✅ *Cruzadas Deportivas*\n\n¡Hola ${nombre || 'responsable'}! Tu pago de *${moneda || 'USD'} ${monto}* fue aprobado y registrado en tu cuenta.\n\nVer estado: ${BASE_URL}/estado.html${token_estado ? '?token='+token_estado : ''}`
    } : null;
    mensajeAdmin = {
      to: ADMIN_WA,
      body: `✅ Pago aprobado\n\nResponsable: ${nombre}\nMonto: ${moneda || 'USD'} ${monto}\nInscripción: ${inscripcionId || '—'}`
    };
  } else if (tipo === 'pago_rechazado') {
    const tel = telefono ? `whatsapp:+598${String(telefono).replace(/\D/g,'').slice(-8)}` : null;
    mensajeResponsable = tel ? {
      to: tel,
      body: `❌ *Cruzadas Deportivas*\n\n¡Hola ${nombre || 'responsable'}! Tu comprobante de pago fue rechazado.\n\n*Motivo:* ${motivo || 'Sin especificar'}\n\nPor favor enviá el comprobante correcto o contactanos.`
    } : null;
  } else if (tipo === 'nueva_inscripcion') {
    const linkEstado = token_estado ? `${BASE_URL}/estado.html?token=${token_estado}` : BASE_URL;
    const telAdm = `whatsapp:+598${String(telefono || '').replace(/\D/g,'').slice(-8)}`;
    mensajeResponsable = {
      to: telAdm,
      body: `🎉 *Cruzadas Deportivas*\n\n¡Inscripción recibida!\n\nClub: ${club || '—'}\nViaje: ${viaje || '—'}\n\n📊 Seguí el estado de tu inscripción y pagos aquí:\n${linkEstado}\n\nSi tenés dudas, escribinos por WhatsApp.`
    };
    mensajeAdmin = {
      to: ADMIN_WA,
      body: `📋 Nueva inscripción\n\nResponsable: ${responsable || '—'}\nClub: ${club || '—'}\nViaje: ${viaje || '—'}\nTel: ${telefono || '—'}`
    };
  } else if (tipo === 'nuevo_pago') {
    mensajeAdmin = {
      to: ADMIN_WA,
      body: `💳 Nuevo comprobante de pago\n\nResponsable: ${responsable || nombre || '—'}\nClub: ${club || '—'}\nTel: ${telefono || '—'}`
    };
  }

  // Enviar mensajes via Twilio
  if (!TWILIO_SID || !TWILIO_TOKEN) {
    console.log('Twilio no configurado — modo demo');
    console.log('Mensajes que se enviarían:', { mensajeResponsable, mensajeAdmin });
    return { statusCode: 200, body: JSON.stringify({ ok: true, demo: true }) };
  }

  const enviar = async (msg) => {
    if (!msg) return;
    const creds = Buffer.from(`${TWILIO_SID}:${TWILIO_TOKEN}`).toString('base64');
    const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${TWILIO_SID}/Messages.json`, {
      method: 'POST',
      headers: { 'Authorization': `Basic ${creds}`, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ From: TWILIO_FROM, To: msg.to, Body: msg.body }).toString()
    });
    if (!res.ok) { const t = await res.text(); console.error('Twilio error:', t); }
  };

  try {
    await Promise.all([enviar(mensajeResponsable), enviar(mensajeAdmin)]);
    return { statusCode: 200, body: JSON.stringify({ ok: true }) };
  } catch(e) {
    console.error('Twilio error:', e.message);
    return { statusCode: 200, body: JSON.stringify({ ok: true, warning: e.message }) };
  }
};
