import { validateEnvironment } from './security';

/** Validate environment on module load (runs at startup) */
const isBuild = process.env.NEXT_PHASE === 'phase-production-build' || process.env.NEXT_PHASE === 'phase-development-server';

const { valid, errors } = validateEnvironment();

if (!valid && !isBuild) {
  console.error('[SECURITY] Environment validation failed:');
  errors.forEach(e => console.error(`  - ${e}`));
  if (process.env.NODE_ENV === 'production') {
    process.exit(1);
  }
} else if (!valid && isBuild) {
  console.warn('[SECURITY] Build phase - skipping strict env validation (runtime will validate):');
  errors.forEach(e => console.warn(`  - ${e}`));
} else {
  console.log('[SECURITY] Environment validation passed');
}

export { validateEnvironment };