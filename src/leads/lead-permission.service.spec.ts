import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { LeadPermissionService } from './lead-permission.service';
import { PrismaService } from '../prisma/prisma.service';
import { LeadStatus, RoleCode } from '@prisma/client';

describe('LeadPermissionService', () => {
  let service: LeadPermissionService;

  const salesUserId = 1;
  const otherSalesUserId = 2;
  const managerUserId = 3;
  const adminUserId = 4;

  const poolLead = {
    id: 1,
    status: LeadStatus.pool,
    assignedToId: null,
    name: '公海线索',
  };

  const assignedToSalesLead = {
    id: 2,
    status: LeadStatus.assigned,
    assignedToId: salesUserId,
    name: '分配给当前销售的线索',
  };

  const assignedToOtherLead = {
    id: 3,
    status: LeadStatus.assigned,
    assignedToId: otherSalesUserId,
    name: '分配给其他销售的线索',
  };

  const convertedLead = {
    id: 4,
    status: LeadStatus.converted,
    assignedToId: salesUserId,
    name: '已转化线索',
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LeadPermissionService,
        {
          provide: PrismaService,
          useValue: {
            leads: {
              findUnique: jest.fn(),
            },
          },
        },
      ],
    }).compile();

    service = module.get<LeadPermissionService>(LeadPermissionService);
  });

  describe('buildListWhereClause', () => {
    it('sales 角色应该返回包含公海和分配给自己的过滤条件', () => {
      const result = service.buildListWhereClause(salesUserId, RoleCode.sales);
      expect(result).toEqual({
        OR: [
          { status: LeadStatus.pool },
          { assignedToId: salesUserId },
        ],
      });
    });

    it('非 sales 角色应该返回空对象（不过滤）', () => {
      expect(service.buildListWhereClause(managerUserId, RoleCode.manager)).toEqual({});
      expect(service.buildListWhereClause(adminUserId, RoleCode.admin)).toEqual({});
    });
  });

  describe('canReadLead', () => {
    describe('sales 角色', () => {
      it('应该可以访问公海线索', () => {
        expect(service.canReadLead(poolLead, salesUserId, RoleCode.sales)).toBe(true);
      });

      it('应该可以访问分配给自己的线索', () => {
        expect(service.canReadLead(assignedToSalesLead, salesUserId, RoleCode.sales)).toBe(true);
      });

      it('不应该可以访问分配给其他销售的线索', () => {
        expect(service.canReadLead(assignedToOtherLead, salesUserId, RoleCode.sales)).toBe(false);
      });

      it('应该可以访问自己分配的已转化线索', () => {
        expect(service.canReadLead(convertedLead, salesUserId, RoleCode.sales)).toBe(true);
      });
    });

    describe('非 sales 角色', () => {
      it('manager 应该可以访问所有线索', () => {
        expect(service.canReadLead(assignedToOtherLead, managerUserId, RoleCode.manager)).toBe(true);
      });

      it('admin 应该可以访问所有线索', () => {
        expect(service.canReadLead(assignedToOtherLead, adminUserId, RoleCode.admin)).toBe(true);
      });
    });
  });

  describe('canOperateLead', () => {
    describe('sales 角色', () => {
      it('公海线索不允许操作（因为未分配）', () => {
        expect(service.canOperateLead(poolLead, salesUserId, RoleCode.sales)).toBe(false);
      });

      it('应该可以操作分配给自己的线索', () => {
        expect(service.canOperateLead(assignedToSalesLead, salesUserId, RoleCode.sales)).toBe(true);
      });

      it('不应该可以操作分配给其他销售的线索', () => {
        expect(service.canOperateLead(assignedToOtherLead, salesUserId, RoleCode.sales)).toBe(false);
      });
    });

    describe('非 sales 角色', () => {
      it('manager 应该可以操作所有线索', () => {
        expect(service.canOperateLead(assignedToOtherLead, managerUserId, RoleCode.manager)).toBe(true);
      });

      it('admin 应该可以操作所有线索', () => {
        expect(service.canOperateLead(assignedToOtherLead, adminUserId, RoleCode.admin)).toBe(true);
      });
    });
  });

  describe('ensureCanReadLead', () => {
    it('有权限时不应该抛出异常', () => {
      expect(() => {
        service.ensureCanReadLead(assignedToSalesLead, salesUserId, RoleCode.sales);
      }).not.toThrow();
    });

    it('无权限时应该抛出 ForbiddenException', () => {
      expect(() => {
        service.ensureCanReadLead(assignedToOtherLead, salesUserId, RoleCode.sales);
      }).toThrow(ForbiddenException);
    });

    it('应该使用自定义错误消息', () => {
      const customMessage = '无权访问此线索的跟进记录';
      expect(() => {
        service.ensureCanReadLead(assignedToOtherLead, salesUserId, RoleCode.sales, customMessage);
      }).toThrow(new ForbiddenException(customMessage));
    });

    it('非 sales 角色不应该抛出异常', () => {
      expect(() => {
        service.ensureCanReadLead(assignedToOtherLead, managerUserId, RoleCode.manager);
      }).not.toThrow();
    });
  });

  describe('ensureCanOperateLead', () => {
    it('有权限时不应该抛出异常', () => {
      expect(() => {
        service.ensureCanOperateLead(assignedToSalesLead, salesUserId, RoleCode.sales);
      }).not.toThrow();
    });

    it('无权限时应该抛出 ForbiddenException', () => {
      expect(() => {
        service.ensureCanOperateLead(assignedToOtherLead, salesUserId, RoleCode.sales);
      }).toThrow(ForbiddenException);
    });

    it('应该使用自定义错误消息', () => {
      const customMessage = '只能操作自己领取的线索';
      expect(() => {
        service.ensureCanOperateLead(assignedToOtherLead, salesUserId, RoleCode.sales, customMessage);
      }).toThrow(new ForbiddenException(customMessage));
    });

    it('非 sales 角色不应该抛出异常', () => {
      expect(() => {
        service.ensureCanOperateLead(assignedToOtherLead, managerUserId, RoleCode.manager);
      }).not.toThrow();
    });
  });
});
