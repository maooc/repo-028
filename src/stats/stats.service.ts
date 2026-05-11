import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { LeadStatus } from '@prisma/client';

@Injectable()
export class StatsService {
  constructor(private prisma: PrismaService) {}

  async getOverview() {
    const [
      totalLeads,
      poolLeads,
      assignedLeads,
      convertedLeads,
      invalidLeads,
      todayConverted,
      salesStats,
    ] = await Promise.all([
      this.prisma.leads.count(),
      this.prisma.leads.count({ where: { status: LeadStatus.pool } }),
      this.prisma.leads.count({ where: { status: LeadStatus.assigned } }),
      this.prisma.leads.count({ where: { status: LeadStatus.converted } }),
      this.prisma.leads.count({ where: { status: LeadStatus.invalid } }),
      this.getTodayConvertedCount(),
      this.getSalesPerformance(),
    ]);

    return {
      overview: {
        total: totalLeads,
        pool: poolLeads,
        assigned: assignedLeads,
        converted: convertedLeads,
        invalid: invalidLeads,
      },
      todayStats: {
        converted: todayConverted,
      },
      salesPerformance: salesStats,
    };
  }

  private async getTodayConvertedCount() {
    const now = new Date();
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    return this.prisma.leads.count({
      where: {
        status: LeadStatus.converted,
        convertedAt: {
          gte: startOfDay,
        },
      },
    });
  }

  private async getSalesPerformance() {
    const leadsByAssigned = await this.prisma.leads.groupBy({
      by: ['assignedToId'],
      _count: {
        id: true,
      },
      where: {
        assignedToId: {
          not: null,
        },
      },
    });

    const convertedByAssigned = await this.prisma.leads.groupBy({
      by: ['assignedToId'],
      _count: {
        id: true,
      },
      where: {
        assignedToId: {
          not: null,
        },
        status: LeadStatus.converted,
      },
    });

    const assignedToIds = leadsByAssigned.map((l) => l.assignedToId);
    const users = assignedToIds.length > 0
      ? await this.prisma.users.findMany({
          where: {
            id: {
              in: assignedToIds.filter((id) => id !== null) as number[],
            },
          },
          select: { id: true, name: true },
        })
      : [];

    const userMap = new Map(users.map((u) => [u.id, u]));
    const convertedMap = new Map(
      convertedByAssigned.map((c) => [c.assignedToId, c._count.id]),
    );

    return leadsByAssigned
      .filter((l) => l.assignedToId !== null)
      .map((l) => {
        const user = userMap.get(l.assignedToId!);
        const converted = convertedMap.get(l.assignedToId) || 0;
        const total = l._count.id;
        return {
          userId: l.assignedToId,
          userName: user?.name || '未知',
          totalLeads: total,
          convertedLeads: converted,
          conversionRate: total > 0 ? Math.round((converted / total) * 100) : 0,
        };
      })
      .sort((a, b) => b.conversionRate - a.conversionRate);
  }
}
