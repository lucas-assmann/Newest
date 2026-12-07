import { Module } from '@nestjs/common';
import { AdminGuard, AdminService } from './admin';
import {
  AdminReportsController,
  ReportsController,
} from './reports.controller';
import { ReportsService } from './reports.service';

@Module({
  controllers: [ReportsController, AdminReportsController],
  providers: [ReportsService, AdminService, AdminGuard],
  exports: [AdminService],
})
export class ReportsModule {}
