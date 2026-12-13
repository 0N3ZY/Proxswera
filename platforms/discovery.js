import platformConfig from "../config/platforms.json" with { type: "json" };

function isHttpsOrigin(value) {
  if (!value) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password &&
      url.pathname === "/" && !url.search && !url.hash;
  } catch {
    return false;
  }
}

export function discoverPlatforms(env = process.env) {
  const configured = {
    cloudflare: isHttpsOrigin(env.CLOUDFLARE_WORKER_ORIGIN),
    vercel: isHttpsOrigin(env.VERCEL_FRONTEND_ORIGIN),
    netlify: isHttpsOrigin(env.NETLIFY_FUNCTIONS_ORIGIN),
    render: isHttpsOrigin(env.RENDER_ORIGIN) || Boolean(env.RENDER_EXTERNAL_HOSTNAME) || env.NODE_ENV === "development",
    supabase: isHttpsOrigin(env.SUPABASE_URL) &&
      Boolean(env.SUPABASE_PUBLISHABLE_KEY || env.SUPABASE_SECRET_KEY || env.SUPABASE_SERVICE_ROLE_KEY),
  };

  return Object.entries(platformConfig.providers).map(([name, provider]) => ({
    name,
    kind: provider.kind,
    trafficRole: provider.trafficRole,
    configured: configured[name] ?? false,
    health: configured[name] ? "not-checked" : "not-configured",
    capabilities: [...provider.capabilities],
  }));
}

export function selectPlatform(capability, env = process.env) {
  return discoverPlatforms(env).find(
    (provider) => provider.configured && provider.capabilities.includes(capability),
  ) ?? null;
}
