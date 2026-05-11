import {
  Controller,
  Post,
  Get,
  Body,
  Param,
  UseGuards,
  ParseIntPipe,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import {
  ApiBearerAuth,
  ApiTags,
  ApiOperation,
  ApiResponse,
} from '@nestjs/swagger';
import { FollowUpsService } from './follow-ups.service';
import { CreateFollowUpDto } from './dto/create-follow-up.dto';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RolesGuard } from '../common/guards/roles.guard';

@ApiTags('跟进记录')
@ApiBearerAuth()
@UseGuards(AuthGuard('jwt'), RolesGuard)
@Controller('leads/:leadId/follow-ups')
export class FollowUpsController {
  constructor(private readonly followUpsService: FollowUpsService) {}

  @Post()
  @ApiOperation({ summary: '添加跟进记录' })
  @ApiResponse({ status: 201, description: '跟进记录创建成功' })
  create(
    @Param('leadId', ParseIntPipe) leadId: number,
    @Body() createFollowUpDto: CreateFollowUpDto,
    @CurrentUser() user: any,
  ) {
    return this.followUpsService.create(
      leadId,
      createFollowUpDto,
      user.id,
      user.role.code,
    );
  }

  @Get()
  @ApiOperation({ summary: '获取线索的跟进记录列表' })
  @ApiResponse({ status: 200, description: '返回跟进记录列表' })
  findAll(
    @Param('leadId', ParseIntPipe) leadId: number,
    @CurrentUser() user: any,
  ) {
    return this.followUpsService.findByLeadId(
      leadId,
      user.id,
      user.role.code,
    );
  }
}
