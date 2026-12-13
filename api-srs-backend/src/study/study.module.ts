import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { CommonModule } from '../common/common.module';
import { UserModule } from '../user/user.module';
import { StudyResolver } from './study.resolver';
import { StudyService } from './study.service';

@Module({
  imports: [PrismaModule, CommonModule, UserModule],
  providers: [StudyService, StudyResolver],
  exports: [StudyService],
})
export class StudyModule {}
