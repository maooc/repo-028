import { Injectable, BadRequestException } from '@nestjs/common';
import { LeadStatus } from '@prisma/client';

@Injectable()
export class LeadsStateMachineService {
  private readonly validTransitions: Map<LeadStatus, LeadStatus[]> = new Map([
    [LeadStatus.pool, [LeadStatus.assigned]],
    [LeadStatus.assigned, [LeadStatus.pool, LeadStatus.converted, LeadStatus.invalid]],
    [LeadStatus.converted, []],
    [LeadStatus.invalid, []],
  ]);

  canTransition(from: LeadStatus, to: LeadStatus): boolean {
    const allowed = this.validTransitions.get(from) || [];
    return allowed.includes(to);
  }

  validateTransition(from: LeadStatus, to: LeadStatus): void {
    if (!this.canTransition(from, to)) {
      throw new BadRequestException(
        `无法将线索状态从 "${this.getStatusName(from)}" 变更为 "${this.getStatusName(to)}"`,
      );
    }

    if (from === LeadStatus.converted) {
      throw new BadRequestException('已转客户的线索不可再变更状态');
    }
  }

  private getStatusName(status: LeadStatus): string {
    const statusNames: Record<LeadStatus, string> = {
      [LeadStatus.pool]: '公海',
      [LeadStatus.assigned]: '已分配',
      [LeadStatus.converted]: '已转客户',
      [LeadStatus.invalid]: '无效',
    };
    return statusNames[status] || status;
  }

  isInPool(status: LeadStatus): boolean {
    return status === LeadStatus.pool;
  }

  isAssigned(status: LeadStatus): boolean {
    return status === LeadStatus.assigned;
  }

  isTerminal(status: LeadStatus): boolean {
    return status === LeadStatus.converted || status === LeadStatus.invalid;
  }
}
