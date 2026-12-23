import { BEARER, openApiConfig } from './openapi';

describe('OpenAPI document (#93)', () => {
  const config = openApiConfig('0.8.0');

  it('describes the API with its version', () => {
    expect(config.info).toMatchObject({
      title: 'Mini E-Commerce API',
      version: '0.8.0',
    });
  });

  it('asks for the JWT as a Bearer token by default', () => {
    expect(config.components?.securitySchemes?.[BEARER]).toMatchObject({
      type: 'http',
      scheme: 'bearer',
    });
    expect(config.security).toEqual([{ [BEARER]: [] }]);
  });
});
