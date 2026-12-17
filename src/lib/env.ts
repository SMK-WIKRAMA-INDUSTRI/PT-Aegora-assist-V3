export type AppEnvironment = 'development' | 'staging' | 'production';

/**
 * Resolves the active deployment environment (development, staging, or production).
 */
export function getAppEnv(): AppEnvironment {
  const raw = (process.env.APP_ENV || process.env.NEXT_PUBLIC_APP_ENV || process.env.NODE_ENV || 'development')
    .trim()
    .toLowerCase();
  if (raw === 'production' || raw === 'prod') return 'production';
  if (raw === 'staging' || raw === 'stage') return 'staging';
  return 'development';
}

function pickEnvVar(stagingName: string, prodName: string, fallbackName: string): string {
  const env = getAppEnv();
  if (env === 'production') {
    return (process.env[prodName] || process.env[fallbackName] || '').trim();
  }
  if (env === 'staging') {
    return (process.env[stagingName] || process.env[fallbackName] || '').trim();
  }
  return (process.env[fallbackName] || process.env[stagingName] || '').trim();
}

export function getDatabaseConfig() {
  return {
    databaseUrl: pickEnvVar('STAGING_DATABASE_URL', 'PRODUCTION_DATABASE_URL', 'DATABASE_URL'),
    supabaseUrl: pickEnvVar('STAGING_SUPABASE_URL', 'PRODUCTION_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_URL'),
    supabaseServiceRoleKey: pickEnvVar(
      'STAGING_SUPABASE_SERVICE_ROLE_KEY',
      'PRODUCTION_SUPABASE_SERVICE_ROLE_KEY',
      'SUPABASE_SERVICE_ROLE_KEY'
    ),
    supabaseStorageBucket: (process.env.SUPABASE_STORAGE_BUCKET || 'aegora-documents').trim(),
  };
}

export function getAiConfig() {
  return {
    netraApiKey: pickEnvVar('STAGING_NETRA_API_KEY', 'PRODUCTION_NETRA_API_KEY', 'NETRA_API_KEY'),
    netraApiUrl: (process.env.NETRA_API_URL || 'https://api.netraruntime.com/v1').trim(),
    netraModel: (process.env.NETRA_MODEL || 'deepseek/deepseek-v4.1-flash').trim(),
    deepgramApiKey: pickEnvVar('STAGING_DEEPGRAM_API_KEY', 'PRODUCTION_DEEPGRAM_API_KEY', 'DEEPGRAM_API_KEY'),
    deepgramAgentUrl: (process.env.DEEPGRAM_AGENT_URL || 'wss://agent.deepgram.com/v1/agent/converse').trim(),
  };
}

export function getMidtransConfig() {
  const env = getAppEnv();
  const isProduction = process.env.MIDTRANS_IS_PRODUCTION === 'true' || env === 'production';
  return {
    isProduction,
    serverKey: isProduction
      ? (process.env.MIDTRANS_PRODUCTION_SERVER_KEY || process.env.MIDTRANS_SERVER_KEY || '').trim()
      : (process.env.MIDTRANS_SANDBOX_SERVER_KEY || process.env.MIDTRANS_SERVER_KEY || '').trim(),
    clientKey: isProduction
      ? (process.env.MIDTRANS_PRODUCTION_CLIENT_KEY || process.env.MIDTRANS_CLIENT_KEY || '').trim()
      : (process.env.MIDTRANS_SANDBOX_CLIENT_KEY || process.env.MIDTRANS_CLIENT_KEY || '').trim(),
    aegoraMerchantId: (process.env.MIDTRANS_AEGORA_MERCHANT_ID || 'AEGORA-PLATFORM-MERCHANT').trim(),
    snapApiBase: isProduction
      ? 'https://app.midtrans.com/snap/v1'
      : 'https://app.sandbox.midtrans.com/snap/v1',
    coreApiBase: isProduction
      ? 'https://api.midtrans.com/v2'
      : 'https://api.sandbox.midtrans.com/v2',
    snapJsUrl: isProduction
      ? 'https://app.midtrans.com/snap/snap.js'
      : 'https://app.sandbox.midtrans.com/snap/snap.js',
  };
}
