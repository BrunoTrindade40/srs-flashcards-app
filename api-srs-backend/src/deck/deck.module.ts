import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { RolloverService } from '../common/services/rollover.service';
import { UserModule } from '../user/user.module';
import { DeckResolver } from './deck.resolver';
import { DeckService } from './deck.service';

@Module({
  imports: [PrismaModule, UserModule], // <-- Adicione UserModule aqui
  providers: [DeckService, DeckResolver, RolloverService],
  exports: [DeckService],
})
export class DeckModule {}
