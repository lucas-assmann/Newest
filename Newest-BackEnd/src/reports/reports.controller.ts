import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import type { AuthUser } from 'src/auth/current-user.decorator';
import { CurrentUser } from 'src/auth/current-user.decorator';
import { PaginationQueryDto } from 'src/common/pagination';
import { WriteRateLimit } from 'src/common/rate-limit';
import { AdminGuard } from './admin';
import { CreateReportDto } from './dto/create-report.dto';
import { ReportsService } from './reports.service';

@Controller('reports')
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @WriteRateLimit()
  @Post()
  create(@Body() dto: CreateReportDto, @CurrentUser() user: AuthUser) {
    return this.reports.create(dto, user.id);
  }
}

/** Moderação: só para quem está em ADMIN_EMAILS. */
@UseGuards(AdminGuard)
@Controller('admin/reports')
export class AdminReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get()
  listOpen(@Query() page: PaginationQueryDto) {
    return this.reports.listOpen(page);
  }

  @Patch(':id/dismiss')
  dismiss(@Param('id') id: string) {
    return this.reports.dismiss(id);
  }

  @Delete(':id/content')
  removeContent(@Param('id') id: string) {
    return this.reports.removeContent(id);
  }
}
