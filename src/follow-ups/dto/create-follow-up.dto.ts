import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsOptional, IsInt } from 'class-validator';

export class CreateFollowUpDto {
  @ApiProperty({ description: '跟进内容', example: '电话沟通，客户表示对产品感兴趣，约下周面谈' })
  @IsString()
  @IsNotEmpty()
  content: string;

  @ApiPropertyOptional({ description: '联系方式', example: '电话' })
  @IsString()
  @IsOptional()
  contactType?: string;

  @ApiPropertyOptional({ description: '下次跟进时间（ISO 格式）', example: '2026-05-10T10:00:00Z' })
  @IsOptional()
  nextFollowUpAt?: Date;
}
