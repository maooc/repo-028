import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { LeadsStateMachineService } from './leads-state-machine.service';
import { AuditService } from '../audit/audit.service';
import { LeadPermissionService } from './lead-permission.service';
import { CreateLeadDto } from './dto/create-lead.dto';
import { UpdateLeadStatusDto } from './dto/update-lead-status.dto';
import { AssignLeadDto } from './dto/assign-lead.dto';
import { LeadStatus, RoleCode, AuditAction } from '@prisma/client';

@Injectable()
export class LeadsService {
  constructor(
    private prisma: PrismaService,
    private stateMachine: LeadsStateMachineService,
    private auditService: AuditService,
    private permissionService: LeadPermissionService,
  ) {}

  async create(createLeadDto: CreateLeadDto, userId: number) {
    const lead = await this.prisma.leads.create({
      data: {
        ...createLeadDto,
        status: LeadStatus.pool,
        createdById: userId,
      },
      include: {
        createdBy: { select: { id: true, name: true } },
        assignedTo: { select: { id: true, name: true } },
      },
    });

    await this.auditService.log(
      userId,
      AuditAction.create,
      'lead',
      lead.id,
      `创建线索: ${lead.name}`,
    );

    return lead;
  }

  async findAll({
    page = 1,
    pageSize = 20,
    status,
    userId,
    userRole,
  }: {
    page?: number;
    pageSize?: number;
    status?: LeadStatus;
    userId: number;
    userRole: RoleCode;
  }) {
    const skip = (page - 1) * pageSize;
    const where: any = {};

    if (status) {
      where.status = status;
    }

    const accessWhere = this.permissionService.buildListWhereClause(
      userId,
      userRole,
    );
    Object.assign(where, accessWhere);

    const [total, items] = await Promise.all([
      this.prisma.leads.count({ where }),
      this.prisma.leads.findMany({
        where,
        skip,
        take: pageSize,
        include: {
          createdBy: { select: { id: true, name: true } },
          assignedTo: { select: { id: true, name: true } },
          _count: {
            select: { followUpRecords: true },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    return {
      items,
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    };
  }

  async findOne(
    id: number,
    userId: number,
    userRole: RoleCode,
  ) {
    const lead = await this.prisma.leads.findUnique({
      where: { id },
      include: {
        createdBy: { select: { id: true, name: true } },
        assignedTo: { select: { id: true, name: true } },
        followUpRecords: {
          include: {
            user: { select: { id: true, name: true } },
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!lead) {
      throw new NotFoundException('线索不存在');
    }

    this.permissionService.ensureCanReadLead(
      lead,
      userId,
      userRole,
      '无权访问此线索',
    );

    return lead;
  }

  async claim(id: number, userId: number) {
    const lead = await this.prisma.leads.findUnique({
      where: { id },
    });

    if (!lead) {
      throw new NotFoundException('线索不存在');
    }

    if (!this.stateMachine.isInPool(lead.status)) {
      throw new BadRequestException('只能领取公海线索');
    }

    const updatedLead = await this.prisma.leads.update({
      where: { id },
      data: {
        status: LeadStatus.assigned,
        assignedToId: userId,
        assignedAt: new Date(),
      },
      include: {
        createdBy: { select: { id: true, name: true } },
        assignedTo: { select: { id: true, name: true } },
      },
    });

    await this.auditService.log(
      userId,
      AuditAction.claim,
      'lead',
      lead.id,
      `领取线索: ${lead.name}`,
    );

    return updatedLead;
  }

  async assign(
    id: number,
    assignLeadDto: AssignLeadDto,
    operatorId: number,
    operatorRole: RoleCode,
  ) {
    const lead = await this.prisma.leads.findUnique({
      where: { id },
    });

    if (!lead) {
      throw new NotFoundException('线索不存在');
    }

    this.permissionService.ensureCanOperateLead(
      lead,
      operatorId,
      operatorRole,
      '只能转派自己领取的线索',
    );

    const targetUser = await this.prisma.users.findUnique({
      where: { id: assignLeadDto.targetUserId },
      include: { role: true },
    });

    if (!targetUser) {
      throw new NotFoundException('目标用户不存在');
    }

    if (targetUser.role.code !== RoleCode.sales) {
      throw new BadRequestException('只能转派给销售员');
    }

    const updatedLead = await this.prisma.leads.update({
      where: { id },
      data: {
        status: LeadStatus.assigned,
        assignedToId: assignLeadDto.targetUserId,
        assignedAt: new Date(),
      },
      include: {
        createdBy: { select: { id: true, name: true } },
        assignedTo: { select: { id: true, name: true } },
      },
    });

    await this.auditService.log(
      operatorId,
      AuditAction.assign,
      'lead',
      lead.id,
      `将线索 "${lead.name}" 转派给 ${targetUser.name}`,
    );

    return updatedLead;
  }

  async updateStatus(
    id: number,
    updateLeadStatusDto: UpdateLeadStatusDto,
    userId: number,
    userRole: RoleCode,
  ) {
    const lead = await this.prisma.leads.findUnique({
      where: { id },
    });

    if (!lead) {
      throw new NotFoundException('线索不存在');
    }

    this.permissionService.ensureCanOperateLead(
      lead,
      userId,
      userRole,
      '只能操作自己领取的线索',
    );

    this.stateMachine.validateTransition(lead.status, updateLeadStatusDto.status);

    if (updateLeadStatusDto.status === LeadStatus.invalid && !updateLeadStatusDto.invalidReason) {
      throw new BadRequestException('标记为无效时必须提供无效原因');
    }

    const updateData: any = {
      status: updateLeadStatusDto.status,
    };

    if (updateLeadStatusDto.status === LeadStatus.converted) {
      updateData.convertedAt = new Date();
    }

    if (updateLeadStatusDto.status === LeadStatus.invalid) {
      updateData.invalidatedAt = new Date();
      updateData.invalidReason = updateLeadStatusDto.invalidReason;
    }

    if (updateLeadStatusDto.status === LeadStatus.pool) {
      updateData.assignedToId = null;
      updateData.assignedAt = null;
    }

    const updatedLead = await this.prisma.leads.update({
      where: { id },
      data: updateData,
      include: {
        createdBy: { select: { id: true, name: true } },
        assignedTo: { select: { id: true, name: true } },
      },
    });

    const action =
      updateLeadStatusDto.status === LeadStatus.converted
        ? AuditAction.convert
        : updateLeadStatusDto.status === LeadStatus.invalid
        ? AuditAction.invalidate
        : AuditAction.update;

    const details =
      updateLeadStatusDto.status === LeadStatus.converted
        ? `将线索 "${lead.name}" 转为客户`
        : updateLeadStatusDto.status === LeadStatus.invalid
        ? `将线索 "${lead.name}" 标记为无效: ${updateLeadStatusDto.invalidReason}`
        : `将线索 "${lead.name}" 状态改为公海`;

    await this.auditService.log(userId, action, 'lead', lead.id, details);

    return updatedLead;
  }
}
