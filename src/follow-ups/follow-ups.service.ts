import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { LeadPermissionService } from '../leads/lead-permission.service';
import { CreateFollowUpDto } from './dto/create-follow-up.dto';
import { LeadStatus, RoleCode, AuditAction } from '@prisma/client';

@Injectable()
export class FollowUpsService {
  constructor(
    private prisma: PrismaService,
    private auditService: AuditService,
    private permissionService: LeadPermissionService,
  ) {}

  async create(
    leadId: number,
    createFollowUpDto: CreateFollowUpDto,
    userId: number,
    userRole: RoleCode,
  ) {
    const lead = await this.prisma.leads.findUnique({
      where: { id: leadId },
    });

    if (!lead) {
      throw new NotFoundException('线索不存在');
    }

    this.permissionService.ensureCanOperateLead(
      lead,
      userId,
      userRole,
      '只能给已领取的线索添加跟进记录',
    );

    if (lead.status === LeadStatus.converted || lead.status === LeadStatus.invalid) {
      throw new BadRequestException('已结束的线索不可添加跟进记录');
    }

    const followUp = await this.prisma.follow_up_records.create({
      data: {
        leadId,
        userId,
        ...createFollowUpDto,
      },
      include: {
        user: { select: { id: true, name: true } },
      },
    });

    await this.auditService.log(
      userId,
      AuditAction.follow_up,
      'lead',
      leadId,
      `添加跟进记录`,
    );

    return followUp;
  }

  async findByLeadId(
    leadId: number,
    userId: number,
    userRole: RoleCode,
  ) {
    const lead = await this.prisma.leads.findUnique({
      where: { id: leadId },
    });

    if (!lead) {
      throw new NotFoundException('线索不存在');
    }

    this.permissionService.ensureCanReadLead(
      lead,
      userId,
      userRole,
      '无权访问此线索的跟进记录',
    );

    return this.prisma.follow_up_records.findMany({
      where: { leadId },
      include: {
        user: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }
}
