import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { DailyStudyPolicyService } from './services/daily-study-policy.service';
import { RolloverService } from './services/rollover.service';

@Module({
  imports: [PrismaModule],
  providers: [RolloverService, DailyStudyPolicyService],
  exports: [RolloverService, DailyStudyPolicyService],
})
export class CommonModule {}
