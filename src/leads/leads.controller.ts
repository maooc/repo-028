import {
  Controller,
  Get,
  Post,
  Put,
  Body,
  Param,
  Query,
  UseGuards,
  ParseIntPipe,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import {
  ApiBearerAuth,
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiQuery,
} from '@nestjs/swagger';
import { LeadsService } from './leads.service';
import { CreateLeadDto } from './dto/create-lead.dto';
import { UpdateLeadStatusDto } from './dto/update-lead-status.dto';
import { AssignLeadDto } from './dto/assign-lead.dto';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { RolesGuard } from '../common/guards/roles.guard';
import { LeadStatus, RoleCode } from '@prisma/client';

@ApiTags('线索管理')
@ApiBearerAuth()
@UseGuards(AuthGuard('jwt'), RolesGuard)
@Controller('leads')
export class LeadsController {
  constructor(private readonly leadsService: LeadsService) {}

  @Post()
  @Roles(RoleCode.admin, RoleCode.manager)
  @ApiOperation({ summary: '创建线索（仅管理员和主管）' })
  @ApiResponse({ status: 201, description: '线索创建成功' })
  create(
    @Body() createLeadDto: CreateLeadDto,
    @CurrentUser() user: any,
  ) {
    return this.leadsService.create(createLeadDto, user.id);
  }

  @Get()
  @ApiOperation({ summary: '获取线索列表' })
  @ApiQuery({ name: 'page', required: false, description: '页码' })
  @ApiQuery({ name: 'pageSize', required: false, description: '每页数量' })
  @ApiQuery({ name: 'status', required: false, enum: LeadStatus, description: '状态筛选' })
  @ApiResponse({ status: 200, description: '返回线索列表' })
  findAll(
    @Query('page', new ParseIntPipe({ optional: true })) page: number,
    @Query('pageSize', new ParseIntPipe({ optional: true })) pageSize: number,
    @Query('status') status: LeadStatus,
    @CurrentUser() user: any,
  ) {
    return this.leadsService.findAll({
      page,
      pageSize,
      status,
      userId: user.id,
      userRole: user.role.code as RoleCode,
    });
  }

  @Get(':id')
  @ApiOperation({ summary: '获取线索详情' })
  @ApiResponse({ status: 200, description: '返回线索详情' })
  findOne(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: any,
  ) {
    return this.leadsService.findOne(id, user.id, user.role.code as RoleCode);
  }

  @Post(':id/claim')
  @Roles(RoleCode.sales)
  @ApiOperation({ summary: '领取线索（仅销售员）' })
  @ApiResponse({ status: 200, description: '领取成功' })
  claim(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: any,
  ) {
    return this.leadsService.claim(id, user.id);
  }

  @Post(':id/assign')
  @Roles(RoleCode.admin, RoleCode.manager, RoleCode.sales)
  @ApiOperation({ summary: '转派线索' })
  @ApiResponse({ status: 200, description: '转派成功' })
  assign(
    @Param('id', ParseIntPipe) id: number,
    @Body() assignLeadDto: AssignLeadDto,
    @CurrentUser() user: any,
  ) {
    return this.leadsService.assign(
      id,
      assignLeadDto,
      user.id,
      user.role.code as RoleCode,
    );
  }

  @Put(':id/status')
  @ApiOperation({ summary: '更新线索状态' })
  @ApiResponse({ status: 200, description: '状态更新成功' })
  updateStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateLeadStatusDto: UpdateLeadStatusDto,
    @CurrentUser() user: any,
  ) {
    return this.leadsService.updateStatus(
      id,
      updateLeadStatusDto,
      user.id,
      user.role.code as RoleCode,
    );
  }
}
