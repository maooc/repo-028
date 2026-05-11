import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, ForbiddenException } from '@nestjs/common';
import { FollowUpsService } from './follow-ups.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { LeadPermissionService } from '../leads/lead-permission.service';
import { LeadStatus, RoleCode } from '@prisma/client';

describe('FollowUpsService.findByLeadId 权限回归测试', () => {
  let service: FollowUpsService;
  let prisma: {
    leads: { findUnique: jest.Mock };
    follow_up_records: { findMany: jest.Mock };
  };

  const salesUserId = 100;
  const otherSalesUserId = 200;
  const managerUserId = 300;
  const adminUserId = 400;

  const poolLead = {
    id: 1,
    name: '公海线索',
    status: LeadStatus.pool,
    assignedToId: null,
    createdById: 500,
  };

  const assignedToSalesLead = {
    ...poolLead,
    id: 2,
    name: '分配给自己的线索',
    status: LeadStatus.assigned,
    assignedToId: salesUserId,
  };

  const assignedToOtherLead = {
    ...poolLead,
    id: 3,
    name: '分配给其他销售的线索',
    status: LeadStatus.assigned,
    assignedToId: otherSalesUserId,
  };

  const mockFollowUpRecords = [
    {
      id: 1,
      leadId: 2,
      userId: salesUserId,
      content: '跟进内容1',
      contactType: '电话',
      nextFollowUpAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      user: { id: salesUserId, name: '当前销售' },
    },
    {
      id: 2,
      leadId: 2,
      userId: salesUserId,
      content: '跟进内容2',
      contactType: '微信',
      nextFollowUpAt: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
      user: { id: salesUserId, name: '当前销售' },
    },
  ];

  beforeEach(async () => {
    prisma = {
      leads: {
        findUnique: jest.fn(),
      },
      follow_up_records: {
        findMany: jest.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FollowUpsService,
        LeadPermissionService,
        {
          provide: PrismaService,
          useValue: prisma,
        },
        {
          provide: AuditService,
          useValue: {
            log: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<FollowUpsService>(FollowUpsService);
  });

  describe('findByLeadId 权限测试', () => {
    describe('异常语义验证', () => {
      it('线索不存在时应该抛出 NotFoundException，消息为"线索不存在"', async () => {
        prisma.leads.findUnique.mockResolvedValue(null);

        await expect(
          service.findByLeadId(999, salesUserId, RoleCode.sales),
        ).rejects.toThrow(new NotFoundException('线索不存在'));
      });
    });

    describe('sales 角色权限', () => {
      it('sales 可以访问公海线索的跟进记录，应该返回跟进记录列表', async () => {
        prisma.leads.findUnique.mockResolvedValue(poolLead);
        prisma.follow_up_records.findMany.mockResolvedValue(mockFollowUpRecords);

        const result = await service.findByLeadId(poolLead.id, salesUserId, RoleCode.sales);

        expect(result).toEqual(mockFollowUpRecords);
        expect(Array.isArray(result)).toBe(true);
        expect(result.length).toBe(2);
      });

      it('sales 可以访问自己线索的跟进记录，应该返回跟进记录列表', async () => {
        prisma.leads.findUnique.mockResolvedValue(assignedToSalesLead);
        prisma.follow_up_records.findMany.mockResolvedValue(mockFollowUpRecords);

        const result = await service.findByLeadId(
          assignedToSalesLead.id,
          salesUserId,
          RoleCode.sales,
        );

        expect(result).toEqual(mockFollowUpRecords);
      });

      it('sales 访问其他销售线索的跟进记录时，应该抛出 ForbiddenException，消息为"无权访问此线索的跟进记录"', async () => {
        prisma.leads.findUnique.mockResolvedValue(assignedToOtherLead);

        await expect(
          service.findByLeadId(assignedToOtherLead.id, salesUserId, RoleCode.sales),
        ).rejects.toThrow(new ForbiddenException('无权访问此线索的跟进记录'));

        expect(prisma.follow_up_records.findMany).not.toHaveBeenCalled();
      });
    });

    describe('非 sales 角色权限', () => {
      it('manager 可以访问其他销售线索的跟进记录，无权限限制', async () => {
        prisma.leads.findUnique.mockResolvedValue(assignedToOtherLead);
        prisma.follow_up_records.findMany.mockResolvedValue(mockFollowUpRecords);

        const result = await service.findByLeadId(
          assignedToOtherLead.id,
          managerUserId,
          RoleCode.manager,
        );

        expect(result).toEqual(mockFollowUpRecords);
      });

      it('admin 可以访问其他销售线索的跟进记录，无权限限制', async () => {
        prisma.leads.findUnique.mockResolvedValue(assignedToOtherLead);
        prisma.follow_up_records.findMany.mockResolvedValue(mockFollowUpRecords);

        const result = await service.findByLeadId(
          assignedToOtherLead.id,
          adminUserId,
          RoleCode.admin,
        );

        expect(result).toEqual(mockFollowUpRecords);
      });
    });

    describe('返回结构验证', () => {
      it('应该返回包含用户关联信息的跟进记录列表', async () => {
        prisma.leads.findUnique.mockResolvedValue(assignedToSalesLead);
        prisma.follow_up_records.findMany.mockResolvedValue(mockFollowUpRecords);

        const result = await service.findByLeadId(
          assignedToSalesLead.id,
          salesUserId,
          RoleCode.sales,
        );

        expect(result[0].user).toBeDefined();
        expect(result[0].user.id).toBe(salesUserId);
        expect(result[0].content).toBe('跟进内容1');
        expect(result[0].contactType).toBe('电话');
      });

      it('没有跟进记录时应该返回空数组', async () => {
        prisma.leads.findUnique.mockResolvedValue(assignedToSalesLead);
        prisma.follow_up_records.findMany.mockResolvedValue([]);

        const result = await service.findByLeadId(
          assignedToSalesLead.id,
          salesUserId,
          RoleCode.sales,
        );

        expect(result).toEqual([]);
        expect(Array.isArray(result)).toBe(true);
      });
    });

    describe('查询参数验证', () => {
      it('应该按 createdAt 降序排列', async () => {
        prisma.leads.findUnique.mockResolvedValue(assignedToSalesLead);
        prisma.follow_up_records.findMany.mockResolvedValue(mockFollowUpRecords);

        await service.findByLeadId(
          assignedToSalesLead.id,
          salesUserId,
          RoleCode.sales,
        );

        expect(prisma.follow_up_records.findMany).toHaveBeenCalledWith(
          expect.objectContaining({
            where: { leadId: assignedToSalesLead.id },
            orderBy: { createdAt: 'desc' },
            include: expect.objectContaining({
              user: expect.anything(),
            }),
          }),
        );
      });
    });

    describe('方法签名兼容性', () => {
      it('方法签名保持不变：(leadId: number, userId: number, userRole: RoleCode)', async () => {
        prisma.leads.findUnique.mockResolvedValue(poolLead);
        prisma.follow_up_records.findMany.mockResolvedValue([]);

        const result = await service.findByLeadId(
          poolLead.id,
          salesUserId,
          RoleCode.sales,
        );

        expect(result).toBeDefined();
        expect(prisma.leads.findUnique).toHaveBeenCalledWith({
          where: { id: poolLead.id },
        });
      });
    });
  });
});
