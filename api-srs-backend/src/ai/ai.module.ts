import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { AiResolver } from './ai.resolver';
import { AiService } from './ai.service';

@Module({
  imports: [PrismaModule],
  providers: [AiService, AiResolver],
  exports: [AiService],
})
export class AiModule {}
