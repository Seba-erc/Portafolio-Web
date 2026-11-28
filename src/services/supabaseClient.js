// =============================================================================
// CLIENTE SUPABASE POSTGRESQL + AUTH + STORAGE (NATIVO Y SIN DEPENDENCIAS PESADAS)
// Conecta directamente con la API PostgREST (/rest/v1), Auth (/auth/v1) y Storage
// de Supabase usando variables de entorno (.env) o configuración en tiempo real.
// =============================================================================

const STORAGE_CONFIG_KEY = 'serc_surveys_supabase_config_v1';

export function getSupabaseConfig() {
  const envUrl = import.meta.env?.VITE_SUPABASE_URL || '';
  const envKey = import.meta.env?.VITE_SUPABASE_ANON_KEY || '';

  try {
    const raw = localStorage.getItem(STORAGE_CONFIG_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed.url && parsed.anonKey) {
        return {
          url: parsed.url.replace(/\/$/, ''),
          anonKey: parsed.anonKey.trim(),
          source: 'custom'
        };
      }
    }
  } catch {
    // ignore storage read error
  }

  if (envUrl && envKey) {
    return {
      url: envUrl.replace(/\/$/, ''),
      anonKey: envKey.trim(),
      source: 'env'
    };
  }

  return { url: '', anonKey: '', source: 'none' };
}

export function saveSupabaseConfig(url, anonKey) {
  const cleanUrl = (url || '').trim().replace(/\/$/, '');
  const cleanKey = (anonKey || '').trim();
  if (!cleanUrl || !cleanKey) {
    localStorage.removeItem(STORAGE_CONFIG_KEY);
    return { url: '', anonKey: '', source: 'none' };
  }
  const cfg = { url: cleanUrl, anonKey: cleanKey };
  localStorage.setItem(STORAGE_CONFIG_KEY, JSON.stringify(cfg));
  return { ...cfg, source: 'custom' };
}

export function isSupabaseConfigured() {
  const cfg = getSupabaseConfig();
  return Boolean(cfg.url && cfg.anonKey && cfg.url.startsWith('http'));
}

/**
 * Ejecuta una consulta REST contra PostgREST de Supabase
 */
export async function supabaseRestRequest(table, { method = 'GET', query = '', body = null, upsert = false, accessToken = null } = {}) {
  const cfg = getSupabaseConfig();
  if (!cfg.url || !cfg.anonKey) {
    throw new Error('SUPABASE_NOT_CONFIGURED');
  }

  const headers = {
    apikey: cfg.anonKey,
    Authorization: `Bearer ${accessToken || cfg.anonKey}`,
    'Content-Type': 'application/json'
  };

  if (method !== 'GET') {
    headers.Prefer = upsert
      ? 'resolution=merge-duplicates,return=representation'
      : 'return=representation';
  }

  const endpoint = `${cfg.url}/rest/v1/${table}${query ? `?${query}` : ''}`;
  const response = await fetch(endpoint, {
    method,
    headers,
    body: body !== null ? JSON.stringify(body) : undefined
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => response.statusText);
    throw new Error(`Supabase error (${response.status}): ${errText}`);
  }

  if (response.status === 204) return null;
  return response.json();
}

/**
 * Prueba la conexión en vivo con la base de datos PostgreSQL de Supabase
 */
export async function testSupabaseConnection(testUrl, testKey) {
  const cleanUrl = (testUrl || '').trim().replace(/\/$/, '');
  const cleanKey = (testKey || '').trim();
  if (!cleanUrl || !cleanKey) {
    return { ok: false, message: 'Debes ingresar el Project URL y la Anon Key de Supabase.' };
  }

  try {
    const res = await fetch(`${cleanUrl}/rest/v1/surveys?select=id&limit=1`, {
      method: 'GET',
      headers: {
        apikey: cleanKey,
        Authorization: `Bearer ${cleanKey}`
      }
    });

    if (res.ok) {
      return {
        ok: true,
        message: 'Conexión exitosa con PostgreSQL (tabla public.surveys verificada).'
      };
    }

    const detail = await res.text().catch(() => '');
    if (res.status === 404 || detail.includes('relation') || detail.includes('42P01')) {
      return {
        ok: false,
        needsSchema: true,
        message: 'Conectado al servidor Supabase, pero aún falta ejecutar el script supabase/schema.sql en el SQL Editor.'
      };
    }

    return {
      ok: false,
      message: `Respuesta del servidor (${res.status}): verifica que la URL y Anon Key sean correctas.`
    };
  } catch (err) {
    return {
      ok: false,
      message: `No se pudo conectar al servidor: ${err.message || 'Error de red'}`
    };
  }
}
