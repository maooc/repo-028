import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, ForbiddenException } from '@nestjs/common';
import { LeadsService } from './leads.service';
import { PrismaService } from '../prisma/prisma.service';
import { LeadsStateMachineService } from './leads-state-machine.service';
import { AuditService } from '../audit/audit.service';
import { LeadPermissionService } from './lead-permission.service';
import { LeadStatus, RoleCode } from '@prisma/client';

describe('LeadsService.findOne 权限回归测试', () => {
  let service: LeadsService;
  let prisma: { leads: { findUnique: jest.Mock } };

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
    phone: '13800138000',
    email: null,
    company: null,
    position: null,
    source: '官网',
    description: null,
    assignedAt: null,
    convertedAt: null,
    invalidatedAt: null,
    invalidReason: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    createdBy: { id: 500, name: '创建者' },
    assignedTo: null,
    followUpRecords: [],
  };

  const assignedToSalesLead = {
    ...poolLead,
    id: 2,
    name: '分配给自己的线索',
    status: LeadStatus.assigned,
    assignedToId: salesUserId,
    assignedAt: new Date(),
    assignedTo: { id: salesUserId, name: '当前销售' },
  };

  const assignedToOtherLead = {
    ...poolLead,
    id: 3,
    name: '分配给其他销售的线索',
    status: LeadStatus.assigned,
    assignedToId: otherSalesUserId,
    assignedAt: new Date(),
    assignedTo: { id: otherSalesUserId, name: '其他销售' },
  };

  const convertedLead = {
    ...assignedToSalesLead,
    id: 4,
    name: '已转化线索',
    status: LeadStatus.converted,
    convertedAt: new Date(),
  };

  beforeEach(async () => {
    prisma = {
      leads: {
        findUnique: jest.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LeadsService,
        LeadPermissionService,
        LeadsStateMachineService,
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

    service = module.get<LeadsService>(LeadsService);
  });

  describe('findOne 权限测试', () => {
    describe('异常语义验证', () => {
      it('线索不存在时应该抛出 NotFoundException，消息为"线索不存在"', async () => {
        prisma.leads.findUnique.mockResolvedValue(null);

        await expect(
          service.findOne(999, salesUserId, RoleCode.sales),
        ).rejects.toThrow(new NotFoundException('线索不存在'));
      });
    });

    describe('sales 角色权限', () => {
      it('sales 可以访问公海线索，应该返回完整线索数据', async () => {
        prisma.leads.findUnique.mockResolvedValue(poolLead);

        const result = await service.findOne(poolLead.id, salesUserId, RoleCode.sales);

        expect(result).toEqual(poolLead);
        expect(result.status).toBe(LeadStatus.pool);
        expect(result.assignedToId).toBeNull();
      });

      it('sales 可以访问分配给自己的线索，应该返回完整线索数据', async () => {
        prisma.leads.findUnique.mockResolvedValue(assignedToSalesLead);

        const result = await service.findOne(assignedToSalesLead.id, salesUserId, RoleCode.sales);

        expect(result).toEqual(assignedToSalesLead);
        expect(result.status).toBe(LeadStatus.assigned);
        expect(result.assignedToId).toBe(salesUserId);
      });

      it('sales 访问分配给其他销售的线索时，应该抛出 ForbiddenException，消息为"无权访问此线索"', async () => {
        prisma.leads.findUnique.mockResolvedValue(assignedToOtherLead);

        await expect(
          service.findOne(assignedToOtherLead.id, salesUserId, RoleCode.sales),
        ).rejects.toThrow(new ForbiddenException('无权访问此线索'));
      });

      it('sales 可以访问自己已转化的线索', async () => {
        prisma.leads.findUnique.mockResolvedValue(convertedLead);

        const result = await service.findOne(convertedLead.id, salesUserId, RoleCode.sales);

        expect(result).toEqual(convertedLead);
        expect(result.status).toBe(LeadStatus.converted);
      });
    });

    describe('非 sales 角色权限', () => {
      it('manager 可以访问分配给其他销售的线索，无权限限制', async () => {
        prisma.leads.findUnique.mockResolvedValue(assignedToOtherLead);

        const result = await service.findOne(assignedToOtherLead.id, managerUserId, RoleCode.manager);

        expect(result).toEqual(assignedToOtherLead);
      });

      it('admin 可以访问分配给其他销售的线索，无权限限制', async () => {
        prisma.leads.findUnique.mockResolvedValue(assignedToOtherLead);

        const result = await service.findOne(assignedToOtherLead.id, adminUserId, RoleCode.admin);

        expect(result).toEqual(assignedToOtherLead);
      });
    });

    describe('返回结构验证', () => {
      it('应该返回包含关联关系的完整线索对象', async () => {
        const leadWithRelations = {
          ...assignedToSalesLead,
          createdBy: { id: 500, name: '创建者' },
          assignedTo: { id: salesUserId, name: '当前销售' },
          followUpRecords: [
            {
              id: 1,
              content: '跟进内容',
              user: { id: salesUserId, name: '当前销售' },
            },
          ],
        };

        prisma.leads.findUnique.mockResolvedValue(leadWithRelations);

        const result = await service.findOne(leadWithRelations.id, salesUserId, RoleCode.sales);

        expect(result.createdBy).toBeDefined();
        expect(result.createdBy?.id).toBe(500);
        expect(result.assignedTo).toBeDefined();
        expect(result.assignedTo?.id).toBe(salesUserId);
        expect(result.followUpRecords).toBeDefined();
        expect(Array.isArray(result.followUpRecords)).toBe(true);
      });
    });

    describe('方法签名兼容性', () => {
      it('方法签名保持不变：(id: number, userId: number, userRole: RoleCode)', async () => {
        prisma.leads.findUnique.mockResolvedValue(poolLead);

        const result = await service.findOne(
          poolLead.id,
          salesUserId,
          RoleCode.sales,
        );

        expect(result).toBeDefined();
        expect(prisma.leads.findUnique).toHaveBeenCalledWith({
          where: { id: poolLead.id },
          include: expect.objectContaining({
            createdBy: expect.anything(),
            assignedTo: expect.anything(),
            followUpRecords: expect.anything(),
          }),
        });
      });
    });
  });
});
