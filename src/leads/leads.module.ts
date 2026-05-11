import { Module } from '@nestjs/common';
import { LeadsService } from './leads.service';
import { LeadsController } from './leads.controller';
import { LeadsStateMachineService } from './leads-state-machine.service';
import { LeadPermissionService } from './lead-permission.service';
import { PrismaModule } from '../prisma/prisma.module';
import { AuditModule } from '../audit/audit.module';

@Module({
  imports: [PrismaModule, AuditModule],
  controllers: [LeadsController],
  providers: [LeadsService, LeadsStateMachineService, LeadPermissionService],
  exports: [LeadsService, LeadPermissionService],
})
export class LeadsModule {}
