import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { GoogleApiModule } from '../google-api/google-api.module';
import { TuristasController } from './turistas.controller';
import { TuristasService } from './turistas.service';
import { TURISTA_MODEL, TuristaSchema } from './turistas.schema';
import { TuristasDriveService } from './turistas-drive.service';

@Module({
  imports: [GoogleApiModule, MongooseModule.forFeature([{ name: TURISTA_MODEL, schema: TuristaSchema }])],
  controllers: [TuristasController], providers: [TuristasService, TuristasDriveService], exports: [TuristasService]
})
export class TuristasModule {}
