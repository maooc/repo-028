import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsNotEmpty } from 'class-validator';

export class AssignLeadDto {
  @ApiProperty({ description: '目标销售 ID', example: 3 })
  @IsInt()
  @IsNotEmpty()
  targetUserId: number;
}
