import type { CorsOptions } from '@nestjs/common/interfaces/external/cors-options.interface';
import type { HelmetOptions } from 'helmet';

/**
 * #111: security headers of the API. Its answers are JSON or files, never pages:
 * a strict Content Security Policy that loads nothing, no framing, no sniffing.
 * The headers of the site itself (HTML, scripts) are set by Nginx.
 */
export const HELMET_OPTIONS: HelmetOptions = {
  contentSecurityPolicy: {
    useDefaults: false,
    directives: {
      defaultSrc: ["'none'"],
      frameAncestors: ["'none'"],
      baseUri: ["'none'"],
      formAction: ["'none'"],
    },
  },
  // Photos and files of the API are read by the site of the same origin only
  crossOriginResourcePolicy: { policy: 'same-origin' },
  // Same as the site (Nginx): never shown in a frame
  frameguard: { action: 'deny' },
};

/**
 * #93: the Swagger UI page is an HTML page with its own scripts, styles and
 * images (served by the API): it needs a policy that lets them load.
 */
export const DOCS_HELMET_OPTIONS: HelmetOptions = {
  ...HELMET_OPTIONS,
  contentSecurityPolicy: {
    useDefaults: false,
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      // Swagger UI writes inline styles
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", 'data:'],
      connectSrc: ["'self'"],
      objectSrc: ["'none'"],
      frameAncestors: ["'none'"],
      baseUri: ["'self'"],
      formAction: ["'self'"],
    },
  },
};

/** The site itself, through Nginx (Docker), and Vite in development. */
const DEFAULT_ORIGINS = 'http://localhost:8081,http://localhost:5173';

/**
 * #111: CORS limited to the frontend origins (CORS_ORIGINS, comma separated).
 * The site calls the API on the same origin, so another site cannot call it
 * from a browser. Headers the frontend reads are exposed.
 */
export function corsOptions(
  get: (key: string) => string | undefined,
): CorsOptions {
  const origins = (get('CORS_ORIGINS') ?? DEFAULT_ORIGINS)
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  return {
    origin: origins,
    // PUT: favorites and stock alerts (#88, #125)
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Authorization', 'Content-Type', 'Accept'],
    exposedHeaders: ['X-Total-Count', 'Retry-After', 'Content-Disposition'],
    maxAge: 600,
  };
}
