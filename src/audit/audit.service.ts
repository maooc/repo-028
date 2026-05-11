import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditAction } from '@prisma/client';

@Injectable()
export class AuditService {
  constructor(private prisma: PrismaService) {}

  async log(
    userId: number,
    action: AuditAction,
    targetType?: string,
    targetId?: number,
    details?: string,
  ) {
    return this.prisma.audit_logs.create({
      data: {
        userId,
        action,
        targetType,
        targetId,
        details,
      },
    });
  }

  async findAll({
    page = 1,
    pageSize = 20,
    userId,
    action,
  }: {
    page?: number;
    pageSize?: number;
    userId?: number;
    action?: AuditAction;
  } = {}) {
    const skip = (page - 1) * pageSize;
    const where: any = {};

    if (userId !== undefined) {
      where.userId = userId;
    }
    if (action) {
      where.action = action;
    }

    const [total, items] = await Promise.all([
      this.prisma.audit_logs.count({ where }),
      this.prisma.audit_logs.findMany({
        where,
        skip,
        take: pageSize,
        include: {
          user: {
            select: { id: true, name: true, username: true },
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
}
