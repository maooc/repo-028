import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { LeadStatus } from '@prisma/client';

export class UpdateLeadStatusDto {
  @ApiProperty({
    description: '新状态',
    enum: LeadStatus,
    example: LeadStatus.converted,
  })
  @IsEnum(LeadStatus)
  @IsNotEmpty()
  status: LeadStatus;

  @ApiPropertyOptional({ description: '无效原因（标记为 invalid 时必填）', example: '客户已明确拒绝' })
  @IsString()
  @IsOptional()
  invalidReason?: string;
}
