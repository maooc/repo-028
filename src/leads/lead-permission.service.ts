import { Injectable, ForbiddenException } from '@nestjs/common';
import { LeadStatus, RoleCode } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

interface LeadWithAccessFields {
  id: number;
  status: LeadStatus;
  assignedToId: number | null;
}

@Injectable()
export class LeadPermissionService {
  constructor(private prisma: PrismaService) {}

  buildListWhereClause(
    userId: number,
    userRole: RoleCode,
  ): { OR?: [{ status: LeadStatus }, { assignedToId: number }] } {
    if (userRole === RoleCode.sales) {
      return {
        OR: [
          { status: LeadStatus.pool },
          { assignedToId: userId },
        ],
      };
    }
    return {};
  }

  canReadLead(
    lead: LeadWithAccessFields,
    userId: number,
    userRole: RoleCode,
  ): boolean {
    if (userRole !== RoleCode.sales) {
      return true;
    }
    return lead.status === LeadStatus.pool || lead.assignedToId === userId;
  }

  canOperateLead(
    lead: LeadWithAccessFields,
    userId: number,
    userRole: RoleCode,
  ): boolean {
    if (userRole !== RoleCode.sales) {
      return true;
    }
    return lead.assignedToId === userId;
  }

  ensureCanReadLead(
    lead: LeadWithAccessFields,
    userId: number,
    userRole: RoleCode,
    message: string = '无权访问此线索',
  ): void {
    if (!this.canReadLead(lead, userId, userRole)) {
      throw new ForbiddenException(message);
    }
  }

  ensureCanOperateLead(
    lead: LeadWithAccessFields,
    userId: number,
    userRole: RoleCode,
    message: string = '无权操作此线索',
  ): void {
    if (!this.canOperateLead(lead, userId, userRole)) {
      throw new ForbiddenException(message);
    }
  }

  async findLeadWithPermissionCheck(
    id: number,
    userId: number,
    userRole: RoleCode,
    options?: {
      include?: any;
      message?: string;
    },
  ) {
    const lead = await this.prisma.leads.findUnique({
      where: { id },
      include: options?.include,
    });

    if (!lead) {
      return null;
    }

    this.ensureCanReadLead(
      lead,
      userId,
      userRole,
      options?.message || '无权访问此线索',
    );

    return lead;
  }
}
