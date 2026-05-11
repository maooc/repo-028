import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { AuthModule } from './auth/auth.module';
import { PrismaModule } from './prisma/prisma.module';
import { LeadsModule } from './leads/leads.module';
import { FollowUpsModule } from './follow-ups/follow-ups.module';
import { StatsModule } from './stats/stats.module';
import { AuditModule } from './audit/audit.module';
import { HealthModule } from './health/health.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    PrismaModule,
    AuthModule,
    LeadsModule,
    FollowUpsModule,
    StatsModule,
    AuditModule,
    HealthModule,
  ],
})
export class AppModule {}
