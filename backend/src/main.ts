import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Set global API prefix
  app.setGlobalPrefix('v1');

  // Security Hardening
  app.use(helmet());
  app.enableCors();

  // Global validation pipes
  app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true }));

  // Swagger Documentation Setup
  const config = new DocumentBuilder()
    .setTitle('GeoInspect Pro API')
    .setDescription('Tanzania Rural Energy Agency (REA) GIS Inspect Platform API')
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('docs', app, document);

  await app.listen(process.env.PORT ?? 3000);
}
bootstrap();
