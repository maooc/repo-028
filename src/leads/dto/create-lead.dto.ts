import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsOptional, IsEmail } from 'class-validator';

export class CreateLeadDto {
  @ApiProperty({ description: '客户姓名', example: '张三' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiPropertyOptional({ description: '联系电话', example: '13800138001' })
  @IsString()
  @IsOptional()
  phone?: string;

  @ApiPropertyOptional({ description: '电子邮箱', example: 'zhangsan@example.com' })
  @IsEmail()
  @IsOptional()
  email?: string;

  @ApiPropertyOptional({ description: '公司名称', example: '科技创新有限公司' })
  @IsString()
  @IsOptional()
  company?: string;

  @ApiPropertyOptional({ description: '职位', example: '技术总监' })
  @IsString()
  @IsOptional()
  position?: string;

  @ApiProperty({ description: '线索来源', example: '官网注册' })
  @IsString()
  @IsNotEmpty()
  source: string;

  @ApiPropertyOptional({ description: '描述信息', example: '对企业级 SaaS 产品感兴趣' })
  @IsString()
  @IsOptional()
  description?: string;
}
