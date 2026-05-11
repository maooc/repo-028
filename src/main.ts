import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.enableCors();
  app.setGlobalPrefix('api');

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const config = new DocumentBuilder()
    .setTitle('销售线索分配与跟进管理系统')
    .setDescription('MVP 版本 API 文档')
    .setVersion('1.0')
    .addBearerAuth()
    .addTag('认证', '用户登录和认证相关接口')
    .addTag('线索管理', '线索的 CRUD、领取、转派、状态变更')
    .addTag('跟进记录', '线索跟进记录管理')
    .addTag('统计', '主管统计报表')
    .addTag('审计日志', '操作审计日志')
    .addTag('健康检查', '服务健康检查')
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, document);

  const port = process.env.PORT || 3000;
  await app.listen(port);
  console.log(`Application is running on: http://localhost:${port}`);
  console.log(`Swagger Docs: http://localhost:${port}/api/docs`);
}

bootstrap();
