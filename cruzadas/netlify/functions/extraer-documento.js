// netlify/functions/extraer-documento.js
// Proxy para Anthropic API — extrae datos de documentos de identidad
// Llamado desde el formulario público cuando el usuario sube una cédula/pasaporte

export async function handler(event) {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: "Method Not Allowed" };
  }

  const headers = {
    "Access-Control-Allow-Origin": "*",
    "Content-Type": "application/json",
  };

  try {
    const { base64, mediaType } = JSON.parse(event.body);

    if (!base64) {
      return { statusCode: 400, headers, body: JSON.stringify({ error: "base64 requerido" }) };
    }

    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": process.env.ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-sonnet-4-6",
        max_tokens: 500,
        system: `Sos un asistente especializado en extraer datos de documentos de identidad uruguayos y pasaportes.
Cuando recibas una imagen de cédula o pasaporte, extraé los datos y respondé ÚNICAMENTE con un JSON válido, sin texto adicional, sin markdown, sin backticks.
El JSON debe tener exactamente estas claves:
{
  "nombre_completo": "string con nombres y apellidos",
  "numero_documento": "string con el número tal como aparece en el doc",
  "fecha_nacimiento": "string en formato DD/MM/YYYY",
  "fecha_vencimiento": "string en formato DD/MM/YYYY o null si no aplica"
}
Si no podés leer algún campo con certeza, ponelo como null.
No incluyas texto antes ni después del JSON.`,
        messages: [
          {
            role: "user",
            content: [
              {
                type: "image",
                source: {
                  type: "base64",
                  media_type: mediaType || "image/jpeg",
                  data: base64,
                },
              },
              {
                type: "text",
                text: "Extraé los datos de este documento de identidad y respondé solo con el JSON.",
              },
            ],
          },
        ],
      }),
    });

    if (!response.ok) {
      const err = await response.text();
      console.error("Anthropic error:", err);
      return { statusCode: 502, headers, body: JSON.stringify({ error: "Error en API de IA" }) };
    }

    const data = await response.json();
    const text = data.content?.[0]?.text || "{}";

    // Limpiar posibles backticks o prefijos
    const clean = text.replace(/```json|```/g, "").trim();
    let parsed;
    try {
      parsed = JSON.parse(clean);
    } catch {
      console.error("JSON parse error:", clean);
      return { statusCode: 422, headers, body: JSON.stringify({ error: "No se pudo parsear respuesta" }) };
    }

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify(parsed),
    };
  } catch (err) {
    console.error("Function error:", err);
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ error: "Error interno del servidor" }),
    };
  }
}
