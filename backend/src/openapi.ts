import type { INestApplication } from '@nestjs/common';
import {
  DocumentBuilder,
  type OpenAPIObject,
  SwaggerModule,
} from '@nestjs/swagger';

/** #93: Swagger UI on /api/docs, the OpenAPI document on /api/docs/openapi.json. */
export const DOCS_PATH = 'api/docs';
export const OPENAPI_JSON_PATH = 'api/docs/openapi.json';

/** Name of the security scheme: the JWT of POST /auth/login, as a Bearer token. */
export const BEARER = 'jwt';

/** Title, description and authentication of the documentation. */
export function openApiConfig(version: string): Omit<OpenAPIObject, 'paths'> {
  return (
    new DocumentBuilder()
      .setTitle('Mini E-Commerce API')
      .setDescription(
        'REST API of the shop of the student associations of UPPA. ' +
          'Log in with POST /api/auth/login, then click "Authorize" and paste ' +
          'the accessToken. Public routes (catalog, associations, login) need no token. ' +
          'Errors follow the NestJS format: { statusCode, message, error }.',
      )
      .setVersion(version)
      .addBearerAuth(
        { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
        BEARER,
      )
      // Every route needs the token, except the ones marked @Public()
      .addSecurityRequirements(BEARER)
      .build()
  );
}

/** Builds the document from the controllers and DTOs, and serves it. */
export function setupOpenApi(app: INestApplication, version: string): void {
  const document = SwaggerModule.createDocument(app, openApiConfig(version));
  SwaggerModule.setup(DOCS_PATH, app, document, {
    jsonDocumentUrl: OPENAPI_JSON_PATH,
    customSiteTitle: 'Mini E-Commerce API',
    swaggerOptions: { persistAuthorization: true },
  });
}
