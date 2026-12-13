import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { CommonModule } from '../common/common.module';
import { UserModule } from '../user/user.module';
import { DeckResolver } from './deck.resolver';
import { DeckService } from './deck.service';

@Module({
  imports: [PrismaModule, CommonModule, UserModule],
  providers: [DeckService, DeckResolver],
  exports: [DeckService],
})
export class DeckModule {}
